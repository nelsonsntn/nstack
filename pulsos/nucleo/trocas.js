// CONTRATO DO MÓDULO: trocas (núcleo puro)
// Quem segura a mão de quem, e o que passa por ela, nas fases 1 a 5. Cada "conta" é um fio de corrente em viagem.
// - maos(s)          encostar dá a mão (duas no máximo, fica a mais nova); afastar demais rompe
// - correm(s, dt)    quem tem dá, quem precisa recebe; passa pelo ser na ordem em que veio
// - comunga(s, dt)   qualquer coisa corre com qualquer outra: sem nada a dar, a corrente só passa (não alimenta nem tira);
//                    seguradas juntas por FIRMA s, viram trama e seguem sem o ser
// - natureza(s, dt)  o que corre ou se desmancha sozinho · voam(s, dt)  leva cada fio e entrega
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { norma, dist, achar } = no ? require('./base.js') : raiz.Base;
  const Fluido = no ? require('./fluido.js') : raiz.Fluido, Ritornelo = no ? require('./ritornelo.js') : raiz.Ritornelo;
  const { K, avisa, quem, ligado, daCorrente, corda, alcance } = no ? require('./lugares.js') : raiz.Lugares;
  const quantas = (l, cor) => l.reduce((n, c) => n + (c === cor), 0);

  function maos(s) {
    const eu = s.eu, longe = alcance(s);
    s.gente.forEach((p) => {
      if (!p.visivel || p.cena !== s.cena) return;
      const d = dist(p, eu), chegou = d < longe && !p.perto;
      p.perto = d < longe;
      if (chegou && s.cena === 4 && p.tipo === 'fonte') eu.fila = eu.fila.filter((c) => c !== p.cor); // devolve e pega de novo: vale a ordem das últimas visitas
      if (ligado(s, p)) {
        if (d <= corda(s)) return;
        eu.elos = eu.elos.filter((id) => id !== p.id); avisa(s, 'rompe', p.id); Fluido.perde(s, p, 2, p.cor);
      } else if (d < longe) { eu.elos = [...eu.elos, p.id].slice(-2); avisa(s, 'liga', p.id); }
    });
  }

  const nome = (s, p) => (p === s.eu ? 'eu' : p.id);
  function conta(s, de, para, cor) {
    if (de === s.eu || para === s.eu) s.fluiu = s.t;
    s.contas.push({ x: de.x, y: de.y, de: nome(s, de), para: nome(s, para), cor });
  }
  function cabeEm(s, cor) {
    let total = s.eu.fila.length, dela = quantas(s.eu.fila, cor);
    s.contas.forEach((c) => { if (c.para === 'eu' && !c.livre) { total += 1; dela += c.cor === cor; } });
    return s.cena === 4 ? dela < K.POR_COR : total < K.MAO;
  }
  function aceita(s, p, cor) {
    if (daCorrente(p) || p.tipo === 'ponte') return false;
    if (p.cena !== 4) return p.vida < 0.97 || (p.nome === 'h' && p.cena === 2);
    const vindo = s.contas.filter((c) => c.para === p.id && c.cor === cor && !c.livre).length;
    return p.recebeu[cor] + vindo < (p.tipo === 'nucleo' ? 2 : K.CABE);
  }
  function daCor(s, p) { // a fonte dupla alterna
    if (p.tipo === 'fonte') return p.cor;
    const cor = p.vez % 2 ? 'B' : 'A';
    return cabeEm(s, cor) ? cor : cor === 'A' ? 'B' : 'A';
  }
  const segurados = (s) => s.eu.elos.map((id) => achar(s.gente, id));

  function correm(s, dt) {
    const eu = s.eu;
    eu.tique += dt;
    if (eu.tique < K.TIQUE) return;
    eu.tique = 0;
    const l = segurados(s);
    l.forEach((p, i) => {
      const outro = l[1 - i], cor = daCorrente(p) ? daCor(s, p) : 'A';
      const reparte = s.cena === 1 && p.tipo === 'corpo' && outro && outro.tipo === 'corpo' && p.vida > outro.vida + 0.1;
      if (!(daCorrente(p) || reparte) || !cabeEm(s, cor)) return;
      if (reparte) p.vida -= K.CONTA;
      p.vez += 1; conta(s, p, eu, cor);
    });
    for (const p of l.filter((q) => !daCorrente(q)).sort((a, b) => a.vida - b.vida)) {
      const i = eu.fila.findIndex((cor) => aceita(s, p, cor));
      if (i < 0) continue;
      const cor = eu.fila[i];
      eu.fila = eu.fila.filter((_, k) => k !== i); conta(s, eu, p, cor);
      return;
    }
  }

  const sentido = (a, b) => ((daCorrente(a) !== daCorrente(b) ? daCorrente(a) : a.vida >= b.vida - 0.1) ? [a, b] : [b, a]);
  const contrario = (s, a, b) => s.leitos.some((l) => l.a === b && l.b === a && l.h > 0.2);
  const HABITO = '2h-2s'; // este par só fica ligado pela repetição
  function firmam(s, dt, l) {
    const [a, b] = sentido(...l), par = [...s.eu.elos].sort().join('-');
    if (!s.junta || s.junta.par !== par) s.junta = { par, t: 0 };
    s.junta.t += dt;
    if (s.t - s.fluiu > K.QUIETO) { s.fluiu = s.t; s.contas.push({ x: a.x, y: a.y, de: a.id, para: 'eu', cor: a.cor, livre: b.id }); }
    if (s.junta.t <= K.FIRMA || par === HABITO || s.tramas.some((t) => t.par === par)) return;
    s.tramas = [...s.tramas, { par, a: a.id, b: b.id, cena: s.cena, tique: 0 }].slice(-K.TRAMAS);
    avisa(s, 'trama', b.id);
  }
  function comunga(s, dt) {
    const l = segurados(s);
    if (l.length < 2) s.junta = null; else firmam(s, dt, l);
    s.tramas.forEach((t) => {
      if (t.cena !== s.cena) return;
      t.tique += dt;
      if (t.tique < K.TRAMA_CADA) return;
      t.tique = 0;
      if (contrario(s, t.a, t.b) || (s.eu.elos.includes(t.a) && s.eu.elos.includes(t.b))) return;
      const a = achar(s.gente, t.a);
      s.contas.push({ x: a.x, y: a.y, de: t.a, para: t.b, cor: a.cor, livre: 'fim' });
    });
  }

  function linhasLevam(s, dt) { // uma linha repetida entre duas coisas leva a corrente sem o ser
    s.leva = (s.leva || 0) + dt;
    if (s.leva < Ritornelo.R.CADA) return;
    s.leva = 0;
    const daqui = s.gente.filter((p) => p.cena === s.cena);
    daqui.filter(daCorrente).forEach((f) => {
      const cor = f.tipo === 'fonte' ? f.cor : f.vez++ % 2 ? 'B' : 'A';
      for (const p of daqui) {
        if (!aceita(s, p, cor)) continue;
        const rota = Ritornelo.rota(s, f, p);
        if (!rota) continue;
        s.contas.push({ x: f.x, y: f.y, de: f.id, para: p.id, cor, rota });
        return;
      }
    });
  }
  function cadencia(p, dt, cada, f) { p.tique += dt; if (p.tique >= cada) { p.tique = 0; f(); } }

  function desmancha(s, p, dt) { // sem corrente, a consistência se perde, e o que se perde fica rondando
    if (daCorrente(p) || !p.visivel || p.cena !== s.cena || s.ganhou || s.fim) return;
    let perda = 0;
    if (s.cena === 1) perda = 0.09;
    else if (s.cena === 2 && p.nome === 'h') perda = s.solto ? 0.01 : s.preso ? 0.012 : 0.03;
    else if (p.tipo === 'nucleo' && s.cena !== 4 && !ligado(s, p)) perda = 0.03;
    const antes = p.vida;
    p.vida = Math.max(0.05, p.vida - perda * dt);
    p.falta = (p.falta || 0) + antes - p.vida;
    if (p.falta > 0.14) { p.falta = 0; Fluido.perde(s, p, 1, 'A'); }
  }
  function aPonte(s, p) { // puxa e passa adiante sozinha
    const cor = p.vez++ % 2 ? 'B' : 'A', primeira = p.nome === 'p', h = quem(s, 'h'), q = quem(s, 'q');
    const de = primeira ? quem(s, cor === 'A' ? 's' : 'r') : quem(s, 'p');
    if (!primeira && !['ponte', 'fonteDupla'].includes(de.tipo)) return;
    const alvo = primeira && q.tipo === 'ponte' ? q : dist(p, h) < K.PONTE_ALCANCE ? h : null;
    if (primeira || de.tipo === 'fonteDupla') conta(s, de, p, cor);
    if (alvo && (alvo === q || aceita(s, h, cor))) conta(s, p, alvo, cor);
  }
  function natureza(s, dt) {
    if (s.cena === 1 && !s.ganhou) {
      const f = quem(s, 's'), b = quem(s, 'b');
      if (!ligado(s, f) && b.vida < 0.85) cadencia(f, dt, 0.34, () => conta(s, f, b, 'A'));
    }
    s.gente.forEach((p) => desmancha(s, p, dt));
    if (s.solto && s.cena === 2) { // o hábito aberto corre pelos três
      s.volta = (s.volta || 0) + dt;
      if (s.volta > 0.55) {
        s.volta = 0;
        const f = quem(s, 's'), h = quem(s, 'h'), n = quem(s, 'n');
        conta(s, f, h, 'A'); conta(s, h, n, 'A'); conta(s, n, f, 'A');
      }
    }
    if (s.cena > 2) linhasLevam(s, dt);
    if (s.cena !== 4) return;
    s.gente.forEach((p) => {
      if (p.cena !== 4) return;
      if (p.tipo === 'nucleo' && p.primeira) { // sem a segunda corrente, volta ao caos
        p.parada = ligado(s, p) ? 0 : p.parada + dt;
        if (p.parada > 14) { p.primeira = null; p.recebeu = { A: 0, B: 0 }; p.vida = 0.1; p.parada = 0; avisa(s, 'some', p.id); }
      }
      if (p.tipo === 'ponte') cadencia(p, dt, 0.35, () => aPonte(s, p));
    });
  }

  function forma(s, p) { // duas correntes dão consistência ao que piscava; qual veio primeiro decide o que ele vira
    const porOrdem = p.primeira === 'A' ? 'fonteDupla' : 'ponte';
    p.tipo = s.via === 'liso' && s.molde ? s.molde : porOrdem; // quem ficou repete o molde
    s.molde = s.molde || p.tipo; p.vida = 1; s.eu.fila = []; // absorve a sobra: a próxima ordem começa limpa
    avisa(s, 'nasce', p.id);
  }
  function entrega(s) { // só a repetição de quem joga faz o hábito
    s.levou += 1;
    if (s.levou < K.MAO) return;
    s.levou = 0; s.entregas += 1; s.habito = Math.min(1, s.entregas / K.ENTREGAS); avisa(s, 'trilha', '2h');
    const n = quem(s, 'n');
    if (s.preso && n.visivel) s.liso += 1;
    if (s.preso && !n.visivel) { n.visivel = true; avisa(s, 'brota', '2n'); }
    if (s.habito === 1 && !s.preso && !s.solto) { s.preso = true; s.forca = 1; avisa(s, 'prende', '2h'); }
  }
  function chega(s, c, alvo) { // devolve true se o fio segue viagem
    if (c.livre) {
      if (alvo !== s.eu || !s.eu.elos.includes(c.livre)) return false;
      c.de = 'eu'; c.para = c.livre; c.livre = 'fim';
      return true;
    }
    if (alvo === s.eu) { if (!s.eu.colapso) s.eu.fila = [...s.eu.fila, c.cor]; avisa(s, 'pega', 'eu', { cor: c.cor }); return false; }
    if (alvo.tipo === 'ponte' || daCorrente(alvo)) return false;
    const antes = alvo.vida;
    alvo.vida = Math.min(1, alvo.vida + K.CONTA); alvo.recebeu[c.cor] += 1; avisa(s, 'come', alvo.id, { cor: c.cor });
    if (alvo.cena === 2 && alvo.nome === 'h' && !s.ganhou) entrega(s);
    if (alvo.tipo !== 'nucleo') return false;
    if (alvo.cena === 4) {
      alvo.primeira = alvo.primeira || c.cor; alvo.vida = 0.1 + 0.15 * (alvo.recebeu.A + alvo.recebeu.B);
      if (alvo.recebeu.A >= 2 && alvo.recebeu.B >= 2) forma(s, alvo);
    }
    if (alvo.cena === 0 && antes <= 0.55 && alvo.vida > 0.55) { alvo.tipo = 'corpo'; avisa(s, 'nasce', alvo.id); }
    if (alvo.cena === 3 && alvo.vida > 0.45) { alvo.tipo = 'fonte'; alvo.vida = 1; avisa(s, 'nasce', alvo.id); } // o que ganhou consistência passa a sustentar
    return false;
  }
  function voam(s, dt) {
    if (!s.contas.length) return;
    const a = K.VEL_CONTA * dt;
    s.contas = s.contas.filter((c) => {
      const passaPor = c.rota && c.rota.length, alvo = passaPor ? c.rota[0] : c.para === 'eu' ? s.eu : achar(s.gente, c.para);
      const dx = alvo.x - c.x, dy = alvo.y - c.y, d = norma(dx, dy);
      if (d > a) { c.x += dx / d * a; c.y += dy / d * a; return true; }
      if (passaPor) { c.de = c.rota[0]; c.rota = c.rota.slice(1); return true; }
      return chega(s, c, alvo);
    });
  }
  const api = { maos, correm, comunga, natureza, voam };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Trocas = api;
})(this);
