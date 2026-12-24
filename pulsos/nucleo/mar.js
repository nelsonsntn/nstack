// CONTRATO DO MÓDULO: mar (núcleo puro)
// A água livre, antes de qualquer episódio: nada se pede, nada se ganha nem se perde. Sete redemoinhos, um por fase; ficar no meio de um é escolhê-la.
// - FASES          [{ abre, tintas }]; abre: o número da fase no endereço (#1 a #10). A ordem é a das voltas do anel: um corte, dois cortes...
// - cria()         estado novo (o mesmo dos outros, só com a natureza)
// - passo(s, dt, e)  um passo; s.escolhe = { id, abre, k } com k de 0 a 1; em 1, está escolhida
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { dist, achar } = de('./base.js', 'Base'), Outros = de('./outros.js', 'Outros'), Sim = de('./sim.js', 'Sim');
  const PERTO = 62, DEMORA = 1.7, VOLTA = Math.PI * 2, CENTRO = [2500, 320], RAIOS = [590, 345];
  const FASES = [
    { abre: 1, tintas: [0x5fb8e8, 0xc7a27a, 0x46708a, 0x9ed2ee] }, { abre: 2, tintas: [0x8a74b4, 0xb98a6a, 0x5a4a78, 0xc3b0e0] },
    { abre: 3, tintas: [0xe9c98a, 0xc7834a, 0x9a7440, 0xf3e0b4] }, { abre: 4, tintas: [0x6e7fa0, 0x2a5566, 0x4a4380, 0xaebbd6] },
    { abre: 5, tintas: [0xf0a13c, 0x5fb8e8, 0xa5682f, 0xf6cd92] }, { abre: 7, tintas: [0xe6ddcb, 0x8f8a6a, 0xa5682f, 0xffffff] },
    { abre: 10, tintas: [0xc9a0a6, 0x9cc3a5, 0x8fb4dc, 0xe0b56a] },
  ];

  function cria() {
    const s = Outros.cria({ via: 'aberto' }), molde = s.gente.find((p) => p.tipo === 'natureza');
    const gente = FASES.map(({ abre, tintas }, i) => {
      const a = -Math.PI / 2 + i * VOLTA / FASES.length, x = CENTRO[0] + Math.cos(a) * RAIOS[0], y = CENTRO[1] + Math.sin(a) * RAIOS[1];
      return { ...molde, id: 'f' + abre, nome: 'f' + abre, abre, cortes: i + 1, tintas, x, y, casa: { x, y }, lar: { x, y }, recebeu: { A: 0, B: 0 }, fase: i, rap: 0.3 + 0.07 * i, sentido: i % 2 ? -1 : 1, raio: 40, ritmo: 8 + i, lados: 0, puxa: 0 };
    });
    return { ...s, mar: true, gente, chegaram: 99, escolhe: null, eu: { ...s.eu, andou: false } };
  }
  function passo(s, dt, e) {
    const olha = s.contempla;
    s.contempla = true; // aqui os encontros não tiram nem dão
    Sim.passo(s, dt, e);
    s.contempla = olha;
    if (e && (e.dx || e.dy)) s.eu.andou = true;
    const antes = s.escolhe, perto = olha || !s.eu.andou ? null : s.gente.find((p) => dist(p, s.eu) < PERTO);
    if (perto) s.escolhe = { id: perto.id, abre: perto.abre, k: Math.min(1, (antes && antes.id === perto.id ? antes.k : 0) + dt / DEMORA) };
    else if (antes) { const k = antes.k - dt / 0.8; s.escolhe = k > 0 && achar(s.gente, antes.id) ? { ...antes, k } : null; }
    return s;
  }
  const api = { FASES, cria, passo };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Mar = api;
})(this);
