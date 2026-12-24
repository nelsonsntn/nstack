// CONTRATO DO MÓDULO: ritornelo (núcleo puro)
// Passar de novo por onde já se passou abre uma corrente. Ela ampara; fechada em círculo, abriga; entre duas coisas,
// leva a cor de uma à outra; onde duas se cruzam, abre. Esquecida, volta a ser só água.
// - novo()             parte do estado que é do ritornelo
// - passo(s, dt, jaCorre)  pisa, esquece e, se o chão mudou, refaz casa e corrente (no máximo a cada REFAZ s)
// - corrente(s, x, y)  escreve em saida.u e saida.v (sem criar nada: é chamada milhares de vezes por segundo)
// - dentro(s, x, y)    está cercado? · abrigo(s, p)  2 cercado, 1 sobre a linha, 0 fora
// - rota(s, a, b)      pontos da linha contínua entre duas coisas, ou null · cruza(s)  um cruzamento ainda não usado
// O chão é um Map de casas com chave numérica. s.fluxo é uma malha pronta: ler um ponto custa o mesmo com 1 ou 100 trechos.
(function (raiz) {
  'use strict';
  const { norma, dist } = typeof module !== 'undefined' ? require('./base.js') : raiz.Base;
  const R = {
    CELA: 34, VOLTA: 2.5, FIRME: 1.5, MAX: 9, ESQUECE: 30, SOME: 0.05, ALCANCE: 140, CADA: 1.1,
    MALHA: 20, RAIO: 130, RAIA: 30, FORCA: 150, REFAZ: 0.4,
  };
  const LADO = 4096, MEIO = 2048; // o mundo cabe com folga nesta grade de chaves
  const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const AO_REDOR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const junta = (i, j) => (i + MEIO) * LADO + j + MEIO;
  const chave = (x, y) => junta(Math.floor(x / R.CELA), Math.floor(y / R.CELA));
  const firme = (c) => !!c && c.n >= R.FIRME;

  function vizinhas(s, p) {
    const i = Math.floor(p.x / R.CELA), j = Math.floor(p.y / R.CELA), lista = [];
    for (let a = -1; a < 2; a++) {
      for (let b = -1; b < 2; b++) {
        const c = s.chao.get(junta(i + a, j + b));
        if (c) lista.push({ c, d: dist(c, p) });
      }
    }
    return lista.sort((m, n) => m.d - n.d);
  }

  function pisa(s) {
    const eu = s.eu, atual = s.chao.get(s.pisando);
    if (atual && dist(atual, eu) < R.CELA * 0.62) { atual.t = s.t; return; }
    // perto basta: ninguém pisa duas vezes no mesmo ponto
    const antiga = vizinhas(s, eu).find(({ c, d }) => c.k !== s.pisando && s.t - c.t > 0.8 && d < R.CELA * 1.15);
    const k = antiga ? antiga.c.k : chave(eu.x, eu.y);
    if (k === s.pisando && atual) { atual.t = s.t; return; }
    let c = s.chao.get(k);
    if (!c) {
      const nome = Math.floor(eu.x / R.CELA) + ',' + Math.floor(eu.y / R.CELA);
      c = { k, nome, n: 0, x: eu.x, y: eu.y, rumo: [0, 0], t: -99, contada: -99, liga: new Set(), deu: false };
      s.chao.set(k, c);
    }
    const antes = c.n;
    if (s.t - c.contada > R.VOLTA) { // conta desde a última contada: idas e vindas curtas também valem
      c.n = Math.min(R.MAX, c.n + 1 + (s.contra > 0.95 ? 0.6 : 0));
      c.contada = s.t;
    }
    c.t = s.t;
    if (atual && dist(atual, c) < R.CELA * 2.2) emenda(atual, c);
    s.pisando = k; s.chaoMudou = true;
    if (antes >= 1) canta(s, c);
  }
  function emenda(de, para) {
    de.liga.add(para.k); para.liga.add(de.k);
    const d = dist(de, para) || 1, vx = (para.x - de.x) / d, vy = (para.y - de.y) / d;
    para.rumo = [para.rumo[0] * 0.55 + vx * 0.45, para.rumo[1] * 0.55 + vy * 0.45];
  }
  function canta(s, c) { // cada lugar repassado tem a sua nota
    const nota = Math.abs(Math.floor(c.x / 90) * 2 + Math.floor(c.y / 90) * 3) % 8;
    if (nota === s.nota && s.t - s.cantou <= 0.8) return;
    s.nota = nota; s.cantou = s.t;
    s.melodia = [...s.melodia, nota].slice(-8);
    s.eventos.push({ tipo: 'canto', id: 'eu', nota });
  }

  function esquece(s, dt) {
    s.relogio += dt;
    if (s.relogio < 1) return;
    s.relogio = 0;
    s.chao.forEach((c, k) => {
      if (s.t - c.t < R.ESQUECE) return;
      c.n -= R.SOME; s.chaoMudou = true;
      if (c.n > 0) return;
      c.liga.forEach((q) => { const d = s.chao.get(q); if (d) d.liga.delete(k); });
      s.chao.delete(k);
    });
  }

  // O que as linhas cercam: inunda-se por fora; o que fica seco é casa.
  function fecha(s) {
    s.casa = new Set();
    const muro = new Set();
    let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
    s.chao.forEach((c) => {
      if (!firme(c)) return;
      c.liga.forEach((q) => {
        const d = s.chao.get(q);
        if (!firme(d)) return;
        for (let f = 0; f <= 1; f += 0.1) {
          const i = Math.floor((c.x + (d.x - c.x) * f) / R.CELA), j = Math.floor((c.y + (d.y - c.y) * f) / R.CELA);
          muro.add(junta(i, j));
          i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
        }
      });
    });
    if (muro.size < 8) return;
    i0 -= 1; i1 += 1; j0 -= 1; j1 += 1;
    const fora = new Set([junta(i0, j0)]), fila = [[i0, j0]];
    while (fila.length) {
      const [i, j] = fila.pop();
      LADOS.forEach(([p, q]) => {
        const x = i + p, y = j + q, k = junta(x, y);
        if (x < i0 || x > i1 || y < j0 || y > j1 || fora.has(k) || muro.has(k)) return;
        fora.add(k); fila.push([x, y]);
      });
    }
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = junta(i, j);
        if (fora.has(k)) continue;
        if (muro.has(k) && LADOS.some(([p, q]) => fora.has(junta(i + p, j + q)))) continue;
        s.casa.add(k);
      }
    }
  }

  function trechos(s) {
    const lista = [];
    s.chao.forEach((a) => {
      if (!firme(a)) return;
      a.liga.forEach((q) => {
        const b = s.chao.get(q);
        if (!firme(b) || b.nome < a.nome) return; // cada par uma vez só
        const L = dist(a, b) || 1, r = [(a.rumo[0] + b.rumo[0]) / 2, (a.rumo[1] + b.rumo[1]) / 2];
        lista.push({
          a, b, L, r, t: [(b.x - a.x) / L, (b.y - a.y) / L],
          uma: Math.min(1, Math.max(0, (norma(r[0], r[1]) - 0.3) / 0.4)), // 1: sempre no mesmo sentido; 0: ida e volta
          n: Math.min(1, (Math.min(a.n, b.n) - 1) / 3),
        });
      });
    });
    return lista;
  }
  const abaixo = (v) => Math.floor((v - R.RAIO) / R.MALHA), acima = (v) => Math.ceil((v + R.RAIO) / R.MALHA);
  // Numa malha, a corrente em volta do que se repetiu: sempre no mesmo sentido, ela corre; de ida e volta, circula.
  function tece(s) {
    s.trechos = trechos(s); s.fluxo = null;
    if (!s.trechos.length) return;
    let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
    s.trechos.forEach(({ a, b }) => {
      ax = Math.min(ax, a.x, b.x); bx = Math.max(bx, a.x, b.x); ay = Math.min(ay, a.y, b.y); by = Math.max(by, a.y, b.y);
    });
    const x0 = abaixo(ax), y0 = abaixo(ay), w = acima(bx) - x0 + 2, h = acima(by) - y0 + 2;
    const U = new Float32Array(w * h), V = new Float32Array(w * h), P = new Float32Array(w * h), D = new Float32Array(w * h).fill(1e9);
    s.trechos.forEach((t) => espalha(t, x0, y0, w, U, V, P, D));
    for (let k = 0; k < P.length; k++) {
      if (!P[k]) continue;
      const d = D[k], f = R.FORCA * (d < R.RAIA ? 1 : Math.exp(-(d - R.RAIA) / 32)) * (1 - d / R.RAIO) / P[k];
      U[k] *= f; V[k] *= f;
    }
    s.fluxo = { x0, y0, w, h, U, V };
  }
  function espalha({ a, b, L, t, r, uma, n }, x0, y0, w, U, V, P, D) {
    const i0 = abaixo(Math.min(a.x, b.x)), i1 = acima(Math.max(a.x, b.x)), j0 = abaixo(Math.min(a.y, b.y)), j1 = acima(Math.max(a.y, b.y));
    const m = norma(r[0], r[1]) || 1, rx = r[0] / m * uma, ry = r[1] / m * uma;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = i * R.MALHA - a.x, y = j * R.MALHA - a.y, f = Math.min(L, Math.max(0, x * t[0] + y * t[1]));
        const ox = x - t[0] * f, oy = y - t[1] * f, d = Math.sqrt(ox * ox + oy * oy);
        if (d > R.RAIO) continue;
        const k = (j - y0) * w + i - x0, p = Math.exp(-d / 14), volta = (1 - uma) * Math.min(1, d / R.RAIA) / (d || 1);
        U[k] += p * n * (rx - oy * volta); V[k] += p * n * (ry + ox * volta); P[k] += p;
        if (d < D[k]) D[k] = d;
      }
    }
  }

  const saida = { u: 0, v: 0 };
  function corrente(s, x, y) {
    saida.u = 0; saida.v = 0;
    const m = s.fluxo;
    if (!m) return saida;
    const a = x / R.MALHA - m.x0, b = y / R.MALHA - m.y0, i = Math.floor(a), j = Math.floor(b), w = m.w;
    if (i < 0 || j < 0 || i >= w - 1 || j >= m.h - 1) return saida;
    const f = a - i, g = b - j, k = j * w + i, U = m.U, V = m.V;
    saida.u = (U[k] * (1 - f) + U[k + 1] * f) * (1 - g) + (U[k + w] * (1 - f) + U[k + w + 1] * f) * g;
    saida.v = (V[k] * (1 - f) + V[k + 1] * f) * (1 - g) + (V[k + w] * (1 - f) + V[k + w + 1] * f) * g;
    return saida;
  }
  const dentro = (s, x, y) => s.casa.size > 0 && s.casa.has(chave(x, y));
  function abrigo(s, p) {
    const f = R.CELA * 0.8;
    if (s.casa.size && AO_REDOR.some(([a, b]) => dentro(s, p.x + a * f, p.y + b * f))) return 2;
    return vizinhas(s, p).some(({ c, d }) => firme(c) && d < 40) ? 1 : 0;
  }
  function rota(s, a, b) {
    const veio = new Map(), fila = [];
    s.chao.forEach((c, k) => { if (firme(c) && dist(c, a) < R.ALCANCE) { veio.set(k, null); fila.push(k); } });
    for (let n = 0; n < fila.length; n++) {
      const k = fila[n], c = s.chao.get(k);
      if (dist(c, b) < R.ALCANCE) {
        const pontos = [];
        for (let q = k; q !== null; q = veio.get(q)) { const d = s.chao.get(q); pontos.unshift({ x: d.x, y: d.y }); }
        return pontos;
      }
      c.liga.forEach((q) => { if (!veio.has(q) && firme(s.chao.get(q))) { veio.set(q, k); fila.push(q); } });
    }
    return null;
  }
  function cruza(s) {
    for (const c of s.chao.values()) {
      if (c.deu || c.n < 2.5) continue;
      let pontas = 0;
      c.liga.forEach((q) => { if (firme(s.chao.get(q))) pontas += 1; });
      if (pontas >= 4) return c;
    }
    return undefined;
  }
  const novo = () => ({
    chao: new Map(), casa: new Set(), fluxo: null, trechos: [], pisando: null, chaoMudou: false,
    relogio: 0, contou: 0, melodia: [], nota: -1, cantou: 0,
  });
  function passo(s, dt, jaCorre) {
    if (!s.eu.colapso && !jaCorre) pisa(s);
    esquece(s, dt);
    s.contou += dt;
    if (s.contou <= R.REFAZ) return;
    s.contou = 0;
    if (s.chaoMudou) { fecha(s); tece(s); s.chaoMudou = false; }
  }
  const api = { R, novo, passo, tece, abrigo, dentro, corrente, rota, cruza, firme };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Ritornelo = api;
})(this);
