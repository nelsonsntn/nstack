// CONTRATO DO MÓDULO: base (núcleo puro)
// Contas pequenas que todos usam. Não conhece o jogo, a tela nem o som.
// - lim(n, a, b)      prende n entre a e b
// - norma(x, y)       comprimento do vetor (Math.sqrt: Math.hypot dá o mesmo até o último bit ou dois e custa bem mais)
// - dist(a, b)        distância entre dois pontos {x, y}
// - media(lista)      média de números (lista não vazia)
// - suave(n, a, b)    0 antes de a, 1 depois de b, sem quina no meio
// - achar(gente, id)  a coisa com esse id, ou undefined; o índice é refeito só quando a lista muda
(function (raiz) {
  'use strict';
  const lim = (n, a, b) => Math.max(a, Math.min(b, n));
  const norma = (x, y) => Math.sqrt(x * x + y * y);
  const dist = (a, b) => norma(a.x - b.x, a.y - b.y);
  const media = (lista) => lista.reduce((soma, v) => soma + v, 0) / lista.length;
  const suave = (n, a, b) => { const k = lim((n - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  const indices = new WeakMap();
  function achar(gente, id) {
    let indice = indices.get(gente);
    if (!indice || indice.size !== gente.length) {
      indice = new Map(gente.map((p) => [p.id, p]));
      indices.set(gente, indice);
    }
    return indice.get(id);
  }

  const api = { lim, norma, dist, media, suave, achar };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Base = api;
})(this);
