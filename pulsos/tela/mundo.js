// CONTRATO DO MÓDULO: mundo
// O que a tela acrescenta às regras: o que vibra, pisca, solta fiapos e se condensa. Nada daqui volta para as regras.
// - cria(s, fundo) → m = {s, corpo, faiscas, piscas, cauda, cacos, correntes, pinceis, fundo}
// - passo(m, dt, feitio, leve, soa)   um passo, depois do passo das regras; soa(evento, s) toca cada evento
// - condensa(m, dt) · flui(m, x, y)   quanto a coisa em (x, y) já se mostrou fluida: 0 forma, 1 só fluido
// - raioDe(p), tintas(p), daFonte(p), de(m, p)
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de0 = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { lim, suave, achar } = de0('../nucleo/base.js', 'Base'), { K, quem, naTrilha, daCorrente } = de0('../nucleo/sim.js', 'Sim');
  const Condensado = de0('./condensado.js', 'Condensado'), Pinceis = de0('./pinceis.js', 'Pinceis');
  const COR = { A: 0x5fb8e8, B: 0xf0a13c }, OURO = 0xe9c98a, VOLTA = 6.283, POR_SEGUNDO = [3, 3, 9, 26, 26];
  const TINTAS_EU = [0xffffff, 0xf4f6fb, 0xdfe5f2, 0xffffff, 0xc7d3e6];
  const CORPOS = [[0xd8ccb2, 0xf0e6cf, 0xb8a888, 0xc9a98a], [0xcfc6b4, 0xece4d2, 0xa99a86, 0xa9b7b4], [0xddcda6, 0xf3e8c8, 0xbfa06a, 0xc98f5a]];
  const cria = (s, fundo = 0) => ({ s, corpo: {}, faiscas: [], piscas: [], cauda: [], cacos: [], correntes: [], par: 0, pinceis: Pinceis.cria(), fundo });
  const de = (m, p) => (m.corpo[p.id] = m.corpo[p.id] || { pulo: 0, vida: p.vida, nasce: p.visivel ? 1 : 0 });

  const raioDe = (p) => {
    if (p.tipo === 'outro') return 24 * (0.55 + 0.45 * p.pot);
    if (p.raio) return p.raio * (0.92 + 0.1 * (p.peso || 1));
    return daCorrente(p) ? 36 : p.tipo === 'ponte' || p.tipo === 'nucleo' ? 30 : 30 + 16 * p.vida;
  };
  function tintas(p) {
    if (p.tintas) return p.tintas;
    if (p.puxa) return [0x2c3350, 0x3d4468, 0x232842, 0x565a86];
    if (p.tipo === 'natureza') return p.rap < 0.4 ? [0x4f6b5e, 0x6d8a72, 0x3d5550, 0x82977a] : [0x3f7485, 0x5b96a3, 0x2f5a6e, 0x7fb0b0];
    if (daCorrente(p)) return [0xe6d2bf, 0xd9c3b0, 0xb99a82, 0xf3e6d8, COR[p.cor], p.tipo === 'fonteDupla' ? COR.B : COR[p.cor]];
    return p.tipo === 'nucleo' || p.vida < 0.5 ? [0x7a5f86, 0x9a7ba6, 0x574a6e, 0xb98fa0] : CORPOS[p.cena % 3];
  }
  // No fim da fase 5 o segredo se mostra: começa na forma que se completou e se alastra pelo lugar.
  const revelando = (s) => s.cena === 4 && s.ganhou && !s.fim;
  function flui({ s }, x, y) {
    if (s.fim) return 1;
    if (!revelando(s)) return 0;
    const h = quem(s, 'h');
    return lim((s.t - s.ganhou - 0.5 - Math.hypot(x - h.x, y - h.y) / 330) / 4.2, 0, 1);
  }
  function condensa(m, dt) {
    const s = m.s, e = s.eu;
    if (!s.fim && !revelando(s)) return;
    s.gente.forEach((p) => {
      if (!p.visivel) return;
      const c = de(m, p), jeito = p.tipo + (p.vida < 0.5);
      if (c.jeito !== jeito && !(c.fios && !s.fim)) { c.fios = c.fios ? Condensado.tinge(c.fios, tintas(p)) : Condensado.cria(tintas(p)); c.jeito = jeito; }
      Condensado.passo(c.fios, p, raioDe(p), e, dt, suave(flui(m, p.x, p.y), 0.05, 0.7));
    });
    const eu = m.corpo.eu = m.corpo.eu || { fios: Condensado.cria(TINTAS_EU) };
    eu.fios.forEach((f) => { f.vx -= (e.vx || 0) * dt * 2.2 * f.r; f.vy -= (e.vy || 0) * dt * 2.2 * f.r; }); // o corpo se alonga para trás do nado
    Condensado.passo(eu.fios, e, 24, e, dt, suave(flui(m, e.x, e.y), 0.05, 0.7));
  }

  function solta(m, x, y, n, forca, cor) {
    for (let i = 0; i < n; i++) { const a = Math.random() * VOLTA, v = forca * (0.4 + Math.random()); m.faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, cor }); }
  }
  function estilhaca(m, eu) {
    m.cacos = Array.from({ length: 28 }, () => { const a = Math.random() * VOLTA, d = Math.random() * 90; return { x: eu.x, y: eu.y, ax: eu.x + Math.cos(a) * d, ay: eu.y + Math.sin(a) * d }; });
  }
  const DO_SER = { // o que se solta do ser, em cada evento: quantos fiapos, com que força, de que cor
    mais: (eu) => [18, 130, eu.fluxos[eu.fluxos.length - 1].cor], laco: () => [24, 200, OURO], solta: () => [34, 260, OURO], onda: () => [8, 120, 0xc9a6ff],
  };
  function eventos(m, soa) {
    const s = m.s, eu = s.eu;
    s.eventos.forEach((e) => {
      soa(e, s);
      const p = achar(s.gente, e.id), c = p && de(m, p);
      if (c && e.tipo === 'come') c.pulo = Math.max(c.pulo, 0.35);
      if (c && (e.tipo === 'nasce' || e.tipo === 'festa')) { c.pulo = 1.4; solta(m, p.x, p.y, 26, 170, COR.A); if (s.cena === 4) solta(m, p.x, p.y, 16, 170, COR.B); }
      if (c && e.tipo === 'muda') { c.pulo = 1; solta(m, p.x, p.y, 30, 220, 0xc9ced6); }
      if (DO_SER[e.tipo]) solta(m, eu.x, eu.y, ...DO_SER[e.tipo](eu));
      if (e.tipo === 'fio') { const q = naTrilha(s); solta(m, (eu.x + q.x) / 2, (eu.y + q.y) / 2, 7, 130, OURO); }
      if (e.tipo === 'colapso') estilhaca(m, eu);
    });
  }

  // Formas que surgem e somem; uma corrente que passa por perto as sustenta um pouco.
  function piscaNoFinal(m, dt) {
    const s = m.s;
    if (!s.outros) s.gente.forEach((p) => {
      if (p.rap <= 0.6 || Math.random() >= (p.rap - 0.55) * 5 * dt) return;
      m.piscas.push({ x: p.x + (Math.random() - 0.5) * 170, y: p.y + (Math.random() - 0.5) * 170, lados: Math.floor(3 + Math.random() * 5), r: 7 + Math.random() * 14, t: 0, dura: 0.3 + Math.random() * 0.6, giro: Math.random() * 6 });
    });
    m.piscas = m.piscas.filter((p) => (p.t += dt) < p.dura);
  }
  function piscaNoLugar(m) {
    const s = m.s, x0 = s.cena * K.LARG, [a, b] = K.MAR;
    const n = s.cena === 0 && Math.random() < 0.7 ? quem(s, 'b') : s.cena === 2 && Math.random() < 0.4 && quem(s, 'n').visivel ? quem(s, 'n') : null;
    const x = n ? n.x + (Math.random() - 0.5) * 220 : s.cena >= 3 ? x0 + a + 20 + Math.random() * (b - a - 40) : x0 + Math.random() * 1000;
    const y = n ? n.y + (Math.random() - 0.5) * 220 : Math.random() * 640;
    m.piscas.push({ x, y, lados: [0, 3, 4, 5, 6, 7][Math.floor(Math.random() * 6)], r: 8 + Math.random() * 20, t: 0, dura: 0.35 + Math.random() * 0.8, giro: Math.random() * 6 });
  }
  function pisca(m, dt) {
    const s = m.s, eu = s.eu;
    if (s.fim) { piscaNoFinal(m, dt); return; }
    const calma = s.cena === 2 ? 1 - 0.95 * s.habito * (0.4 + 0.6 * Math.min(1, s.liso / 4)) : s.cena >= 3 && s.via === 'liso' ? 0.7 : 1;
    if (Math.random() < POR_SEGUNDO[s.cena] * calma * dt) piscaNoLugar(m);
    m.piscas = m.piscas.filter((p) => {
      p.quente = s.contas.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 45) || (eu.fila.length > 0 && Math.hypot(eu.x - p.x, eu.y - p.y) < 70);
      p.t += dt * (p.quente ? 0.25 : 1);
      return p.t < p.dura;
    });
  }

  function seguem(m, dt) { // os fios em volta do ser mostram o que ele leva, na ordem: o de dentro é o que veio primeiro
    const s = m.s, eu = s.eu, velhos = m.cauda;
    let i = 0;
    m.cauda = eu.fila.map((cor) => {
      while (i < velhos.length && velhos[i].cor !== cor) i++;
      return i < velhos.length ? velhos[i++] : { cor, x: eu.x, y: eu.y, r: 74, a: Math.random() * VOLTA, t: 0 };
    });
    m.cauda.forEach((c, j) => { const k = Math.min(1, dt * (16 - 1.6 * j)); c.x += (eu.x - c.x) * k; c.y += (eu.y - c.y) * k; c.r += (35 + j * 6.5 - c.r) * dt * 5; c.a += dt * (2.6 - 0.22 * j); c.t += dt; });
    m.par = 1 - m.par;
    if (!s.contas.length && !m.correntes.length) return;
    const tidas = new Set(m.correntes.map((f) => f.c)); // o que passa de um a outro deixa um fio
    s.contas.forEach((c) => { if (!tidas.has(c)) m.correntes.push({ c, h: [[c.x, c.y]], q: Math.random() * 6 }); });
    if (m.par) return;
    const voando = new Set(s.contas);
    m.correntes = m.correntes.filter((f) => { const vai = voando.has(f.c); if (vai) f.h.push([f.c.x, f.c.y]); if (!vai || f.h.length > 15) f.h.shift(); return f.h.length > 1 || vai; });
  }
  function assenta(m, dt) {
    const s = m.s;
    s.gente.forEach((p) => { const c = de(m, p); c.vida += (p.vida - c.vida) * dt * 4; c.pulo = Math.max(0, c.pulo - dt); if (p.visivel) c.nasce = Math.min(1, c.nasce + dt); });
    m.faiscas = m.faiscas.filter((f) => { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.97; f.vy *= 0.97; return (f.t += dt) < 1; });
    if (s.eu.colapso) m.cacos.forEach((c) => {
      const volta = s.eu.colapso < 0.7, ax = volta ? s.cena * K.LARG + (s.margem === 'e' ? 240 : 900) : c.ax, ay = volta ? s.eu.y : c.ay;
      c.x += (ax - c.x) * dt * 6; c.y += (ay - c.y) * dt * 6;
    });
    const quente = s.fim ? lim(0.75 - s.gente.reduce((n, p) => n + p.rap, 0) / s.gente.length * 1.3, 0, 1) : s.cena === 2 ? s.sulco * (1 - 0.45 * s.tres) : s.cena > 2 ? (s.via === 'liso' ? 0.7 : 0.35) : 0;
    m.fundo += (quente - m.fundo) * dt;
  }
  function passo(m, dt, feitio, leve, soa, outra) { eventos(m, soa); pisca(m, dt); seguem(m, dt); m.pinceis.passo(m.s, dt, feitio, leve, outra); condensa(m, dt); assenta(m, dt); }

  const api = { cria, passo, condensa, flui, revelando, raioDe, tintas, de, COR, OURO };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Mundo = api;
})(this);
