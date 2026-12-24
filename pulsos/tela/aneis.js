// CONTRATO DO MÓDULO: aneis
// No mar, cada fase se conhece sem palavra nem número: um anel com tantos cortes quanto a sua ordem. Ao ficar no meio, o anel se fecha.
// - desenha(t, s) · veu(t, vista, cor, alfa)  cobre a tela na passagem do mar para a fase
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', { suave, dist } = no ? require('../nucleo/base.js') : raiz.Base, VOLTA = 6.2832, CLARO = 0xf3eadb;
  function anel(t, s, p) {
    const k = s.escolhe && s.escolhe.id === p.id ? s.escolhe.k : 0, perto = 1 - suave(dist(p, s.eu), 90, 260);
    const r = 66 - 14 * suave(k, 0, 1), fenda = 0.24 * (1 - k), arco = VOLTA / p.cortes, giro = s.t * 0.12 * p.sentido;
    for (let i = 0; i < p.cortes; i++) {
      t.inicia(); t.arco(p.x, p.y, r, giro + i * arco + fenda / 2, giro + (i + 1) * arco - fenda / 2);
      t.traca(3.6 + 3 * k, CLARO, 0.5 + 0.3 * perto + 0.2 * k);
    }
  }
  const api = {
    desenha(t, s) { s.gente.forEach((p) => { if (p.cortes) anel(t, s, p); }); },
    veu(t, vista, cor, alfa) { const { x, y, larg } = vista.cam; t.faixa(x - larg * 2, x + larg * 2, y, larg * 4, cor, 1, 1, alfa); },
  };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Aneis = api;
})(this);
