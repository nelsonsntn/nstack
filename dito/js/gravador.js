// CONTRATO DO MÓDULO: gravador por MediaRecorder em pedaços de 5 s, com nível de volume e tela acesa.
// - tipoSuportado() -> string|null : mime de áudio suportado
// - criarGravador({aoPedaco, aoNivel, aoErro}, primeiroPedaco) -> {iniciar, pausar, retomar, parar} : controla a gravação
// Grava pelo microfone do celular em pedaços de 5 s (cada pedaço vai logo para o banco do celular),
// mede o volume para mostrar que está captando e mantém a tela acesa enquanto grava.

const PEDACO_MS = 5000;
const TIPOS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];

export function tipoSuportado() {
  if (typeof MediaRecorder === 'undefined') return '';
  return TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

/**
 * @param {{aoPedaco: (n:number, blob:Blob) => Promise<void>, aoNivel?: (n:number) => void, aoErro?: (msg:string) => void}} o
 * @param {number} primeiroPedaco  número do primeiro pedaço (para continuar uma gravação)
 */
export function criarGravador({ aoPedaco, aoNivel = () => {}, aoErro = () => {} }, primeiroPedaco = 0) {
  let gravador = null;
  let fluxo = null;
  let contexto = null;
  let trava = null;
  let quadro = 0;
  let n = primeiroPedaco;
  let acumulado = 0;
  let desde = 0;
  let salvando = Promise.resolve();
  const estado = () => (gravador ? gravador.state : 'parado');

  async function pedirTelaAcesa() {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') trava = await navigator.wakeLock.request('screen'); } catch { trava = null; }
  }
  const aoVoltar = () => { if (document.visibilityState === 'visible' && estado() === 'recording') pedirTelaAcesa(); };

  function medirVolume() {
    try {
      contexto = new (window.AudioContext || window.webkitAudioContext)();
      const analisador = contexto.createAnalyser();
      analisador.fftSize = 1024;
      contexto.createMediaStreamSource(fluxo).connect(analisador);
      const amostras = new Float32Array(analisador.fftSize);
      const passo = () => {
        analisador.getFloatTimeDomainData(amostras);
        let soma = 0;
        for (const a of amostras) soma += a * a;
        aoNivel(estado() === 'recording' ? Math.min(1, Math.sqrt(soma / amostras.length) * 6) : 0);
        quadro = requestAnimationFrame(passo);
      };
      passo();
    } catch { /* sem medidor de volume: a gravação segue */ }
  }

  return {
    estado,
    get mime() { return gravador ? gravador.mimeType : tipoSuportado(); },
    segundos: () => acumulado + (estado() === 'recording' ? (performance.now() - desde) / 1000 : 0),
    async comecar(segundosAntes = 0) {
      const mimeType = tipoSuportado();
      if (!mimeType) throw new Error('Este navegador não grava áudio. Use o Chrome (Android) ou o Safari (iPhone) atualizados.');
      try {
        fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      } catch (e) {
        throw new Error(e && e.name === 'NotAllowedError' ? 'O celular não deixou usar o microfone. Libere o microfone para este app e tente de novo.'
          : 'Não deu para ligar o microfone do celular.');
      }
      fluxo.getAudioTracks().forEach((t) => t.addEventListener('ended', () => aoErro('O microfone parou (outra chamada ou outro app usou o microfone).')));
      gravador = new MediaRecorder(fluxo, { mimeType, audioBitsPerSecond: 32000 });
      gravador.ondataavailable = (e) => {
        if (!e.data || !e.data.size) return;
        const numero = n++;
        salvando = salvando.then(() => aoPedaco(numero, e.data)).catch((erro) => aoErro(erro.message));
      };
      acumulado = segundosAntes;
      desde = performance.now();
      gravador.start(PEDACO_MS);
      medirVolume();
      document.addEventListener('visibilitychange', aoVoltar);
      await pedirTelaAcesa();
    },
    pausar() {
      if (estado() !== 'recording') return;
      acumulado += (performance.now() - desde) / 1000;
      gravador.pause();
      gravador.requestData(); // guarda já o que foi gravado até a pausa
    },
    continuar() {
      if (estado() !== 'paused') return;
      desde = performance.now();
      gravador.resume();
    },
    async terminar() {
      if (!gravador) return;
      if (estado() === 'recording') acumulado += (performance.now() - desde) / 1000;
      const parou = new Promise((r) => { gravador.onstop = r; });
      if (estado() !== 'inactive') gravador.stop();
      await parou;
      await salvando;
      cancelAnimationFrame(quadro);
      fluxo.getTracks().forEach((t) => t.stop());
      if (contexto) contexto.close().catch(() => {});
      document.removeEventListener('visibilitychange', aoVoltar);
      if (trava) trava.release().catch(() => {});
      gravador = null;
    },
  };
}
