// CONTRATO DO MÓDULO: corrente (núcleo puro)
// O campo de velocidades: um só, que pinta o fundo, leva as coisas, toca a música e em que se nada.
// É a conta mais repetida do jogo (perto de mil pontos por passo). Por isso:
// - tudo o que não depende do ponto é preparado antes, em vetores planos, e refeito só quando a fonte muda;
// - em(...) não cria nada: escreve em saida.u e saida.v (leia antes da próxima chamada).
// - corpos(s, semEu, alvo)          fotografia plana de quem gira; alvo é reaproveitado
// - em(s, corpos, x, y, meu)        a corrente no ponto; meu = quem pergunta (não é levado por si nem pelo próprio rastro)
// - P                               constantes do fluido · eixo(s)  direção do lugar da fase 3, que gira com as coisas que une
// Ordem das camadas: giro do lugar + hábito → corpos → rastros → ondulação caótica → ritornelo → ligações → leito do desejo.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { norma } = no ? require('./base.js') : raiz.Base;
  const Ritornelo = no ? require('./ritornelo.js') : raiz.Ritornelo;
  const P = {
    MEIA: 250, ALTURA: 270, SULCO: 170, MAR: [300, 840], GIRO: 0.03, FORTE: 90, FAVOR: 0.6, CONTRA: 0.5, LADO: 0.2,
    NADA: 0.2, ONDULA: 0.36, LEVA: 0.32, MINIMO: 17, DURA: 4, ORBITA: 64, CEDE: 36, ATRITO: 0.28, MORRE: 11, MAX: 60,
    LEITO: 190, MARGEM: 40, ABRE: 0.5, SECA: 1.6, SEGUE: 1.4, COMUM: 120, RAIA: 46, FAIXA: 40,
    LONGE: 420, RASTRO: 110, VOLTA_HABITO: 42, VOLTA_LACO: 150, JUNTO: 45, LUGAR: 14,
  };
  const saida = { u: 0, v: 0 };
  const eixo = (s) => ({ x: Math.cos(s.giro * P.GIRO), y: Math.sin(s.giro * P.GIRO) });
  const cabem = (n) => ({ n: 0, id: new Array(n), x: new Float64Array(n), y: new Float64Array(n), f: new Float64Array(n), c: new Float64Array(n) });

  // Cada coisa gira o que está perto; vizinhas giram ao contrário, como engrenagens.
  function corpos(s, semEu, alvo) {
    const l = alvo && alvo.x.length > s.gente.length ? alvo : cabem(s.gente.length + 24), quieta = !s.fim && s.cena === 2;
    let n = 0;
    for (let i = 0; i < s.gente.length; i++) {
      const p = s.gente[i];
      if (!p.visivel || !(s.fim || p.cena === s.cena)) continue;
      const peso = quieta ? 1 - 0.85 * s.sulco * (p.nome === 'n' ? s.tres : 1) : p.peso || 1, gira = p.sentido || (n % 2 ? -1 : 1);
      l.id[n] = p.id; l.x[n] = p.x; l.y[n] = p.y;
      l.f[n] = peso * gira * (26 + 190 * p.rap);
      l.c[n] = p.puxa ? p.puxa * peso * 130 : 0;
      n += 1;
    }
    if (!semEu) {
      const e = s.eu, peso = (e.pot || 1) * (1 + 0.25 * (e.fluxos ? e.fluxos.length : 0)) + (s.cena > 2 ? 1.8 * s.habito : 0);
      l.id[n] = 'eu'; l.x[n] = e.x; l.y[n] = e.y; l.f[n] = peso * (26 + 190 * (e.rap * 0.6)); l.c[n] = 0;
      n += 1;
    }
    l.n = n;
    return l;
  }

  // ——— Fontes preparadas. A identidade da lista diz se ela mudou: quem mexe em rastros, leitos e ligações sempre cria lista nova. ———
  const rastros = { de: null, t: NaN, n: 0, id: [], x: new Float64Array(64), y: new Float64Array(64), g: new Float64Array(64) };
  function preparaRastros(s) {
    const l = s.esteira;
    if (l.length > rastros.x.length) ['x', 'y', 'g'].forEach((k) => { rastros[k] = new Float64Array(l.length * 2); });
    rastros.de = l; rastros.t = s.t; rastros.n = l.length;
    for (let i = 0; i < l.length; i++) {
      const r = l[i];
      rastros.id[i] = r.id; rastros.x[i] = r.x; rastros.y[i] = r.y;
      rastros.g[i] = r.g * Math.max(0, 1 - (s.t - r.t) / P.DURA) * 4200;
    }
  }
  const CAMPOS = 7; // x, y, tx, ty, L, h, pontas
  const planos = () => ({ de: null, n: 0, a: [], b: [], v: new Float64Array(32 * CAMPOS) });
  const enlaces = planos(), leitos = planos();
  function preparaTrechos(p, lista) {
    if (lista.length * CAMPOS > p.v.length) p.v = new Float64Array(lista.length * CAMPOS * 2);
    p.de = lista; p.n = lista.length;
    for (let i = 0, k = 0; i < lista.length; i++, k += CAMPOS) {
      const l = lista[i];
      p.a[i] = l.a; p.b[i] = l.b;
      p.v[k] = l.x; p.v[k + 1] = l.y; p.v[k + 2] = l.tx; p.v[k + 3] = l.ty; p.v[k + 4] = l.L; p.v[k + 5] = l.h;
      p.v[k + 6] = (l.pa ? 1 : 0) + (l.pb ? 2 : 0);
    }
  }

  // ——— O hábito: um giro que abraça duas pontas, ida de um lado e volta do outro. Aberto, corre pelas três. ———
  const sulco = { giro: NaN, h: NaN, tres: NaN, lados: [], n: 0 };
  function lado(ax, ay, bx, by, h) {
    const lx = bx - ax, ly = by - ay, L = norma(lx, ly);
    return { ax, ay, L, tx: lx / L, ty: ly / L, v: P.SULCO * h, larga: 25 + 200 * h * h };
  }
  function preparaSulco(s) {
    const u = eixo(s), m = P.MEIA, h = s.sulco, sx = 2500 - u.x * m, sy = 320 - u.y * m, hx = 2500 + u.x * m, hy = 320 + u.y * m;
    sulco.giro = s.giro; sulco.h = h; sulco.tres = s.tres;
    sulco.lados = [lado(sx, sy, hx, hy, h * (1 - 0.3 * s.tres))];
    if (s.tres < 0.01) return;
    const nx = 2500 + u.y * P.ALTURA, ny = 320 - u.x * P.ALTURA, f = h * s.tres * 0.8;
    sulco.lados.push(lado(hx, hy, nx, ny, f), lado(nx, ny, sx, sy, f));
  }
  function sulca(s, x, y) { // escreve em saida
    saida.u = 0; saida.v = 0;
    if (s.sulco < 0.01) return saida;
    if (sulco.giro !== s.giro || sulco.h !== s.sulco || sulco.tres !== s.tres) preparaSulco(s);
    let u = 0, v = 0;
    for (let i = 0; i < sulco.lados.length; i++) {
      const l = sulco.lados[i], k = Math.max(0, Math.min(l.L, (x - l.ax) * l.tx + (y - l.ay) * l.ty));
      const rx = x - l.ax - l.tx * k, ry = y - l.ay - l.ty * k, d = norma(rx, ry) || 1;
      const f = l.v * (d < P.VOLTA_HABITO ? d / P.VOLTA_HABITO : Math.exp(-(d - P.VOLTA_HABITO) / l.larga));
      u += -ry / d * f; v += rx / d * f;
    }
    saida.u = u; saida.v = v;
    return saida;
  }

  // Fluxo comum: uma só corrente dá a volta nas coisas ligadas. Todas giram no mesmo sentido, e três ligadas viram uma roda só.
  function noEnlace(x, y, meu) {
    let w = 0, a = 0, b = 0;
    const v = enlaces.v;
    for (let i = 0, k = 0; i < enlaces.n; i++, k += CAMPOS) {
      if (meu && (enlaces.a[i] === meu || enlaces.b[i] === meu)) continue;
      const px = x - v[k], py = y - v[k + 1], tx = v[k + 2], ty = v[k + 3], q = Math.max(0, Math.min(v[k + 4], px * tx + py * ty));
      const rx = px - tx * q, ry = py - ty * q, d2 = rx * rx + ry * ry;
      if (d2 > P.VOLTA_LACO * P.VOLTA_LACO) continue;
      const d = Math.sqrt(d2) || 1, z = (d - P.RAIA) / P.FAIXA, f = v[k + 5] * (d < P.RAIA ? d / P.RAIA : Math.exp(-(z * z)));
      w += f; a -= ry / d * f; b += rx / d * f;
    }
    if (w < 0.01) return;
    const q = Math.min(0.92, w), n = Math.max(1, w);
    saida.u = saida.u * (1 - q) + a / n * P.COMUM; saida.v = saida.v * (1 - q) + b / n * P.COMUM;
  }
  // No meio do leito manda o desejo; para fora, a água volta aos poucos a ser só água. Junto dos corpos, cada um gira como sempre.
  function noLeito(x, y) {
    let w = 0, a = 0, b = 0;
    const v = leitos.v;
    for (let i = 0, j = 0; i < leitos.n; i++, j += CAMPOS) {
      const rx = x - v[j], ry = y - v[j + 1], tx = v[j + 2], ty = v[j + 3], L = v[j + 4], pontas = v[j + 6];
      const k = rx * tx + ry * ty, d = Math.abs(ry * tx - rx * ty) + (k < 0 ? -k : k > L ? k - L : 0);
      if (d > 3 * P.MARGEM) continue;
      const z = d / P.MARGEM;
      let f = v[j + 5] * Math.exp(-(z * z));
      if (pontas & 1) f *= Math.max(0, Math.min(1, k / P.JUNTO));
      if (pontas & 2) f *= Math.max(0, Math.min(1, (L - k) / P.JUNTO));
      w += f; a += tx * f; b += ty * f;
    }
    if (w < 0.01) return;
    const q = Math.min(1, w);
    saida.u = saida.u * (1 - q) + a / w * q * P.LEITO; saida.v = saida.v * (1 - q) + b / w * q * P.LEITO;
  }

  function em(s, l, x, y, meu) {
    const gx = x - (s.fim ? 2500 : s.cena * 1000 + 500), gy = y - 320, gd = norma(gx, gy) || 1, h = s.fim ? 0 : s.sulco;
    let u = 0, v = 0;
    if (h >= 0.01) { sulca(s, x, y); u = saida.u; v = saida.v; }
    u += -gy / gd * P.LUGAR * (1 - h); v += gx / gd * P.LUGAR * (1 - h);

    const { n, id, x: X, y: Y, f: F, c: C } = l;
    for (let i = 0; i < n; i++) {
      const dx = x - X[i], dy = y - Y[i], d2 = dx * dx + dy * dy;
      if (d2 > P.LONGE * P.LONGE || id[i] === meu) continue;
      const d = Math.sqrt(d2) || 1, f = F[i] * Math.exp(-d / 125) / d;
      u -= dy * f; v += dx * f;
      if (C[i]) { const c = C[i] * Math.exp(-d / 130) / d; u -= dx * c; v -= dy * c; }
    }

    if (rastros.de !== s.esteira || rastros.t !== s.t) preparaRastros(s);
    const RX = rastros.x, RY = rastros.y, G = rastros.g;
    for (let i = 0; i < rastros.n; i++) {
      const dx = x - RX[i], ax = Math.abs(dx);
      if (ax > P.RASTRO) continue;
      const dy = y - RY[i], ay = Math.abs(dy);
      if (ay > P.RASTRO || rastros.id[i] === meu) continue;
      const f = G[i] / (dx * dx + dy * dy + 500) * (1 - Math.max(ax, ay) / P.RASTRO);
      u -= dy * f; v += dx * f;
    }

    const local = x - s.cena * 1000, mar = !s.fim && s.cena > 2 && local > P.MAR[0] && local < P.MAR[1], A = mar ? 60 : 20 * (1 - 0.6 * h), c = s.caos;
    u += Math.sin(y * 0.019 + c[0] * 0.22 + s.t * (mar ? 1.2 : 0.2)) * A; v += Math.cos(x * 0.017 - c[1] * 0.16 + c[2] * 0.09) * A;

    if (s.fluxo || s.casa.size) { // onde se abriu corrente, o resto cede; dentro do círculo, calmaria
      const r = Ritornelo.corrente(s, x, y), abre = Ritornelo.dentro(s, x, y) ? 0.12 : 1 - 0.9 * Math.min(1, norma(r.u, r.v) / 60);
      u = u * abre + r.u; v = v * abre + r.v;
    }
    saida.u = u; saida.v = v;
    if (s.enlaces.length) { if (enlaces.de !== s.enlaces) preparaTrechos(enlaces, s.enlaces); noEnlace(x, y, meu); }
    if (s.leitos.length) { if (leitos.de !== s.leitos) preparaTrechos(leitos, s.leitos); noLeito(x, y); }
    return saida;
  }

  const api = { P, eixo, corpos, em, sulca };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Corrente = api;
})(this);
