// Ritornelo: passar de novo por onde já se passou abre uma corrente no turbilhão. Ela ampara; fechada em círculo, abriga;
// entre duas coisas, leva a cor de uma à outra; onde duas se cruzam, abre. Esquecida, volta a ser só turbilhão.
(function (raiz) {
  'use strict';
  const R = { CELA: 34, VOLTA: 2.5, FIRME: 1.5, MAX: 9, ESQUECE: 30, SOME: 0.05, ALCANCE: 140, CADA: 1.1, MALHA: 20, RAIO: 130, RAIA: 30, FORCA: 150 };
  const chave = (x, y) => Math.floor(x / R.CELA) + ',' + Math.floor(y / R.CELA);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const firme = (c) => !!c && c.n >= R.FIRME;
  function vizinhas(s, p) {
    const i = Math.floor(p.x / R.CELA), j = Math.floor(p.y / R.CELA), l = [];
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (i + a) + ',' + (j + b); if (s.chao[k]) l.push([k, s.chao[k]]); }
    return l.sort((m, n) => dist(m[1], p) - dist(n[1], p));
  }
  function pisa(s) {
    const eu = s.eu, perto = vizinhas(s, eu), atual = s.chao[s.pisando];
    if (atual && dist(atual, eu) < R.CELA * 0.62) { atual.t = s.t; return; }
    const antiga = perto.find(([k, c]) => k !== s.pisando && s.t - c.t > 0.8 && dist(c, eu) < R.CELA * 1.15); // perto basta: ninguém pisa duas vezes no mesmo ponto
    let k = antiga ? antiga[0] : chave(eu.x, eu.y);
    if (!s.chao[k]) s.chao[k] = { n: 0, x: eu.x, y: eu.y, rumo: [0, 0], t: -99, contada: -99, liga: {}, deu: false };
    if (k === s.pisando) { atual.t = s.t; return; }
    const c = s.chao[k], antes = c.n; if (s.t - c.contada > R.VOLTA) { c.n = Math.min(R.MAX, c.n + 1 + (s.contra > 0.95 ? 0.6 : 0)); c.contada = s.t; } c.t = s.t; // conta desde a última contada: idas e vindas curtas também valem
    if (atual && dist(atual, c) < R.CELA * 2.2) { atual.liga[k] = 1; c.liga[s.pisando] = 1; const d = dist(atual, c) || 1, v = [(c.x - atual.x) / d, (c.y - atual.y) / d]; c.rumo = c.rumo.map((r, i) => r * 0.55 + v[i] * 0.45); }
    s.pisando = k; s.chaoMudou = true;
    if (antes >= 1) { const nota = Math.abs(Math.floor(c.x / 90) * 2 + Math.floor(c.y / 90) * 3) % 8; if (nota !== s.nota || s.t - s.cantou > 0.8) { s.nota = nota; s.cantou = s.t; s.melodia = [...s.melodia, nota].slice(-8); s.eventos.push({ tipo: 'canto', id: 'eu', nota }); } }
  }
  function esquece(s, dt) {
    s.relogio += dt; if (s.relogio < 1) return; s.relogio = 0;
    Object.keys(s.chao).forEach((k) => { const c = s.chao[k]; if (s.t - c.t < R.ESQUECE) return; c.n -= R.SOME; s.chaoMudou = true; if (c.n <= 0) { Object.keys(c.liga).forEach((q) => { if (s.chao[q]) delete s.chao[q].liga[k]; }); delete s.chao[k]; } });
  }
  function fecha(s) { // o que as linhas cercam: inunda por fora; o que fica seco é casa
    const muro = new Set(), xs = [], ys = [];
    Object.values(s.chao).filter(firme).forEach((c) => Object.keys(c.liga).forEach((q) => { const d = s.chao[q]; if (!firme(d)) return;
      for (let f = 0; f <= 1; f += 0.1) { const i = Math.floor((c.x + (d.x - c.x) * f) / R.CELA), j = Math.floor((c.y + (d.y - c.y) * f) / R.CELA); muro.add(i + ',' + j); xs.push(i); ys.push(j); } }));
    s.casa = new Set(); if (muro.size < 8) return;
    const min = (l) => l.reduce((m, n) => Math.min(m, n)), max = (l) => l.reduce((m, n) => Math.max(m, n)), a = min(xs) - 1, b = max(xs) + 1, c0 = min(ys) - 1, d0 = max(ys) + 1;
    const fora = new Set([a + ',' + c0]), fila = [[a, c0]];
    while (fila.length) { const [i, j] = fila.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q]) => { const x = i + p, y = j + q, k = x + ',' + y; if (x < a || x > b || y < c0 || y > d0 || fora.has(k) || muro.has(k)) return; fora.add(k); fila.push([x, y]); }); }
    for (let i = a; i <= b; i++) for (let j = c0; j <= d0; j++) { const k = i + ',' + j; if (!fora.has(k) && (!muro.has(k) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => fora.has((i + p) + ',' + (j + q))))) s.casa.add(k); }
  }
  function trechos(s) {
    const l = []; Object.entries(s.chao).forEach(([k, a]) => { if (!firme(a)) return; Object.keys(a.liga).forEach((q) => { const b = s.chao[q]; if (q < k || !firme(b)) return;
      const L = dist(a, b) || 1, t = [(b.x - a.x) / L, (b.y - a.y) / L], r = [(a.rumo[0] + b.rumo[0]) / 2, (a.rumo[1] + b.rumo[1]) / 2];
      l.push({ a, b, L, t, r, uma: Math.min(1, Math.max(0, (Math.hypot(...r) - 0.3) / 0.4)), n: Math.min(1, (Math.min(a.n, b.n) - 1) / 3) }); }); });
    return l;
  }
  function tece(s) { // numa malha, a corrente em volta do que se repetiu: sempre no mesmo sentido, ela corre; de ida e volta, circula
    s.trechos = trechos(s); s.fluxo = null; if (!s.trechos.length) return;
    const M = R.MALHA, xs = s.trechos.flatMap(({ a, b }) => [a.x, b.x]), ys = s.trechos.flatMap(({ a, b }) => [a.y, b.y]), menor = (l) => Math.floor((l.reduce((m, n) => Math.min(m, n)) - R.RAIO) / M), maior = (l) => Math.ceil((l.reduce((m, n) => Math.max(m, n)) + R.RAIO) / M);
    const x0 = menor(xs), y0 = menor(ys), w = maior(xs) - x0 + 2, h = maior(ys) - y0 + 2, U = new Float32Array(w * h), V = new Float32Array(w * h), P = new Float32Array(w * h), D = new Float32Array(w * h).fill(1e9);
    s.trechos.forEach(({ a, b, L, t, r, uma, n }) => {
      const i0 = menor([a.x, b.x]), i1 = maior([a.x, b.x]), j0 = menor([a.y, b.y]), j1 = maior([a.y, b.y]), m = Math.hypot(r[0], r[1]) || 1, rx = r[0] / m * uma, ry = r[1] / m * uma;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * M - a.x, y = j * M - a.y, f = Math.min(L, Math.max(0, x * t[0] + y * t[1])), ox = x - t[0] * f, oy = y - t[1] * f, d = Math.sqrt(ox * ox + oy * oy); if (d > R.RAIO) continue;
        const k = (j - y0) * w + i - x0, p = Math.exp(-d / 14), volta = (1 - uma) * Math.min(1, d / R.RAIA) / (d || 1);
        U[k] += p * n * (rx - oy * volta); V[k] += p * n * (ry + ox * volta); P[k] += p; if (d < D[k]) D[k] = d;
      }
    });
    for (let k = 0; k < P.length; k++) if (P[k]) { const d = D[k], f = R.FORCA * (d < R.RAIA ? 1 : Math.exp(-(d - R.RAIA) / 32)) * (1 - d / R.RAIO) / P[k]; U[k] *= f; V[k] *= f; }
    s.fluxo = { x0, y0, w, h, U, V };
  }
  function corrente(s, x, y) {
    if (!s.fluxo) return [0, 0]; const { x0, y0, w, h, U, V } = s.fluxo, a = x / R.MALHA - x0, b = y / R.MALHA - y0, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return [0, 0];
    const f = a - i, g = b - j, k = j * w + i, le = (C) => (C[k] * (1 - f) + C[k + 1] * f) * (1 - g) + (C[k + w] * (1 - f) + C[k + w + 1] * f) * g;
    return [le(U), le(V)];
  }
  const dentro = (s, p) => s.casa.size > 0 && s.casa.has(chave(p.x, p.y));
  const abrigo = (s, p) => ([0, 1, 2, 3, 4].some((k) => s.casa.has(chave(p.x + [0, 1, -1, 0, 0][k] * R.CELA * 0.8, p.y + [0, 0, 0, 1, -1][k] * R.CELA * 0.8))) ? 2 : vizinhas(s, p).some(([, c]) => firme(c) && dist(c, p) < 40) ? 1 : 0);
  function rota(s, a, b) { // há linha contínua de uma coisa à outra?
    const ini = Object.keys(s.chao).filter((k) => firme(s.chao[k]) && dist(s.chao[k], a) < R.ALCANCE), veio = Object.fromEntries(ini.map((k) => [k, null])), fila = [...ini];
    while (fila.length) { const k = fila.shift(); if (dist(s.chao[k], b) < R.ALCANCE) { const l = []; for (let q = k; q; q = veio[q]) l.unshift({ x: s.chao[q].x, y: s.chao[q].y }); return l; }
      Object.keys(s.chao[k].liga).forEach((q) => { if (!(q in veio) && firme(s.chao[q])) { veio[q] = k; fila.push(q); } }); }
    return null;
  }
  const cruza = (s) => Object.values(s.chao).find((c) => !c.deu && c.n >= 2.5 && Object.keys(c.liga).filter((q) => firme(s.chao[q])).length >= 4);
  const novo = () => ({ chao: {}, casa: new Set(), fluxo: null, trechos: [], pisando: null, chaoMudou: false, relogio: 0, contou: 0, melodia: [], nota: -1, cantou: 0 });
  function passo(s, dt, jaCorre) { if (!s.eu.colapso && !jaCorre) pisa(s); esquece(s, dt); s.contou += dt; if (s.contou > 0.4) { s.contou = 0; if (s.chaoMudou) { fecha(s); tece(s); s.chaoMudou = false; } } }
  const api = { R, novo, passo, tece, abrigo, dentro, corrente, rota, cruza, firme };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Rit = api;
})(this);
