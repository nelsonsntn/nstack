// CONTRATO DO MÓDULO: vista
// De onde se vê: a câmera segue o lugar, passeia quando se contempla, e mergulha. No mergulho a vista entra no corpo do ser, e dentro dele
// está a mesma estrutura: ao fim do último lugar abre-se de dentro; depois, quem fica quieto entra de novo; no despertar, sai.
// - cria(cena, medida) → v; medida() devolve {larg, alt} da tela em pontos
// - v.mergulhos(m, dt, soa) → m, talvez outro mundo: o final e os outros nascem num mundo novo, e o que se deixa fica por fora ou por dentro
// - v.inteira()  mostra o mundo aberto todo · v.entra(p, k)  aproxima-se de p, k de 0 a 1
// - v.segue(s, dt)  move a câmera · v.mede()  lê de novo o tamanho da tela
// - v.olhar(fora) → {c, k, ro}  câmera deste quadro, avanço do mergulho 0..1, escala do interior · v.zoom(larg) · v.vira(x, y)
// Num aparelho em pé, o mundo se deita: a direita dele é o baixo da tela. Como não há nada escrito, não se nota.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de0 = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { lim } = de0('../nucleo/base.js', 'Base'), { K } = de0('../nucleo/sim.js', 'Sim'), { F } = de0('../nucleo/final.js', 'Final');
  const Outros = de0('../nucleo/outros.js', 'Outros'), Mundo = de0('./mundo.js', 'Mundo');
  const LFIM = F.X1 - F.X0, RAIO = 24, PROPORCAO = 0.64;
  const inteira = () => ({ x: 2500, y: 320, larg: LFIM });

  function cria(cena, medida) {
    const v = { cam: { x: cena * K.LARG + 500, y: 320, larg: K.LARG }, mergulho: null, ...medida() };
    let guardado = null, saiu = 0;
    v.mede = () => Object.assign(v, medida());
    v.deitado = () => v.alt > v.larg;
    v.vw = () => Math.max(v.larg, v.alt);
    v.vh = () => Math.min(v.larg, v.alt);
    v.vira = (x, y) => (v.deitado() ? [y, -x] : [x, y]);
    v.zoom = (larg) => Math.min(v.vw() / larg, v.vh() / (larg * PROPORCAO));
    v.feitio = () => v.vw() / v.vh();
    const escala = () => RAIO / (1.04 * Math.hypot(v.larg, v.alt) / 2 / v.zoom(LFIM)); // o corpo tem de cobrir a tela inteira

    function mergulha(fora, dura, dentro, soa, s) { v.mergulho = { fora, dentro, de: { ...v.cam }, t: 0, dura }; soa({ tipo: dentro ? 'emerge' : 'mergulha', id: 'eu' }, s); }
    function abreOuSai(m, dt, soa) {
      const s = m.s, ultimo = !s.fim && s.cena === K.LUGARES - 1 && s.ganhou;
      if (ultimo && s.contempla) guardado = null;
      if (ultimo && !s.contempla && s.t - s.ganhou - s.adia > K.ESPERAS[4] - 0.1 && !guardado) guardado = structuredClone(s);
      if (s.fim && guardado) { // o lugar que se deixa fica por fora; o que se abre está dentro
        const fora = { ...m, s: guardado, piscas: [], faiscas: [], correntes: [] };
        guardado = null; mergulha(fora, 9, null, soa, s);
        return Mundo.cria(s, m.fundo);
      }
      if (s.sai && !v.mergulho) { // o mundo inteiro cabia neste corpo, e ele não está só
        const novo = Mundo.cria(Outros.cria(s), m.fundo);
        v.cam = inteira(); mergulha(null, 11, m, soa, novo.s); Mundo.condensa(novo, dt);
        return novo;
      }
      const quieto = s.fim && !s.outros && !s.sai && !(s.livre > F.DESPERTA) && s.reune >= F.ESPERA + F.REUNE && s.eu.ocioso > 12 && s.t - saiu > 14;
      if (quieto && !v.mergulho) mergulha(null, 10, null, soa, s);
      return m;
    }
    function mergulhando(s, dt) {
      const g = v.mergulho, m = g.fora || g.dentro;
      g.t += dt;
      if (m) { // o mundo que se deixou segue correndo, sem regras: só a água e as formas
        m.s.t += dt; m.s.giro += dt; m.s.eu.fase += dt * 3; m.s.gente.forEach((p) => { p.fase += dt * (0.25 + 6 * p.rap); });
        m.pinceis.passo(m.s, dt, v.feitio()); Mundo.condensa(m, dt);
      }
      if (g.t >= g.dura) { v.mergulho = null; saiu = s.t; v.cam = inteira(); }
    }
    function acompanha(s, dt) {
      const c = v.cam, cheia = s.fim ? LFIM : K.LARG;
      if (s.contempla) { // a vista respira devagar e passeia em torno do ser
        const cx = s.fim ? 2500 : s.cena * K.LARG + 500, larg = cheia * (0.72 + 0.2 * Math.cos(s.t * 0.09)), sobraX = (cheia - larg) / 2, sobraY = sobraX * PROPORCAO;
        const ax = cx + lim(s.eu.x - cx + Math.sin(s.t * 0.07) * 90, -sobraX, sobraX), ay = 320 + lim(s.eu.y - 320 + Math.sin(s.t * 0.11) * 60, -sobraY, sobraY);
        c.x += (ax - c.x) * dt * 0.35; c.y += (ay - c.y) * dt * 0.35; c.larg += (larg - c.larg) * dt * 0.3;
        return;
      }
      const k = s.passagem / K.VIAGEM, ax = s.fim ? 2500 : (s.cena - k * k * (3 - 2 * k)) * K.LARG + 500;
      c.x += (ax - c.x) * dt * 2.2; c.y += (320 - c.y) * dt * 2.2; c.larg += (cheia - c.larg) * dt * 1.4;
    }
    v.mergulhos = (m, dt, soa) => { const novo = abreOuSai(m, dt, soa); if (v.mergulho) mergulhando(novo.s, dt); return novo; };
    v.entra = (p, k) => { const c = v.cam, q = k * k * (3 - 2 * k); c.x += (p.x - c.x) * q; c.y += (p.y - c.y) * q; c.larg = LFIM * (70 / LFIM) ** q; }; // do mar para dentro de um redemoinho
    v.inteira = () => { v.cam = inteira(); };
    v.segue = (s, dt) => { if (!v.mergulho) acompanha(s, dt); };
    v.olhar = (fora) => { // o zoom é regular ao olho: cada segundo multiplica igual
      const g = v.mergulho, ro = escala();
      if (!g) return { c: v.cam, k: 0, ro };
      const e = fora.s.eu, f = lim(g.t / g.dura, 0, 1), p = f * f * (3 - 2 * f), k = g.dentro ? 1 - p : p, a = g.de, fim = LFIM * ro;
      const larg = a.larg * (fim / a.larg) ** k, resta = (larg - fim) / (a.larg - fim);
      return { c: { x: e.x + (a.x - e.x) * resta, y: e.y + (a.y - e.y) * resta, larg }, k, ro };
    };
    return v;
  }
  const api = { cria };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Vista = api;
})(this);
