// CONTRATO DO MÓDULO: ligacoes (núcleo puro)
// O que está ligado a quê, e o que isso faz com a água.
// - lista(s)       [[a, b, tipo]]: fonte única. A tela desenha o que há nela e a água faz dela um fluxo comum;
//                  por isso não existe laço sem corrente. Tipos: mao, laco, par, caminho, ponte, trama. Ligação nova entra ali.
// - leva(s, dt)    onde o desejo passa, a água vai junto e no mesmo sentido: abre um leito, que seca quando nada mais passa
// - enlaca(s, dt)  firma e desfaz aos poucos o fluxo comum de cada ligação
// leva e enlaca sempre criam lista nova (a corrente confia nisso para saber que mudou).
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { norma, achar } = no ? require('./base.js') : raiz.Base;
  const { P } = no ? require('./corrente.js') : raiz.Corrente;
  const onde = (s, q) => (q === 'eu' ? s.eu : typeof q === 'string' ? achar(s.gente, q) : q);
  const nome = (q) => (typeof q === 'string' ? q : `${Math.round(q.x)},${Math.round(q.y)}`);
  const chave = (a, b) => nome(a) + '>' + nome(b);

  function assenta(s, l) { // onde o trecho está agora; falso se uma das pontas sumiu
    const a = onde(s, l.a), b = onde(s, l.b);
    if (!a || !b) return false;
    const dx = b.x - a.x, dy = b.y - a.y;
    l.L = norma(dx, dy) || 1; l.x = a.x; l.y = a.y; l.tx = dx / l.L; l.ty = dy / l.L;
    return true;
  }

  function leva(s, dt) {
    if (!s.contas.length && !s.leitos.length) return;
    const por = new Map(s.leitos.map((l) => [l.chave, l]));
    const marca = (a, b, cor) => {
      const c = chave(a, b);
      let l = por.get(c);
      if (!l) { l = { chave: c, avesso: chave(b, a), a, b, h: 0, pa: typeof a === 'string', pb: typeof b === 'string' }; por.set(c, l); }
      l.cor = cor; l.visto = s.t;
    };
    s.contas.forEach((c) => { // o leito inteiro se abre de uma vez, até o fim do caminho
      if (!c.de) c.de = { x: c.x, y: c.y };
      let a = c.de;
      if (c.rota) c.rota.forEach((b) => { marca(a, b, c.cor); a = b; });
      marca(a, c.para, c.cor);
    });
    s.leitos = [...por.values()].filter((l) => {
      const volta = por.get(l.avesso), corre = s.t - l.visto < P.SEGUE && !(volta && volta.visto > l.visto); // invertido o sentido, vale o mais novo
      l.h += ((corre ? 1 : 0) - l.h) * Math.min(1, dt / (corre ? P.ABRE : volta ? 0.35 : P.SECA));
      return assenta(s, l) && (corre || l.h >= 0.02);
    });
  }

  function doLugar(s, l) { // o que cada lugar deixou ligado
    const junta = (c, tipo, ...pares) => pares.forEach(([a, b]) => l.push([c + a, c + b, tipo]));
    if (s.cena > 0 || s.ganhou) junta('0', 'par', 'ab');
    if (s.cena > 1 || (s.cena === 1 && s.ganhou)) junta('1', 'par', 'sb', 'bc', 'sc');
    if (s.via === 'aberto' && (s.fim || s.cena > 2)) junta('2', 'par', 'sh', 'hn', 'ns');
    if (s.cena === 1 && !s.ganhou) junta('1', 'caminho', 'sb');
    const p = achar(s.gente, '4p'), q = achar(s.gente, '4q');
    if (p.tipo === 'ponte') { junta('4', 'ponte', 'ps', 'pr'); if (q.tipo === 'ponte') junta('4', 'ponte', 'pq'); }
    if (q.tipo === 'ponte') { junta('4', 'ponte', 'qh'); if (p.tipo === 'fonteDupla') junta('4', 'ponte', 'qp'); }
    (s.tramas || []).forEach((t) => l.push([t.a, t.b, 'trama']));
  }
  function lista(s) {
    const l = s.eu.elos.map((id) => ['eu', id, 'mao']), vistos = new Set();
    if (s.fim) s.lacos.forEach(([a, b]) => l.push([a, b, 'laco']));
    if (!s.outros) doLugar(s, l);
    return l.filter(([a, b]) => {
      const c = a < b ? a + '-' + b : b + '-' + a;
      if (vistos.has(c)) return false;
      vistos.add(c);
      const p = onde(s, a), q = achar(s.gente, b);
      return p && q && !p.vontade && !q.vontade && q.visivel;
    });
  }
  function enlaca(s, dt) {
    const por = new Map(s.enlaces.map((l) => [l.chave, l]));
    s.enlaces.forEach((l) => { l.ha = false; });
    lista(s).forEach(([a, b]) => {
      if (!s.fim && b[0] !== String(s.cena)) return; // os outros lugares ficam quietos
      const c = a + '-' + b;
      if (!por.has(c)) por.set(c, { chave: c, a, b, h: 0 });
      por.get(c).ha = true;
    });
    s.enlaces = [...por.values()].filter((l) => {
      l.h += ((l.ha ? 1 : 0) - l.h) * Math.min(1, dt / (l.ha ? 0.8 : 1.4));
      return assenta(s, l) && (l.ha || l.h >= 0.02);
    });
  }
  const api = { lista, leva, enlaca };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Ligacoes = api;
})(this);
