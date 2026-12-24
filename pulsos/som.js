// Som: notas sobem conforme algo ganha consistência; o hábito vira um embalo; o caos é um chiado; a onda entra fora do compasso.
const Som = (() => {
  const ESCALA = [196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
  let ctx = null, geral, embalo, chiado, mudo = false, ruido = null, sala, chao, mus = Mus.cria(), polo = -1;
  function inicia() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new AudioContext(); geral = ctx.createGain(); geral.gain.value = 0.5;
    geral.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    embalo = ctx.createGain(); embalo.gain.value = 0; const f = ctx.createBiquadFilter(); f.frequency.value = 600; embalo.connect(f).connect(geral);
    [98, 146.8, 196, 220].forEach((q) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = q; o.connect(embalo); o.start(); });
    ligaChiado(); ligaSala();
  }
  function ligaSala() { // o eco em que tudo soa, e o chão grave, que se abre quando a água corre
    const n = Math.round(ctx.sampleRate * 3.2), b = ctx.createBuffer(2, n, ctx.sampleRate); [0, 1].forEach((c) => { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; });
    sala = ctx.createGain(); const eco = ctx.createConvolver(), molhado = ctx.createGain(); eco.buffer = b; molhado.gain.value = 0.55; sala.gain.value = 1.9; sala.connect(geral); sala.connect(eco).connect(molhado).connect(geral);
    const f = ctx.createBiquadFilter(), v = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 250; v.gain.value = 0; f.connect(v).connect(sala);
    chao = { f, v, vozes: Mus.CHAO[0].map((q, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = q; o.detune.value = i * 4 - 4; g.gain.value = [0.35, 0.6, 0.35][i]; o.connect(g).connect(f); o.start(); return o; }) };
  }
  function boia(n) { // uma boia que deu meia volta
    const t = ctx.currentTime, o = ctx.createOscillator(), h = ctx.createOscillator(), hv = ctx.createGain(), v = ctx.createGain(), lado = ctx.createStereoPanner(); o.frequency.value = n.f; h.frequency.value = n.f * 2; h.type = 'triangle'; hv.gain.value = 0.08 + 0.22 * n.forte; lado.pan.value = n.lado;
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(n.vol, t + 0.02 + 0.16 * (1 - n.forte)); v.gain.exponentialRampToValueAtTime(0.0001, t + n.dura); o.connect(v); h.connect(hv).connect(v); v.connect(lado).connect(sala); [o, h].forEach((q) => { q.start(t); q.stop(t + n.dura + 0.05); });
  }
  function musica(s, dt) {
    Mus.passo(mus, s, dt).forEach(boia); const t = ctx.currentTime;
    chao.f.frequency.setTargetAtTime(180 + 5 * Math.min(200, mus.vel), t, 0.8); chao.v.gain.setTargetAtTime(0.06 * (1 - 0.5 * s.habito), t, 1.5);
    if (polo !== mus.polo) { polo = mus.polo; chao.vozes.forEach((o, i) => o.frequency.setTargetAtTime(Mus.CHAO[polo][i], t, 1.2)); }
  }
  function ligaChiado() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); n.buffer = ruido = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6;
    chiado = ctx.createGain(); chiado.gain.value = 0; n.connect(f).connect(chiado).connect(geral); n.start();
  }
  function tom(freq, vol, dur, tipo, ate) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = tipo || 'sine'; o.frequency.setValueAtTime(freq, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(geral); o.start(t); o.stop(t + dur + 0.05);
  }
  // Água batendo em água: a pancada surda, o borrifo que se abre e as bolhas que sobem. Pesada no lento, miúda no rápido.
  function agua(peso, vol) {
    if (!ctx) return; const t = ctx.currentTime, dura = 0.28 + 0.5 * peso;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); n.buffer = ruido; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(2600 - 1300 * peso, t); f.frequency.exponentialRampToValueAtTime(480 - 180 * peso, t + dura);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + 0.012); v.gain.exponentialRampToValueAtTime(vol * 0.25, t + 0.09); v.gain.exponentialRampToValueAtTime(0.0001, t + dura); n.connect(f).connect(v).connect(geral); n.start(t, Math.random()); n.stop(t + dura + 0.05);
    const gota = (q, ate, em, d, w) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(q, em); o.frequency.exponentialRampToValueAtTime(ate, em + d); a.gain.setValueAtTime(0.0001, em); a.gain.exponentialRampToValueAtTime(w, em + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, em + d); o.connect(a).connect(geral); o.start(em); o.stop(em + d + 0.02); };
    gota(190 - 70 * peso, 70, t, 0.12 + 0.1 * peso, vol * 0.7);
    for (let i = 0, k = 4 + Math.floor(Math.random() * 4); i < k; i++) { const q = (420 + Math.random() * 700) * (1.35 - 0.6 * peso); gota(q, q * (1.4 + Math.random() * 0.6), t + 0.03 + Math.random() * dura * 0.8, 0.04 + Math.random() * 0.06, vol * (0.15 + Math.random() * 0.3)); }
  }
  const acorde = (n, vol) => n.forEach((f, i) => setTimeout(() => tom(f, vol, 1.2, 'triangle'), i * 110));
  function evento(e, s) {
    const p = s.gente.find((q) => q.id === e.id), v = p ? p.vida : 0;
    switch (e.tipo) {
      case 'liga': return agua(1 - (p ? p.rap : 0.5), 0.5);
      case 'rompe': return tom(300, 0.12, 0.18, 'triangle', 140);
      case 'pega': return tom(ESCALA[Math.min(9, s.eu.fila.length + 1)] * (e.cor === 'B' ? 1.5 : 1), 0.09, 0.2, e.cor === 'B' ? 'triangle' : 'sine');
      case 'come': if (p.cena === s.cena) tom(ESCALA[Math.round(v * 9)] * (e.cor === 'B' ? 1.5 : 1), 0.12, 0.35, 'triangle'); return;
      case 'nasce': return acorde([392, 523.3, 659.3], 0.2);
      case 'festa': return acorde([261.6, 329.6, 392, 523.3, 659.3], 0.2);
      case 'trilha': return acorde([196, 293.7], 0.15);
      case 'prende': return acorde([98, 146.8, 196], 0.3);
      case 'some': return tom(420, 0.12, 0.8, 'sine', 120);
      case 'colapso': tom(500, 0.25, 1.3, 'sawtooth', 45); return tom(740, 0.12, 0.9, 'triangle', 60);
      case 'refaz': return acorde([196, 293.7], 0.12);
      case 'onda': case 'brota': tom(554.4, 0.14, 0.5); return tom(622.3, 0.1, 0.7);
      case 'fio': return tom(700, 0.22, 0.14, 'sawtooth', 200);
      case 'canto': return tom([220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3][e.nota], 0.11, 0.9, 'triangle');
      case 'mergulha': tom(330, 0.1, 7, 'sine', 55); tom(495, 0.05, 7, 'sine', 82); return;
      case 'muda': tom(440, 0.1, 0.5, 'triangle', 880); return tom(660, 0.08, 0.7, 'sine', 330);
      case 'desperta': tom(294, 0.1, 1.6, 'sine', 440); return tom(441, 0.06, 2.4, 'triangle', 392);
      case 'emerge': tom(55, 0.1, 7, 'sine', 330); return tom(82, 0.05, 7, 'sine', 495);
      case 'encontro': return tom(185, 0.07, 0.9, 'triangle', 165); // o mesmo som para todos: não se sabe ainda
      case 'mais': return acorde([220, 277, 330, 494], 0.12);
      case 'menos': return tom(165, 0.12, 2.2, 'sine', 82);
      case 'soltou': return tom(392, 0.07, 1.2, 'sine', 262);
      case 'laco': return acorde([220, 330, 440], 0.18);
      case 'solta': tom(900, 0.3, 0.9, 'sawtooth', 60); return;
      case 'fim': return acorde([196, 261.6, 329.6, 392, 523.3, 659.3], 0.18);
    }
  }
  let volta = 0, qual = 0;
  function ambiente(s, dt) {
    if (!ctx) return; musica(s, dt);
    if (s.cena > 2 && s.melodia.length > 2 && s.eu.ocioso > 1 && Rit.abrigo(s, s.eu) && (volta += dt) > 0.5) { volta = 0; tom([220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3][s.melodia[qual++ % s.melodia.length]], 0.07, 0.8, 'sine'); } // em casa, a canção volta sozinha
    embalo.gain.setTargetAtTime(s.fim ? 0.07 * Math.max(0, 1 - 1.6 * s.eu.rap) : 0.07 * s.habito * (s.preso ? 0.3 + 0.7 * s.forca : 1), ctx.currentTime, 0.5);
    chiado.gain.setTargetAtTime(s.fim ? 0.09 * Math.max(0, s.eu.rap - 0.5) : Sim.noMar(s) ? 0.03 + 0.22 * (1 - s.eu.coesao) : 0.008 * (1 - s.habito), ctx.currentTime, 0.15);
  }
  function alternaMudo() { mudo = !mudo; if (ctx) geral.gain.value = mudo ? 0 : 0.5; }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); }); // fora da tela, silêncio
  return { inicia, evento, ambiente, alternaMudo };
})();
