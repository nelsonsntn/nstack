// CONTRATO DO MÓDULO: habito (núcleo puro)
// A fase 3: repetir firma uma corrente, que passa a segurar. Insistir para fora não a rompe: ela se abre e corre pelos três.
// - naTrilha(s)   o ponto da trilha mais perto do ser · folga(s)  quanto se pode afastar dela
// - firma(s, dt)  a corrente do hábito cresce até onde as entregas mandam
// - prende(s, dt, quer, dx, dy)  segura, cede ou se abre · ondas(s, dt)  um ritmo alheio atravessa o caminho
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { lim, dist } = no ? require('./base.js') : raiz.Base;
  const { eixo } = no ? require('./corrente.js') : raiz.Corrente;
  const { K, avisa, quem } = no ? require('./lugares.js') : raiz.Lugares;
  const FIOS = 8; // em quantos estalos a resistência se gasta

  function naTrilha(s) {
    const u = eixo(s), k = lim((s.eu.x - 2500) * u.x + (s.eu.y - 320) * u.y, -K.MEIA_TRILHA, K.MEIA_TRILHA);
    return { x: 2500 + u.x * k, y: 320 + u.y * k };
  }
  const folga = (s) => K.FOLGA + (K.FOLGA_MAX - K.FOLGA) * (1 - s.forca);

  function firma(s, dt) {
    s.tres += ((s.solto ? 1 : s.preso ? 0.4 * (1 - s.forca) : 0) - s.tres) * Math.min(1, dt * 0.7);
    const alvo = s.cena !== 2 ? 0 : Math.min(1, (s.entregas + s.levou / K.MAO) / K.ENTREGAS);
    s.sulco += (alvo - s.sulco) * Math.min(1, dt * 1.2);
  }
  function abre(s) { // nada se rompe: a mesma corrente ganha outro rumo
    const n = quem(s, 'n');
    s.preso = false; s.solto = true; s.forca = 1; s.liso = 0; s.eu.vx = s.eu.vy = 0;
    if (!n.visivel) { n.visivel = true; avisa(s, 'brota', n.id); }
    avisa(s, 'solta', 'eu');
  }
  function prende(s, dt, quer, dx, dy) {
    const eu = s.eu, c = naTrilha(s), d = dist(eu, c), F = folga(s), antes = Math.ceil(s.forca * FIOS);
    const insiste = quer && d > F * 0.7 && dx * (eu.x - c.x) + dy * (eu.y - c.y) > 0.3 * d;
    s.forca = lim(s.forca + (insiste ? -K.DESGASTE : K.REFAZ) * dt, 0, 1);
    if (insiste && Math.ceil(s.forca * FIOS) < antes) avisa(s, 'fio', 'eu');
    if (s.forca <= 0) { abre(s); return; }
    if (!quer || d <= F) return; // sem remar, já está em órbita
    const v = Math.min(d - F, (d - F) * 12 * dt);
    eu.x += (c.x - eu.x) / d * v; eu.y += (c.y - eu.y) / d * v;
  }
  function ondas(s, dt) {
    if (s.cena !== 2 || s.ganhou || s.solto) return;
    const n = quem(s, 'n');
    if (!n.visivel || n.tipo !== 'nucleo') return;
    const r0 = s.onda * K.ONDA_VEL;
    s.onda = (s.onda + dt) % K.ONDA_CADA;
    const r = s.onda * K.ONDA_VEL, d = dist(n, s.eu);
    if (!(r > r0 && d >= r0 && d < r)) return;
    const u = eixo(s);
    s.eu.x += u.y * 26; s.eu.y -= u.x * 26; avisa(s, 'onda', n.id);
  }
  const api = { naTrilha, folga, firma, prende, ondas };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Habito = api;
})(this);
