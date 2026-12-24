// CONTRATO DO MÓDULO: tinta (lista de traços; sem tela, testável no node)
// Tudo no jogo é um traço grosso, translúcido e curvo. Quem desenha só anota traços aqui; um pintor (tinta-gl ou tinta-2d) mostra a lista.
// - cria() → t
// - t.comeca(w, h, fundo)              novo quadro, em pixels do aparelho
// - t.camera([a, b, c, d, e, f])       do mundo para os pixels · t.recorte(xa, xb) só entre dois x do mundo · t.disco(x, y, r) só dentro do círculo
//                                      (recorte e disco sem argumentos: tudo)
// - t.inicia(); t.p(x, y)...           o caminho; a curva passa pelos meios dos pontos, como nas pinceladas
// - t.traca(larg, cor, alfa)           aberto, pontas redondas · t.fecha(larg, cor, alfa) contorno fechado
// - t.enche(cx, cy, cor, alfa)         cheio, visto do centro (cx, cy); com a0, a1: do centro à borda
// - t.tracejada(padrao, desloca, larg, cor, alfa, fechada)   · t.arco(x, y, r, a0, a1) põe pontos · t.bola(x, y, r, cor, alfa)
// - t.faixa(x0, x1, y, larg, cor, a0, a1, teto)  retângulo deitado; a0 e a1 podem passar de 0..1: o corte dá o patamar do degradê
// - t.bloco(pontos, n) → início dos pontos copiados, para quem já os tem prontos; t.traco(...) anota um pedaço
// Cores: 0xRRGGBB, ou '#rrggbb' por meio de cor(). Um traço nunca se pinta duas vezes sobre si: os pedaços dele têm a mesma ordem (z).
// Anotação: CAMPOS números por pedaço: ini, n, larg, z, a0, a1, cor, modo, cx, cy, teto, 0.
(function (raiz) {
  'use strict';
  const CAMPOS = 12, MAXP = 18, MODO = { INICIO: 1, FIM: 2, CHEIO: 4, RETO: 8 }, INVISIVEL = 0.003;
  const lidas = new Map();
  function cor(c) {
    if (typeof c === 'number') return c;
    let n = lidas.get(c);
    if (n === undefined) { n = parseInt(c.slice(1), 16); lidas.set(c, n); }
    return n;
  }
  const dobra = (de, n) => { const l = new Float32Array(Math.max(de.length * 2, n)); l.set(de); return l; };

  function cria() {
    const t = { P: new Float32Array(1 << 17), np: 0, I: new Float32Array(CAMPOS * 4096), ni: 0, z: 0, w: 1, h: 1, fundo: 0, grupos: [], quadro: 0 };
    let marca = 0, M = [1, 0, 0, 1, 0, 0], rec = null, dis = null;
    const grupo = () => {
      const u = t.grupos[t.grupos.length - 1], g = { i0: t.ni, M, rec, dis };
      if (u && u.i0 === t.ni) t.grupos[t.grupos.length - 1] = g; else t.grupos.push(g);
    };
    t.comeca = (w, h, fundo) => { t.np = t.ni = t.z = 0; t.w = w; t.h = h; t.fundo = fundo; t.grupos = []; t.quadro += 1; rec = dis = null; };
    t.camera = (m) => { M = m; grupo(); };
    t.recorte = (xa, xb) => { rec = xa === undefined ? null : [xa, xb]; grupo(); };
    t.disco = (x, y, r) => { dis = x === undefined ? null : { x: M[0] * x + M[2] * y + M[4], y: M[1] * x + M[3] * y + M[5], r: r * Math.hypot(M[0], M[1]) }; grupo(); };

    t.inicia = () => { marca = t.np; };
    t.p = (x, y) => {
      if (t.np * 2 + 2 > t.P.length) t.P = dobra(t.P, 0);
      t.P[t.np * 2] = x; t.P[t.np * 2 + 1] = y; t.np += 1;
    };
    t.traco = (ini, n, larg, tinta, a0, a1, modo, cx, cy, teto) => {
      if ((t.ni + 1) * CAMPOS > t.I.length) t.I = dobra(t.I, 0);
      const I = t.I, k = t.ni * CAMPOS;
      I[k] = ini; I[k + 1] = n; I[k + 2] = larg; I[k + 3] = t.z; I[k + 4] = a0; I[k + 5] = a1; I[k + 6] = tinta; I[k + 7] = modo;
      I[k + 8] = cx; I[k + 9] = cy; I[k + 10] = teto; I[k + 11] = 0;
      t.ni += 1;
    };
    function pedacos(ini, n, larg, tinta, a0, a1, modo, cx, cy, teto) { // um caminho longo vai em pedaços que se emendam no meio de um trecho
      t.z += 1;
      const fim = ini + n;
      let a = ini, emenda = modo & MODO.INICIO;
      while (fim - a > MAXP) { t.traco(a, MAXP, larg, tinta, a0, a1, (modo & ~3) | emenda | MODO.FIM, cx, cy, teto); a += MAXP - 2; emenda = MODO.INICIO; }
      t.traco(a, fim - a, larg, tinta, a0, a1, (modo & ~3) | emenda | (modo & MODO.FIM), cx, cy, teto);
    }
    function volta(f) { // empresta os dois primeiros pontos para a curva se fechar sem emenda
      const n = t.np - marca, P = t.P;
      if (n < 3) return;
      const [x0, y0, x1, y1] = P.subarray(marca * 2, marca * 2 + 4);
      t.p(x0, y0); t.p(x1, y1);
      f(n + 2);
      // os pontos emprestados ficam na lista (os traços já anotados os usam); o caminho volta a ter n
      const de = marca;
      marca = t.np;
      for (let i = 0; i < n; i++) t.p(t.P[(de + i) * 2], t.P[(de + i) * 2 + 1]);
    }
    t.traca = (larg, c, alfa) => { const n = t.np - marca; if (n > 1 && alfa > INVISIVEL) pedacos(marca, n, larg, cor(c), 1, 1, 0, 0, 0, alfa); };
    t.fecha = (larg, c, alfa) => { if (alfa > INVISIVEL) volta((n) => pedacos(marca, n, larg, cor(c), 1, 1, 3, 0, 0, alfa)); };
    t.enche = (cx, cy, c, alfa, a0 = 1, a1 = 1) => { if (alfa > INVISIVEL) volta((n) => pedacos(marca, n, 0, cor(c), a0, a1, 3 | MODO.CHEIO, cx, cy, alfa)); };
    t.faixa = (x0, x1, y, larg, c, a0 = 1, a1 = a0, teto = 1) => {
      if (teto <= INVISIVEL) return;
      t.inicia(); t.p(x0, y); t.p(x1, y); t.z += 1;
      t.traco(marca, 2, larg, cor(c), a0, a1, MODO.RETO, 0, 0, teto);
    };
    t.bola = (x, y, r, c, alfa) => { t.inicia(); t.p(x - 0.01, y); t.p(x + 0.01, y); t.traca(2 * r, c, alfa); };
    t.arco = (x, y, r, a0, a1) => {
      const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) / (r > 200 ? 0.1 : 0.24)));
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; t.p(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    };
    t.tracejada = (padrao, desloca, larg, c, alfa, fechada) => {
      if (alfa <= INVISIVEL) return;
      const de = marca, n = t.np - marca, total = padrao.reduce((a, b) => a + b, 0), lugar = (i) => 2 * (de + i % n);
      if (n < 2 || !(total > 0)) return;
      let i = 0, resta = ((desloca % total) + total) % total;
      while (resta >= padrao[i]) { resta -= padrao[i]; i = (i + 1) % padrao.length; }
      let falta = padrao[i] - resta, x = t.P[de * 2], y = t.P[de * 2 + 1];
      t.inicia(); if (i % 2 === 0) t.p(x, y);
      for (let k = 1; k < n + (fechada ? 1 : 0); k++) {
        const bx = t.P[lugar(k)], by = t.P[lugar(k) + 1];
        let d = Math.hypot(bx - x, by - y);
        while (d > falta) {
          x += (bx - x) * falta / d; y += (by - y) * falta / d; d -= falta;
          if (i % 2 === 0) { t.p(x, y); t.traca(larg, c, alfa); }
          i = (i + 1) % padrao.length; falta = Math.max(0.01, padrao[i]); t.inicia();
          if (i % 2 === 0) t.p(x, y);
        }
        falta -= d; x = bx; y = by;
        if (i % 2 === 0) t.p(x, y);
      }
      if (i % 2 === 0) t.traca(larg, c, alfa);
      marca = de;
    };
    t.bloco = (pontos, n) => {
      while ((t.np + n) * 2 > t.P.length) t.P = dobra(t.P, 0);
      const ini = t.np;
      t.P.set(n * 2 === pontos.length ? pontos : pontos.subarray(0, n * 2), ini * 2); t.np += n;
      return ini;
    };
    return t;
  }
  const api = { cria, cor, CAMPOS, MAXP, MODO };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Tinta = api;
})(this);
