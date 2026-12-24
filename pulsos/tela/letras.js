// CONTRATO DO MÓDULO: letras (sem tela, testável no node)
// Um alfabeto de um risco só, como quem escreve com o dedo na água. Cada letra é uma lista de riscos, e cada risco, uma lista de pontos.
// - compoe(texto, larg, alto) → { tracos: [{ pontos: [[x, y]...], letra }], linhas, larg, alt }   centrado em (0, 0); alto: a altura de um "o"
// - tem(sinal)  há desenho para ele? Minúsculas de a a z com qualquer acento do português, vírgula, ponto, interrogação e as maiúsculas O, Q, V.
// Maiúscula sem desenho sai como minúscula. Unidade do desenho: a altura de um "o"; o y cresce para baixo e a linha de base é 0.
(function (raiz) {
  'use strict';
  const FINO = 0.16, ESPACO = 0.62, ENTRE = 0.3, PAUTA = 2.7, RAD = Math.PI / 180;
  // O pingo é um redemoinho mínimo.
  function reta(...p) { // pontos juntos, para o risco poder ondular; as quinas ficam
    const l = [p[0]];
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / FINO));
      for (let k = 1; k <= n; k++) l.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    return l;
  }
  function arco(x, y, rx, ry, de, ate) { // em graus, com o y para baixo: 0 é a direita, 90 é embaixo
    const n = Math.max(3, Math.ceil(Math.abs(ate - de) * RAD * Math.max(rx, ry) / FINO));
    return Array.from({ length: n + 1 }, (_, i) => { const a = (de + (ate - de) * i / n) * RAD; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  }
  const roda = () => arco(0.43, -0.5, 0.43, 0.5, 0, -360), pingo = (x, y) => arco(x + 0.01, y, 0.07, 0.07, 0, 360), haste = (x, a, b) => reta([x, a], [x, b]);
  const monte = (x, r) => [...arco(x + r, -0.55, r, 0.45, 180, 360), ...reta([x + 2 * r, -0.4], [x + 2 * r, 0])];
  const LETRAS = {
    a: [0.86, roda(), haste(0.86, -1, 0)], b: [0.86, haste(0, -1.6, 0), roda()], c: [0.74, arco(0.43, -0.5, 0.43, 0.5, -48, -312)], d: [0.86, roda(), haste(0.86, -1.6, 0)],
    e: [0.84, [...reta([0.02, -0.52], [0.84, -0.52]), ...arco(0.43, -0.5, 0.42, 0.5, -12, -312)]],
    f: [0.55, [...arco(0.5, -1.27, 0.28, 0.33, -50, -180), ...reta([0.22, -1.2], [0.22, 0])], reta([0, -1], [0.52, -1])],
    g: [0.86, roda(), [...haste(0.86, -1, 0.2), ...arco(0.45, 0.22, 0.41, 0.4, 0, 145)]], h: [0.8, haste(0, -1.6, 0), monte(0, 0.4)],
    i: [0.06, haste(0.03, -1, 0), pingo(0.02, -1.42)], j: [0.2, [...haste(0.2, -1, 0.25), ...arco(-0.08, 0.27, 0.28, 0.33, 0, 120)], pingo(0.19, -1.42)],
    k: [0.72, haste(0, -1.6, 0), reta([0.66, -1], [0.02, -0.42]), reta([0.24, -0.6], [0.72, 0])], l: [0.06, haste(0.03, -1.6, 0)],
    m: [1.28, haste(0, -1, 0), monte(0, 0.32), monte(0.64, 0.32)], n: [0.8, haste(0, -1, 0), monte(0, 0.4)], o: [0.86, roda()],
    p: [0.86, haste(0, -1, 0.6), roda()], q: [0.86, roda(), haste(0.86, -1, 0.6)], r: [0.52, haste(0, -1, 0), arco(0.36, -0.52, 0.36, 0.48, 180, 300)],
    s: [0.68, [...arco(0.34, -0.745, 0.3, 0.255, -35, -270), ...arco(0.34, -0.245, 0.33, 0.245, -90, 145)]],
    t: [0.56, [...haste(0.22, -1.42, -0.3), ...arco(0.5, -0.3, 0.28, 0.3, 180, 70)], reta([0, -1], [0.54, -1])], u: [0.8, [...haste(0, -1, -0.45), ...arco(0.4, -0.45, 0.4, 0.45, 180, 0)], haste(0.8, -1, 0)],
    v: [0.8, reta([0, -1], [0.4, 0], [0.8, -1])], w: [1.24, reta([0, -1], [0.31, 0], [0.62, -1], [0.93, 0], [1.24, -1])], x: [0.74, reta([0, -1], [0.74, 0]), reta([0.74, -1], [0, 0])],
    y: [0.8, reta([0, -1], [0.4, 0]), reta([0.8, -1], [0.16, 0.6])], z: [0.72, reta([0.02, -1], [0.7, -1], [0, 0], [0.72, 0])],
    O: [1.3, arco(0.65, -0.78, 0.65, 0.78, -90, -450)], Q: [1.3, arco(0.65, -0.78, 0.65, 0.78, -90, -450), reta([0.78, -0.36], [1.3, 0.14])], V: [1.16, reta([0, -1.56], [0.58, 0], [1.16, -1.56])],
    ',': [0.12, reta([0.12, -0.06], [0, 0.28])], '.': [0.06, pingo(0.02, -0.03)],
    '?': [0.72, [...arco(0.36, -1.2, 0.34, 0.37, 190, 425), ...reta([0.38, -0.7], [0.36, -0.36])], pingo(0.35, -0.03)],
  };
  const ACENTOS = { // em torno do meio da letra
    '\u0301': reta([-0.1, -1.3], [0.14, -1.6]), '\u0300': reta([0.1, -1.3], [-0.14, -1.6]), '\u0302': reta([-0.24, -1.28], [0, -1.56], [0.24, -1.28]),
    '\u0303': Array.from({ length: 9 }, (_, i) => [-0.3 + 0.075 * i, -1.38 - 0.09 * Math.sin(i / 8 * 6.283)]), '\u0327': [...reta([0.02, 0], [0.02, 0.12]), ...arco(-0.02, 0.24, 0.13, 0.12, -70, 120)],
  };
  function sinal(c) { // { larg, riscos }, ou nada
    const [b, ...m] = c.normalize('NFD'), g = LETRAS[b] || LETRAS[b.toLowerCase()];
    if (!g || !m.every((x) => ACENTOS[x])) return null;
    const [larg, ...riscos] = g, proprios = (b === 'i' || b === 'j') && m.length ? riscos.slice(0, 1) : riscos; // com acento, sem pingo
    return { larg, riscos: [...proprios, ...m.map((x) => ACENTOS[x].map(([px, py]) => [px + larg / 2, py]))] };
  }
  const medeu = (t) => [...t].reduce((n, c) => n + (c === ' ' ? ESPACO : sinal(c).larg) + ENTRE, -ENTRE);
  function quebra(texto, cabe) { // linhas de tamanho parecido: a menor largura que não pede mais linhas
    const parte = (max) => texto.split(' ').reduce((l, p) => { const u = l[l.length - 1], junto = u ? u + ' ' + p : p; return u !== undefined && medeu(junto) > max ? [...l, p] : [...l.slice(0, -1), junto]; }, []);
    const n = parte(cabe).length;
    let max = cabe;
    while (max > 4 && parte(max - 0.5).length === n && parte(max - 0.5).every((l) => medeu(l) <= max - 0.5)) max -= 0.5;
    return parte(max);
  }
  function compoe(texto, larg, alto) {
    const linhas = quebra(texto, larg / alto), y0 = 0.5 - (linhas.length - 1) * PAUTA / 2, tracos = [];
    let letra = 0;
    linhas.forEach((l, i) => {
      let x = -medeu(l) / 2;
      [...l].forEach((c) => {
        const s = c === ' ' ? null : sinal(c);
        if (s) s.riscos.forEach((r) => tracos.push({ letra, pontos: r.map(([px, py]) => [(x + px) * alto, (y0 + i * PAUTA + py) * alto]) }));
        x += (s ? s.larg : ESPACO) + ENTRE; letra += 1;
      });
    });
    return { tracos, linhas, letras: letra, larg: Math.max(...linhas.map(medeu)) * alto, alt: ((linhas.length - 1) * PAUTA + 2.2) * alto };
  }
  const api = { compoe, tem: (c) => !!sinal(c) };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Letras = api;
})(this);
