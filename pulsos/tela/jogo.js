// CONTRATO DO MÓDULO: jogo (a página)
// Junta tudo: entrada → regras → mundo da tela → vista → lista de traços → pintor. Passo fixo de 1/60 s, por mais que a tela demore.
// Teclas: setas ou WASD andam, C contempla, M cala, R recomeça o lugar. Dedo: chama; dois toques contemplam.
// Endereço: #0 o mar, onde se escolhe o jogo (é o que abre em nstack.com.br/turbilhao/, que marca a página com data-abre="mar"); #1 a #5 cada lugar, por quem desviou; #6 o último, por quem ficou; #7 e #8 o final dos dois caminhos; #9 o despertar; #10 os outros.
// ?tinta=2d usa o pintor de reserva; ?perguntas liga as perguntas já na primeira vez, ?perguntas=nao as desliga. Para medir e conferir: window.pulsos {estado, mergulho, pintor, avanca(seg), desenha(), leve}.
(function (raiz) {
  'use strict';
  const { Sim, Final, Outros, Base, Mundo, Vista, Pintura, Tinta, TintaGL, Tinta2D, Som, Toque, Perguntas, Mar, Aneis } = raiz;
  const { lim } = Base, DT = 1 / 60, ENGASGO = 0.1, ENTRA = 2.4, SAI = 1.2, dedal = matchMedia('(pointer: coarse)').matches;
  let tela = document.getElementById('tela');
  function escolhePintor() { // sem placa que sirva, o pintor de reserva
    if (/[?&]tinta=2d/.test(location.search)) return Tinta2D.cria(tela);
    try { const gl = TintaGL.cria(tela); if (gl) return gl; } catch (e) { // um canvas que já foi da placa não aceita o 2D: põe-se outro no lugar
      const outra = tela.cloneNode(); tela.replaceWith(outra); tela = outra;
    }
    return Tinta2D.cria(tela);
  }
  const pintor = escolhePintor(), tracos = Tinta.cria();
  const DIR = { ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowDown: [0, 1], KeyS: [0, 1], ArrowUp: [0, -1], KeyW: [0, -1] };
  const teclas = new Set(), medida = () => ({ larg: innerWidth, alt: innerHeight });
  const guarda = () => { try { return raiz.localStorage; } catch (e) { return null; } }; // há navegador que nega só de perguntar
  let perguntas = null; // só de uma travessia para a outra: quem ainda não chegou ao final não vê nenhuma
  let m, vista, contempla = false, leve = dedal && pintor.nome === '2d' ? 0.6 : 1, veu = 0, entrando = null, ritmo = DT, sobra = 0, antes = 0;

  function comeca(lugar, via, { final = false, despertar = false, outros = false } = {}) {
    const s = Sim.criar(lugar, via);
    if (final) Sim.abreFinal(s);
    if (despertar) { s.livre = Final.F.DESPERTA - 3; s.eu.andou = true; }
    if (!outros || !m) perguntas = Perguntas.ligadas(location.search, guarda()) ? Perguntas.cria() : null;
    m = Mundo.cria(outros ? Outros.cria(s) : s); vista = Vista.cria(lugar, medida);
  }
  function abreMar() { perguntas = null; m = Mundo.cria(Mar.cria()); vista = Vista.cria(0, medida); vista.inteira(); }
  function doEndereco() {
    const pede = location.hash.slice(1);
    veu = entrando ? 1 : 0; entrando = null;
    if (pede === '0' || (!pede && document.documentElement.dataset.abre === 'mar')) { abreMar(); return; }
    const n = lim(Math.floor(Number(location.hash.slice(1))) || 1, 1, 10);
    m = null; // outra travessia, com as suas perguntas
    comeca(Math.min(n, 5) - 1, n === 6 || n === 8 ? 'liso' : 'aberto', { final: n > 6, despertar: n === 9, outros: n === 10 });
  }
  function recomeca() { // o lugar atual; do final, volta-se ao primeiro
    const s = m.s;
    if (s.mar) { entrando = null; abreMar(); return; }
    if (s.outros) comeca(4, s.via, { outros: true, final: true }); else if (s.fim) comeca(0, 'aberto'); else comeca(s.cena, s.via);
  }
  // C: só olhar. O ser segue a corrente, nada se cobra, nada avança, e a vista passeia. C de novo, ou andar, devolve.
  function olha(sim) { contempla = sim; teclas.clear(); tela.style.cursor = sim ? 'none' : ''; }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Som.inicia();
    if (DIR[e.code]) { if (contempla && !e.repeat) olha(false); if (!contempla) teclas.add(e.code); e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'KeyM') Som.alternaMudo();
    if (e.code === 'KeyC') olha(!contempla);
    if (e.code === 'KeyR') { olha(false); recomeca(); }
  });
  addEventListener('keyup', (e) => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear());
  addEventListener('hashchange', doEndereco); addEventListener('resize', () => vista.mede());
  ['pointerdown', 'pointerup'].forEach((n) => addEventListener(n, () => Som.inicia())); tela.addEventListener('contextmenu', (e) => e.preventDefault());
  const mao = Toque.cria(tela, { olhar: () => olha(!contempla), sair: () => olha(false), contemplando: () => contempla });

  function daTecla() {
    let dx = 0, dy = 0;
    teclas.forEach((t) => { dx += DIR[t][0]; dy += DIR[t][1]; });
    [dx, dy] = vista.vira(Math.sign(dx), Math.sign(dy));
    return { dx, dy };
  }
  function entrada() { // teclas; senão, o dedo
    const d = daTecla(), parado = { dx: 0, dy: 0 };
    if (d.dx || d.dy) return d;
    const p = !vista.mergulho && mao.dedo();
    if (contempla || !p) return parado;
    const z = vista.zoom(vista.cam.larg), [x, y] = vista.vira(p.x - vista.larg / 2, p.y - vista.alt / 2), dx = vista.cam.x + x / z - m.s.eu.x, dy = vista.cam.y + y / z - m.s.eu.y;
    return Math.hypot(dx, dy) > 16 ? { dx, dy } : parado;
  }

  function mergulhaNoJogo() { // escolhido, a vista entra no redemoinho, e do outro lado está o jogo
    const s = m.s, e = s.escolhe;
    if (!entrando && e && e.k >= 1) { entrando = { id: e.id, abre: e.abre, t: 0 }; Som.evento({ tipo: 'mergulha', id: 'eu' }, s); }
    if (!entrando) { vista.segue(s, DT); return; }
    entrando.t += DT;
    vista.entra(Base.achar(s.gente, entrando.id), Math.min(1, entrando.t / ENTRA));
    if (entrando.t >= ENTRA && !entrando.foi) { entrando.foi = true; location.hash = String(entrando.abre); } // o voltar do navegador devolve o mar
  }
  function umPasso() {
    m.s.contempla = contempla;
    if (m.s.mar) Mar.passo(m.s, DT, entrando ? {} : entrada()); else Sim.passo(m.s, DT, entrada());
    if (m.s.eventos.some((e) => e.tipo === 'fim')) Perguntas.atravessou(guarda());
    if (perguntas) perguntas.passo(m.s, DT, vista.deitado());
    m = vista.mergulhos(m, DT, Som.evento);
    Mundo.passo(m, DT, vista.feitio(), leve, Som.evento, perguntas && perguntas.texto ? perguntas.mexe : null);
    if (m.s.mar) mergulhaNoJogo(); else vista.segue(m.s, DT);
    veu = Math.max(0, veu - DT / SAI);
  }
  function desenha() {
    Pintura.mostra(tracos, vista, m, { dedal, dpr: Math.min(devicePixelRatio || 1, dedal ? 2 : 3) });
    if (m.s.mar) Aneis.desenha(tracos, m.s);
    const cobre = entrando ? lim((entrando.t - ENTRA * 0.6) / (ENTRA * 0.4), 0, 1) : veu;
    if (cobre > 0) Aneis.veu(tracos, vista, Pintura.corFundo(m), cobre);
    if (perguntas && !vista.mergulho) perguntas.desenha(tracos, Pintura.corFundo(m));
    pintor.mostra(tracos);
  }
  function quadro(agora) {
    const gasto = (agora - antes) / 1000;
    if (gasto < 0.2) ritmo += (gasto - ritmo) * 0.03;
    leve = lim(leve + (ritmo > 0.023 ? -0.003 : ritmo < 0.0185 ? 0.0005 : 0), 0.35, 1); // alivia a pintura se a tela engasga
    sobra = Math.min(ENGASGO, sobra + gasto); antes = agora;
    while (sobra >= DT) { umPasso(); Som.ambiente(m.s, DT); sobra -= DT; }
    desenha(); requestAnimationFrame(quadro);
  }
  raiz.pulsos = {
    get estado() { return m.s; }, get mundo() { return m; }, get vista() { return vista; }, get perguntas() { return perguntas; }, get mergulho() { return vista.mergulho && vista.mergulho.t / vista.mergulho.dura; },
    get leve() { return leve; }, pintor, tracos, desenha, umPasso, avanca(seg) { for (let t = 0; t < seg; t += DT) umPasso(); desenha(); },
  };
  doEndereco();
  requestAnimationFrame((t) => { antes = t; quadro(t); });
})(this);
