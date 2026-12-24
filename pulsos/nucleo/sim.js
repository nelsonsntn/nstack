// CONTRATO DO MÓDULO: sim (núcleo puro, a porta de entrada das regras)
// - criar(lugar, via)          estado novo (0 a 4)
// - passo(s, dt, {dx, dy})     avança dt segundos com o rumo dado (sem rumo: {}); os eventos do passo ficam em s.eventos
// - abreFinal(s)               vai direto ao final aberto
// - repassa quem, ligado, folga, naTrilha, noMar, daCorrente, corda, K
// Só existe mover: encostar dá a mão, afastar-se demais rompe. Sem relógio, sem sorteio e sem tela: mesma entrada, mesmo resultado.
// A ordem do passo importa: caos e ligações → movimento das coisas → ser → trocas → passagem de lugar.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { lim, norma, dist, achar, media } = de('./base.js', 'Base');
  const Ritornelo = de('./ritornelo.js', 'Ritornelo'), Fluido = de('./fluido.js', 'Fluido'), Ligacoes = de('./ligacoes.js', 'Ligacoes');
  const Lugares = de('./lugares.js', 'Lugares'), Trocas = de('./trocas.js', 'Trocas'), Habito = de('./habito.js', 'Habito');
  const Final = de('./final.js', 'Final'), Outros = de('./outros.js', 'Outros');
  const { K, avisa, quem, ligado, daCorrente, corda, noMar, xLocal } = Lugares;
  const GIRO = [0.05, 0.04, 0.03]; // radianos por segundo, em cada lugar que gira inteiro

  // ——— O ser ———
  function anda(s, dt, e) {
    const eu = s.eu, m = norma(e.dx, e.dy), dx = m ? e.dx / m : 0, dy = m ? e.dy / m : 0;
    if (m > 0) { eu.ocioso = 0; eu.andou = true; eu.olhar = [dx, dy]; } else eu.ocioso += dt;
    const vel = K.VEL * (noMar(s) ? K.LENTO : 1) * (0.9 + 0.2 * eu.rap);
    if (m === 0 && s.cena === 2 && s.habito >= 0.6 && eu.ocioso > 0.25) Fluido.orbita(s, dt); // o corpo já sabe o caminho
    else {
      Fluido.nada(s, dt, dx, dy, vel, m || !eu.elos.length ? 1 : 0.45);
      if (!m) segura(s, dt);
    }
    if (s.preso && !s.ganhou) Habito.prende(s, dt, m > 0, dx, dy);
    const x0 = s.cena * K.LARG;
    eu.x = lim(eu.x, x0 + 25, x0 + K.LARG - 25); eu.y = lim(eu.y, 25, K.ALT - 25);
  }
  function segura(s, dt) { // sem remar, a mão dada impede que a corrente o leve embora
    const eu = s.eu, F = corda(s) * 0.82;
    eu.elos.forEach((id) => {
      const p = achar(s.gente, id), d = dist(p, eu);
      if (d <= F) return;
      const v = Math.min(d - F, 90 * dt);
      eu.x += (p.x - eu.x) / d * v; eu.y += (p.y - eu.y) / d * v;
    });
  }
  function acompanha(s, dt) { // de mãos dadas, é levado; parado e preso a uma só coisa, orbita em volta dela
    const eu = s.eu, n = eu.elos.length;
    if (s.fim || s.passagem > 0 || eu.colapso || s.cena === 2 || !n) return;
    const l = eu.elos.map((id) => achar(s.gente, id));
    l.forEach((p) => { eu.x += p.dx / n; eu.y += p.dy / n; });
    if (n > 1 || eu.ocioso < 0.6) return;
    const p = l[0], d = dist(p, eu) || 1, v = Math.min(45, d * 0.6) * dt, x = -(eu.y - p.y) / d, y = (eu.x - p.x) / d;
    eu.x += x * v; eu.y += y * v; eu.olhar = [x, y];
  }
  function caos(s, dt) { // no mar aberto, sem mão dada nem linha que ampare, desfaz-se e volta à margem
    const eu = s.eu;
    if (eu.colapso > 0) {
      eu.colapso = Math.max(0, eu.colapso - dt);
      if (!eu.colapso) { eu.x = s.cena * K.LARG + (s.margem === 'e' ? 240 : 900); eu.coesao = 1; avisa(s, 'refaz', 'eu'); }
      return;
    }
    const mar = noMar(s);
    if (s.cena >= 3 && !mar) s.margem = xLocal(s) < 500 ? 'e' : 'd';
    const casa = mar && !eu.elos.some((id) => achar(s.gente, id).tipo !== 'nucleo') ? Ritornelo.abrigo(s, eu) : 2;
    if (casa === 2) { eu.coesao = Math.min(1, eu.coesao + dt * 1.5); return; }
    const calma = Math.max(0.4, 0.7 ** s.restos.filter((r) => dist(r, eu) < 120).length);
    eu.coesao -= dt / K.FOLEGO[s.via] * calma * (casa ? 0.35 : 1);
    if (eu.coesao > 0) return;
    eu.fila.forEach((cor) => Fluido.perde(s, { x: eu.x, y: eu.y }, 1, cor));
    s.restos = [...s.restos, { x: eu.x, y: eu.y, cores: eu.fila }].slice(-12); // algo sempre fica
    eu.vx = eu.vy = 0; eu.coesao = 0; eu.fila = []; eu.elos = []; eu.colapso = K.COLAPSO; avisa(s, 'colapso', 'eu');
  }

  // ——— As coisas: cada lugar gira inteiro, e por isso as distâncias se conservam. Onde há margens, gira sem virar. ———
  function gira(s, p) {
    const x0 = p.cena * K.LARG, ax = p.x, ay = p.y;
    if (p.cena > 2) { p.x = p.casa.x + Math.cos(s.giro * 0.35) * 26; p.y = p.casa.y + Math.sin(s.giro * 0.35) * 26; }
    else {
      const a = s.giro * GIRO[p.cena], dx = p.casa.x - x0 - 500, dy = p.casa.y - 320, c = Math.cos(a), z = Math.sin(a);
      p.x = x0 + 500 + dx * c - dy * z; p.y = 320 + dx * z + dy * c;
    }
    p.x += p.ox || 0; p.y += p.oy || 0; // o que as outras revolvem a tira um pouco do lugar
    p.dx = p.x - ax; p.dy = p.y - ay;
  }
  // Tudo se move; o firme é só o lento. Correntes e repetição desaceleram; perder consistência acelera.
  function rapidezes(s, dt) {
    const eu = s.eu;
    s.gente.forEach((p) => {
      const quieto = p.cena !== 2 ? 0 : s.cena > 2 ? (s.via === 'liso' ? 1 : 0) : s.habito;
      const alvo = p.tipo === 'nucleo' ? 0.95 - 0.4 * p.vida : daCorrente(p) ? 0.3 * (1 - 0.85 * quieto) : (0.2 + 0.7 * (1 - p.vida)) * (1 - 0.8 * quieto);
      p.rap += (alvo - p.rap) * Math.min(1, dt * 1.5);
    });
    const l = eu.elos.map((id) => achar(s.gente, id).rap), mar = noMar(s);
    const alvo = s.preso ? 0.1 + 0.4 * (1 - s.forca) : l.length ? media(l) : mar ? 1 : 0.5;
    eu.rap += (alvo - eu.rap) * Math.min(1, dt * (l.length || mar ? 1 : 0.4));
  }
  function velocidades(s, dt) {
    if (!s.fim) rapidezes(s, dt);
    s.eu.fase += dt * (0.4 + 7 * s.eu.rap);
    s.giro += dt;
    if (!s.fim) Fluido.cede(s, dt);
    s.gente.forEach((p) => {
      p.fase += dt * (0.25 + 6 * p.rap);
      if (p.id === '1b') p.vida = Math.min(p.vida, K.ABERTA); // esta nunca se fecha, por mais que se alimente
      if (s.fim) { p.x = p.casa.x; p.y = p.casa.y; } else gira(s, p);
    });
    acompanha(s, dt); Habito.firma(s, dt);
  }

  // ——— De um lugar a outro ———
  function vence(s, id) { s.ganhou = s.t; s.adia = 0; avisa(s, 'festa', id); }
  function completa(s, dt) { // o que cada lugar pede
    if (s.cena === 0) { if (quem(s, 'b').tipo === 'corpo') vence(s, '0b'); return; }
    if (s.cena === 1) {
      s.segura = quem(s, 'b').vida > 0.45 && quem(s, 'c').vida > 0.45 ? s.segura + dt : 0;
      if (s.segura > 5) vence(s, '1c');
      return;
    }
    if (s.cena === 2) {
      const n = quem(s, 'n');
      if (s.solto && n.vida >= 0.95 && s.tres > 0.9) { n.tipo = 'corpo'; s.via = 'aberto'; vence(s, n.id); }
      else if (s.liso >= K.VOLTAS_LISAS) { s.via = 'liso'; vence(s, '2h'); }
      return;
    }
    if (quem(s, 'h').vida > 0.9) vence(s, s.cena + 'h');
  }
  function passagens(s, dt) {
    if (s.fim) return;
    if (s.contempla) { if (s.ganhou) s.adia += dt; return; } // quem contempla não é levado adiante
    if (!s.ganhou) { completa(s, dt); return; }
    if (s.t - s.ganhou - s.adia < K.ESPERAS[s.cena]) return;
    if (s.cena === K.LUGARES - 1) { Final.abre(s); avisa(s, 'fim', 'eu'); return; }
    const eu = s.eu;
    s.cena += 1; s.ganhou = 0; s.segura = 0; s.passagem = K.VIAGEM; s.contas = []; s.margem = 'e'; s.preso = false; s.perdidas = []; s.esteira = [];
    eu.elos = []; eu.fila = []; eu.andou = true; eu.vx = eu.vy = 0;
    Object.assign(s, Ritornelo.novo(), { melodia: s.melodia });
    s.vindo = { x: eu.x, y: eu.y, para: Lugares.chegada(s.cena) }; avisa(s, 'passa', 'eu');
  }
  function atravessa(s, dt) {
    s.passagem = Math.max(0, s.passagem - dt);
    const k = 1 - s.passagem / K.VIAGEM, q = k * k * (3 - 2 * k), v = s.vindo;
    s.eu.x = v.x + (v.para[0] - v.x) * q; s.eu.y = v.y + (v.para[1] - v.y) * q;
  }

  // ——— O passo ———
  function umPasso(s, dt, e) {
    s.eventos = []; s.t += dt;
    Fluido.agita(s, dt); Ligacoes.leva(s, dt); Ligacoes.enlaca(s, dt); velocidades(s, dt); Fluido.ronda(s, dt);
    if (s.outros) { Outros.passo(s, dt, e); return; }
    if (s.fim) { Final.passo(s, dt, e); return; }
    if (s.passagem > 0) { atravessa(s, dt); return; }
    if (!s.eu.colapso) { anda(s, dt, e); Habito.ondas(s, dt); Trocas.maos(s); Trocas.correm(s, dt); }
    Trocas.comunga(s, dt);
    Ritornelo.passo(s, dt, s.cena === 2 && dist(s.eu, Habito.naTrilha(s)) < 80);
    if (!s.contempla || s.eu.colapso) caos(s, dt);
    Trocas.natureza(s, dt); Trocas.voam(s, dt); passagens(s, dt);
  }
  function passo(s, dt, e) {
    const eu = s.eu, { x, y } = eu, cena = s.cena, vidas = s.contempla && !s.fim ? s.gente.map((p) => p.vida) : null;
    umPasso(s, dt, { dx: (e && e.dx) || 0, dy: (e && e.dy) || 0 });
    if (vidas) vidas.forEach((v, i) => { s.gente[i].vida = Math.max(v, s.gente[i].vida); }); // olhar não custa nada
    const mx = eu.x - x, my = eu.y - y, d = norma(mx, my), falta = Fluido.P.MINIMO * dt - d;
    if (falta > 0 && !eu.colapso && s.cena === cena && !(s.passagem > 0)) { // o que quer que segure o corpo, ele nunca para de todo
      const a = d > 1e-6 ? Math.atan2(my, mx) : s.t * 0.9 + s.caos[1] * 0.05;
      eu.x += Math.cos(a) * falta; eu.y += Math.sin(a) * falta;
    }
    return s;
  }
  const api = { K, criar: Lugares.criar, passo, abreFinal: Final.abre, quem, ligado, corda, noMar, daCorrente, folga: Habito.folga, naTrilha: Habito.naTrilha };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Sim = api;
})(this);
