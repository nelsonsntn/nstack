// CONTRATO DO MÓDULO: mar (núcleo puro)
// O Turbilhão: a água livre que reúne os jogos da série. Nada se pede, nada se ganha nem se perde. Cada redemoinho é um jogo;
// ficar no meio de um é entrar nele. Por enquanto há um só, o Pulsos.
// - JOGOS          [{ id, abre, x, y, tintas }]; abre: o que vai no endereço depois do #
// - cria()         estado novo (o mesmo dos outros, só com os redemoinhos)
// - passo(s, dt, e)  um passo; s.escolhe = { id, abre, k } com k de 0 a 1; em 1, está escolhido
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { dist, achar } = de('./base.js', 'Base'), Outros = de('./outros.js', 'Outros'), Sim = de('./sim.js', 'Sim');
  const PERTO = 70, DEMORA = 1.7;
  // Um jogo novo entra aqui: onde fica no mar, o que abre e as suas cores.
  const JOGOS = [{ id: 'pulsos', abre: 1, x: 2790, y: 235, tintas: [0x5fb8e8, 0xf0a13c, 0x46708a, 0xe9c98a] }];

  function cria() {
    const s = Outros.cria({ via: 'aberto' }), molde = s.gente.find((p) => p.tipo === 'natureza');
    const gente = JOGOS.map(({ id, abre, x, y, tintas }, i) => ({
      ...molde, id, nome: id, abre, cortes: i + 1, tintas, x, y, casa: { x, y }, lar: { x, y }, recebeu: { A: 0, B: 0 }, fase: i, rap: 0.42, sentido: i % 2 ? -1 : 1, raio: 58, ritmo: 9 + i, lados: 0, puxa: 0,
    }));
    return { ...s, mar: true, gente, chegaram: 99, escolhe: null, eu: { ...s.eu, x: 2330, y: 380, andou: false } };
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
  const api = { JOGOS, cria, passo };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Mar = api;
})(this);
