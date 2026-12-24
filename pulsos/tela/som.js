// CONTRATO DO MÓDULO: som
// A corrente toca a música; ligar-se é a corrente que se abre, no tom da música; o hábito é um embalo grave, o caos um chiado.
// - Som.inicia()  num gesto de quem joga (os navegadores exigem) · evento(e, s) · ambiente(s, dt) a cada passo · alternaMudo()
// O contexto de áudio é um só. Fora da tela, silêncio. Os fios que passam (pega, come) são mudos: quem canta é a corrente.
(function (raiz) {
  'use strict';
  const { Musica, Ritornelo, Sim, Base } = raiz, VOLUME = 0.5, CANTO = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
  const musica = Musica.cria();
  let ctx = null, geral, embalo, chiado, ruido, sala, chao, mudo = false, polo = -1, ultimaTroca = -9;

  const ganho = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filtro = (tipo, freq, q) => { const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; if (q) f.Q.value = q; return f; };
  function oscila(tipo, freq, para, desafina = 0) {
    const o = ctx.createOscillator();
    o.type = tipo; o.frequency.value = freq; o.detune.value = desafina; o.connect(para);
    return o;
  }
  function sopro(v, t, sobe, vol, dura) { // enche e recolhe
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + sobe); v.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  }
  function ligaSala() { // o eco em que tudo soa, e o chão grave, que se abre quando a água corre
    const n = Math.round(ctx.sampleRate * 3.2), b = ctx.createBuffer(2, n, ctx.sampleRate), eco = ctx.createConvolver(), molhado = ganho(0.55);
    [0, 1].forEach((c) => { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; });
    eco.buffer = b; sala = ganho(1.9); sala.connect(geral); sala.connect(eco).connect(molhado).connect(geral);
    const f = filtro('lowpass', 250), v = ganho(0);
    f.connect(v).connect(sala);
    chao = { f, v, vozes: Musica.CHAO[0].map((q, i) => { const g = ganho([0.35, 0.6, 0.35][i]), o = oscila(i ? 'triangle' : 'sawtooth', q, g, i * 4 - 4); g.connect(f); o.start(); return o; }) };
  }
  function ligaChiado() {
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruido.getChannelData(0), n = ctx.createBufferSource();
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = ruido; n.loop = true; chiado = ganho(0); n.connect(filtro('bandpass', 500, 0.6)).connect(chiado).connect(geral); n.start();
  }
  function inicia() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    ctx = new AudioContext(); geral = ganho(mudo ? 0 : VOLUME);
    geral.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    embalo = ganho(0); embalo.connect(filtro('lowpass', 600)).connect(geral);
    [98, 146.8, 196, 220].forEach((q) => oscila('triangle', q, embalo).start());
    ligaChiado(); ligaSala();
  }

  function boia(n) { // uma boia que deu meia volta
    const t = ctx.currentTime, v = ganho(0), hv = ganho(0.08 + 0.22 * n.forte), lado = ctx.createStereoPanner();
    lado.pan.value = n.lado; sopro(v, t, 0.02 + 0.16 * (1 - n.forte), n.vol, n.dura);
    hv.connect(v); v.connect(lado).connect(sala);
    [oscila('sine', n.f, v), oscila('triangle', n.f * 2, hv)].forEach((o) => { o.start(t); o.stop(t + n.dura + 0.05); });
  }
  function tom(freq, vol, dura, tipo = 'sine', ate = 0) {
    if (!ctx) return;
    const t = ctx.currentTime, g = ganho(0), o = oscila(tipo, freq, g);
    if (ate) { o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(ate, t + dura); }
    sopro(g, t, 0.015, vol, dura); g.connect(geral); o.start(t); o.stop(t + dura + 0.05);
  }
  const acorde = (n, vol) => n.forEach((f, i) => setTimeout(() => tom(f, vol, 1.2, 'triangle'), i * 110));

  // Trocar de ligação: um sopro de água por baixo, que enche e recolhe, e uma nota do acorde que já soa, no mesmo eco da música.
  const ABRE = { sobe: 0.45, dura: 2.4, de: 160, ate: 520, vol: 0.05, nota: 0.045 }, FECHA = { sobe: 0.12, dura: 1.8, de: 420, ate: 140, vol: 0.03, nota: 0.03 };
  function troca(p, s, abre) {
    const t = ctx.currentTime, j = abre ? ABRE : FECHA;
    if (t - ultimaTroca < 1.4) return; // quem troca depressa não vira batuque
    ultimaTroca = t;
    const n = ctx.createBufferSource(), f = filtro('lowpass', j.de, 0.5), v = ganho(0), lado = ctx.createStereoPanner();
    f.frequency.setValueAtTime(j.de, t); f.frequency.exponentialRampToValueAtTime(j.ate, t + j.dura * 0.45); f.frequency.exponentialRampToValueAtTime(130, t + j.dura);
    sopro(v, t, j.sobe, j.vol, j.dura); lado.pan.value = p ? Base.lim((p.x - s.eu.x) / 400, -0.6, 0.6) : 0;
    n.buffer = ruido; n.loop = true; n.connect(f).connect(v).connect(lado).connect(sala); n.start(t, Math.random()); n.stop(t + j.dura + 0.05);
    const notas = Musica.CHAO[Math.max(0, polo)];
    boia({ f: abre ? notas[p && p.rap > 0.5 ? 2 : 1] : notas[0], vol: j.nota, dura: 3.2, forte: 0, lado: lado.pan.value });
  }

  const SONS = {
    liga: (p, s) => troca(p, s, true), rompe: (p, s) => troca(p, s, false),
    nasce: () => acorde([392, 523.3, 659.3], 0.2), festa: () => acorde([261.6, 329.6, 392, 523.3, 659.3], 0.2), trilha: () => acorde([196, 293.7], 0.15),
    prende: () => acorde([98, 146.8, 196], 0.3), refaz: () => acorde([196, 293.7], 0.12), laco: () => acorde([220, 330, 440], 0.18),
    mais: () => acorde([220, 277, 330, 494], 0.12), fim: () => acorde([196, 261.6, 329.6, 392, 523.3, 659.3], 0.18),
    some: () => tom(420, 0.12, 0.8, 'sine', 120), fio: () => tom(700, 0.22, 0.14, 'sawtooth', 200), solta: () => tom(900, 0.3, 0.9, 'sawtooth', 60),
    colapso: () => { tom(500, 0.25, 1.3, 'sawtooth', 45); tom(740, 0.12, 0.9, 'triangle', 60); },
    onda: () => { tom(554.4, 0.14, 0.5); tom(622.3, 0.1, 0.7); }, brota: () => SONS.onda(),
    canto: (p, s, e) => tom(CANTO[e.nota], 0.11, 0.9, 'triangle'),
    mergulha: () => { tom(330, 0.1, 7, 'sine', 55); tom(495, 0.05, 7, 'sine', 82); }, emerge: () => { tom(55, 0.1, 7, 'sine', 330); tom(82, 0.05, 7, 'sine', 495); },
    muda: () => { tom(440, 0.1, 0.5, 'triangle', 880); tom(660, 0.08, 0.7, 'sine', 330); }, desperta: () => { tom(294, 0.1, 1.6, 'sine', 440); tom(441, 0.06, 2.4, 'triangle', 392); },
    encontro: () => tom(185, 0.07, 0.9, 'triangle', 165), // o mesmo som para todos: não se sabe ainda
    menos: () => tom(165, 0.12, 2.2, 'sine', 82), soltou: () => tom(392, 0.07, 1.2, 'sine', 262),
  };
  function evento(e, s) { if (ctx && SONS[e.tipo]) SONS[e.tipo](Base.achar(s.gente, e.id), s, e); }

  let volta = 0, qual = 0;
  function ambiente(s, dt) {
    if (!ctx) return;
    const t = ctx.currentTime, para = (g, v, k) => g.setTargetAtTime(v, t, k);
    Musica.passo(musica, s, dt).forEach(boia);
    if (s.cena > 2 && s.melodia.length > 2 && s.eu.ocioso > 1 && Ritornelo.abrigo(s, s.eu) && (volta += dt) > 0.5) { volta = 0; tom(CANTO[s.melodia[qual++ % s.melodia.length]], 0.07, 0.8); } // em casa, a canção volta sozinha
    if (polo !== musica.polo) { polo = musica.polo; chao.vozes.forEach((o, i) => para(o.frequency, Musica.CHAO[polo][i], 1.2)); }
    if ((ambiente.vez = ((ambiente.vez || 0) + 1) % 6) !== 0) return; // os volumes escorrem devagar: dez ajustes por segundo bastam
    para(chao.f.frequency, 180 + 5 * Math.min(200, musica.vel), 0.8); para(chao.v.gain, 0.06 * (1 - 0.5 * s.habito), 1.5);
    para(embalo.gain, s.fim ? 0.07 * Math.max(0, 1 - 1.6 * s.eu.rap) : 0.07 * s.habito * (s.preso ? 0.3 + 0.7 * s.forca : 1), 0.5);
    para(chiado.gain, s.fim ? 0.09 * Math.max(0, s.eu.rap - 0.5) : Sim.noMar(s) ? 0.03 + 0.22 * (1 - s.eu.coesao) : 0.008 * (1 - s.habito), 0.15);
  }
  function alternaMudo() { mudo = !mudo; if (ctx) geral.gain.value = mudo ? 0 : VOLUME; }
  document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  raiz.Som = { inicia, evento, ambiente, alternaMudo };
})(this);
