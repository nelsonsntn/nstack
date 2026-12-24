// Regras, sem tela nem som. passo(estado, dt, {dx, dy}) avança; eventos do passo em estado.eventos.
// Só existe mover: encostar dá a mão, afastar-se demais rompe. Cada lugar ocupa uma faixa de 1000 x 640.
(function (raiz) {
  'use strict';
  const Final = typeof module !== 'undefined' ? require('./final.js') : raiz.Final;
  const Rit = typeof module !== 'undefined' ? require('./ritornelo.js') : raiz.Rit;
  const Outros = typeof module !== 'undefined' ? require('./outros.js') : raiz.Outros;
  const Flu = typeof module !== 'undefined' ? require('./fluido.js') : raiz.Flu, { eixo, sulca } = Flu;
  const K = { LARG: 1000, ALT: 640, LUGARES: 5, VEL: 190, TOQUE: 130, CORDA: 470, MAO: 5, POR_COR: 3, CONTA: 0.08, TIQUE: 0.28, VEL_CONTA: 420,
    MEIA_TRILHA: 250, CORDA_CURTA: 330, ENTREGAS: 6, FOLGA: 72, FOLGA_MAX: 104, ABERTA: 0.85, DESGASTE: 0.14, REFAZ: 0.08, VOLTAS_LISAS: 4, ONDA_CADA: 5.5, ONDA_VEL: 160,
    MAR: [300, 840], LENTO: 0.65, FOLEGO: { aberto: 1.6, liso: 1.9 }, COLAPSO: 1.5, VIAGEM: 5, ESPERAS: [10, 10, 12, 12, 16], CABE: 5, PONTE_ALCANCE: 330, FIRMA: 2.2, QUIETO: 0.7, TRAMA_CADA: 1.6, TRAMAS: 8 };
  const GIRO = [0.05, 0.04, 0.03]; // radianos por segundo
  // nome, x, y, lados, consistência inicial, tipo
  const LUGARES = [
    { eu: [500, 500], gente: [['a', 270, 320, 0, 1, 'fonte'], ['b', 730, 320, 4, 0.05, 'nucleo']] },
    { eu: [500, 540], gente: [['s', 500, 140, 0, 1, 'fonte'], ['b', 260, 400, 3, 0.8, 'corpo'], ['c', 740, 400, 5, 0.12, 'corpo']] },
    { eu: [500, 470], gente: [['s', 250, 320, 0, 1, 'fonte'], ['h', 750, 320, 6, 0.15, 'corpo'], ['n', 500, 50, 7, 0.1, 'nucleo']] },
    { eu: [230, 320], gente: [['s', 110, 320, 0, 1, 'fonte'], ['p', 460, 240, 0, 0.1, 'nucleo'], ['h', 920, 320, 6, 0.2, 'corpo']] },
    { eu: [230, 320], gente: [['s', 110, 170, 0, 1, 'fonte'], ['r', 110, 470, 0, 1, 'fonte'], ['p', 460, 200, 0, 0.1, 'nucleo'], ['q', 640, 440, 0, 0.1, 'nucleo'], ['h', 920, 320, 6, 0.2, 'corpo']] },
  ];
  function criar(lugar, via) {
    const gente = LUGARES.flatMap((c, i) => c.gente.map(([nome, x, y, lados, vida, tipo]) => ({
      id: i + nome, nome, cena: i, x: x + i * K.LARG, y, casa: { x: x + i * K.LARG, y }, fase: x * 0.01, rap: 0.5, lados, vida: i < lugar && !(nome === 'n' && via === 'liso') ? 0.95 : vida, tipo: i < lugar && tipo === 'nucleo' && !(nome === 'n' && via === 'liso') ? 'corpo' : tipo,
      cor: i === 4 && nome === 'r' ? 'B' : 'A', visivel: !(i === 2 && nome === 'n' && i >= lugar), recebeu: { A: 0, B: 0 }, primeira: null, parada: 0, tique: 0, vez: 0 })));
    const [x, y] = LUGARES[lugar].eu;
    return { t: 0, cena: lugar, via: via || 'aberto', gente, contas: [], eventos: [], ganhou: 0, segura: 0, passagem: 0, fim: false,
      eu: { x: x + lugar * K.LARG, y, elos: [], fila: [], tique: 0, ocioso: 0, olhar: [0, 1], andou: false, coesao: 1, colapso: 0, rap: 0.5, fase: 0 },
      tramas: [], fluiu: 0, junta: null, habito: lugar >= 3 ? 1 : 0, entregas: 0, levou: 0, sulco: 0, preso: false, forca: 1, liso: 0, onda: 0,
      margem: 'e', restos: [], molde: null, giro: 0, ...Rit.novo(), ...Flu.novo() };
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const lim = (n, a, b) => Math.max(a, Math.min(b, n));
  const avisa = (s, tipo, id, extra) => s.eventos.push({ tipo, id, ...extra });
  const quem = (s, nome) => s.gente.find((p) => p.cena === s.cena && p.nome === nome);
  const ligado = (s, p) => s.eu.elos.includes(p.id);
  const alcance = (s) => K.TOQUE + (s.cena === 2 ? 30 * s.habito : 0);
  const daCorrente = (p) => p.tipo === 'fonte' || p.tipo === 'fonteDupla';
  const corda = (s) => (s.cena === 2 ? K.CORDA_CURTA : K.CORDA);
  const quantas = (l, cor) => l.filter((c) => c === cor).length;

  function maos(s) {
    const eu = s.eu;
    s.gente.filter((p) => p.visivel && p.cena === s.cena).forEach((p) => {
      const d = dist(p, eu), chegou = d < alcance(s) && !p.perto; p.perto = d < alcance(s);
      if (chegou && s.cena === 4 && p.tipo === 'fonte') eu.fila = eu.fila.filter((c) => c !== p.cor); // devolve e pega de novo: vale a ordem das últimas visitas
      if (ligado(s, p) && d > corda(s)) { eu.elos = eu.elos.filter((id) => id !== p.id); avisa(s, 'rompe', p.id); Flu.perde(s, p, 2, p.cor); }
      else if (!ligado(s, p) && d < alcance(s)) { eu.elos = [...eu.elos, p.id].slice(-2); avisa(s, 'liga', p.id); }
    });
  }
  const conta = (s, de, para, cor) => { if (de === s.eu || para === s.eu) s.fluiu = s.t; s.contas.push({ x: de.x, y: de.y, de: de === s.eu ? 'eu' : de.id, para: para === s.eu ? 'eu' : para.id, cor }); };
  function cabeEm(s, cor) {
    const chegando = s.contas.filter((c) => c.para === 'eu' && !c.livre).map((c) => c.cor), todas = [...s.eu.fila, ...chegando];
    return s.cena === 4 ? quantas(todas, cor) < K.POR_COR : todas.length < K.MAO;
  }
  function aceita(s, p, cor) {
    const vindo = s.contas.filter((c) => c.para === p.id && c.cor === cor && !c.livre).length;
    if (daCorrente(p) || p.tipo === 'ponte') return false;
    if (p.cena === 4) return p.recebeu[cor] + vindo < (p.tipo === 'nucleo' ? 2 : K.CABE);
    return p.vida < 0.97 || (p.nome === 'h' && p.cena === 2);
  }
  function daCor(s, p) { // a fonte dupla alterna
    if (p.tipo === 'fonte') return p.cor;
    const cor = p.vez % 2 ? 'B' : 'A'; return cabeEm(s, cor) ? cor : (cor === 'A' ? 'B' : 'A');
  }
  // Quem tem dá, quem precisa recebe; passa por você na ordem em que veio.
  function correm(s, dt) {
    const eu = s.eu; eu.tique += dt; if (eu.tique < K.TIQUE) return; eu.tique = 0;
    const l = eu.elos.map((id) => s.gente.find((p) => p.id === id));
    l.forEach((p, i) => {
      const outro = l[1 - i], cor = daCorrente(p) ? daCor(s, p) : 'A';
      const reparte = s.cena === 1 && p.tipo === 'corpo' && outro && outro.tipo === 'corpo' && p.vida > outro.vida + 0.1;
      if ((daCorrente(p) || reparte) && cabeEm(s, cor)) { if (reparte) p.vida -= K.CONTA; p.vez += 1; conta(s, p, eu, cor); }
    });
    const pede = l.filter((p) => !daCorrente(p)).sort((a, b) => a.vida - b.vida);
    for (const p of pede) {
      const i = eu.fila.findIndex((cor) => aceita(s, p, cor)); if (i < 0) continue;
      const cor = eu.fila[i]; eu.fila = eu.fila.filter((_, k) => k !== i); conta(s, eu, p, cor); return;
    }
  }
  // Qualquer coisa corre com qualquer outra. Quando nada precisa ser dado nem recebido, a corrente só passa, sem tirar nem pôr;
  // seguradas juntas por um tempo, as duas ficam ligadas, e o fluxo comum segue sem você.
  const sentido = (a, b) => (daCorrente(a) !== daCorrente(b) ? daCorrente(a) : a.vida >= b.vida - 0.1) ? [a, b] : [b, a];
  const contrario = (s, a, b) => s.leitos.some((l) => l.a === b && l.b === a && l.h > 0.2);
  function comunga(s, dt) {
    const l = s.eu.elos.map((id) => s.gente.find((p) => p.id === id));
    if (l.length < 2) s.junta = null; else {
      const [a, b] = sentido(...l), par = [...s.eu.elos].sort().join('-'), habito = par === '2h-2s'; // este par só se liga pela repetição
      if (!s.junta || s.junta.par !== par) s.junta = { par, t: 0 }; s.junta.t += dt;
      if (s.t - s.fluiu > K.QUIETO) { s.fluiu = s.t; s.contas.push({ x: a.x, y: a.y, de: a.id, para: 'eu', cor: a.cor, livre: b.id }); }
      if (s.junta.t > K.FIRMA && !habito && !s.tramas.some((t) => t.par === par)) { s.tramas = [...s.tramas, { par, a: a.id, b: b.id, cena: s.cena, tique: 0 }].slice(-K.TRAMAS); avisa(s, 'trama', b.id); }
    }
    s.tramas.filter((t) => t.cena === s.cena).forEach((t) => {
      t.tique += dt; if (t.tique < K.TRAMA_CADA) return; t.tique = 0; if (contrario(s, t.a, t.b) || s.eu.elos.includes(t.a) && s.eu.elos.includes(t.b)) return;
      const a = s.gente.find((p) => p.id === t.a); s.contas.push({ x: a.x, y: a.y, de: t.a, para: t.b, cor: a.cor, livre: 'fim' });
    });
  }
  function linhasLevam(s, dt) { // uma linha repetida entre duas coisas leva a corrente sem você
    s.leva = (s.leva || 0) + dt; if (s.leva < Rit.R.CADA) return; s.leva = 0;
    const daqui = s.gente.filter((p) => p.cena === s.cena);
    daqui.filter(daCorrente).forEach((f) => { const cor = f.tipo === 'fonte' ? f.cor : f.vez++ % 2 ? 'B' : 'A', alvo = daqui.find((p) => !daCorrente(p) && p.tipo !== 'ponte' && aceita(s, p, cor) && Rit.rota(s, f, p)); if (alvo) s.contas.push({ x: f.x, y: f.y, de: f.id, para: alvo.id, cor, rota: Rit.rota(s, f, alvo) }); });
  }
  function natureza(s, dt) { // o que corre ou se desmancha sem você
    const cadencia = (p, cada, f) => { p.tique += dt; if (p.tique >= cada) { p.tique = 0; f(); } };
    if (s.cena === 1 && !s.ganhou) { const f = quem(s, 's'), b = quem(s, 'b'); if (!ligado(s, f) && b.vida < 0.85) cadencia(f, 0.34, () => conta(s, f, b, 'A')); }
    s.gente.forEach((p) => {
      if (daCorrente(p) || !p.visivel || p.cena !== s.cena || s.ganhou || s.fim) return;
      const perda = s.cena === 1 ? 0.09 : s.cena === 2 && p.nome === 'h' ? (s.solto ? 0.01 : s.preso ? 0.012 : 0.03) : p.tipo === 'nucleo' && s.cena !== 4 && !ligado(s, p) ? 0.03 : 0;
      const antes = p.vida; p.vida = Math.max(0.05, p.vida - perda * dt); p.falta = (p.falta || 0) + antes - p.vida; if (p.falta > 0.14) { p.falta = 0; Flu.perde(s, p, 1, 'A'); }
    });
    if (s.solto && s.cena === 2) { s.volta = (s.volta || 0) + dt; if (s.volta > 0.55) { s.volta = 0; const [f, h, n] = ['s', 'h', 'n'].map((q) => quem(s, q)); conta(s, f, h, 'A'); conta(s, h, n, 'A'); conta(s, n, f, 'A'); } } // agora corre pelos três, sozinho
    if (s.cena > 2) linhasLevam(s, dt);
    if (s.cena !== 4) return;
    s.gente.filter((p) => p.cena === 4).forEach((p) => {
      if (p.tipo === 'nucleo' && p.primeira) { // sem a segunda corrente, volta ao caos
        p.parada = ligado(s, p) ? 0 : p.parada + dt;
        if (p.parada > 14) { p.primeira = null; p.recebeu = { A: 0, B: 0 }; p.vida = 0.1; p.parada = 0; avisa(s, 'some', p.id); }
      }
      if (p.tipo !== 'ponte') return;
      cadencia(p, 0.35, () => { // a ponte puxa e passa adiante sozinha
        const cor = p.vez++ % 2 ? 'B' : 'A', de = p.nome === 'p' ? quem(s, cor === 'A' ? 's' : 'r') : quem(s, 'p');
        if (p.nome === 'q' && !['ponte', 'fonteDupla'].includes(de.tipo)) return;
        const h = quem(s, 'h'), q = quem(s, 'q'), alvo = p.nome === 'p' && q.tipo === 'ponte' ? q : dist(p, h) < K.PONTE_ALCANCE ? h : null;
        if (p.nome === 'p') conta(s, de, p, cor);
        if (p.nome === 'q' && de.tipo === 'fonteDupla') conta(s, de, p, cor);
        if (alvo && (alvo === q || aceita(s, h, cor))) conta(s, p, alvo, cor);
      });
    });
  }
  // Duas correntes dão consistência ao que piscava; qual veio primeiro decide o que ele vira.
  function forma(s, p) {
    const porOrdem = p.primeira === 'A' ? 'fonteDupla' : 'ponte';
    p.tipo = s.via === 'liso' && s.molde ? s.molde : porOrdem; // quem ficou repete o molde
    s.molde = s.molde || p.tipo; p.vida = 1; s.eu.fila = []; // absorve a sobra: a próxima ordem começa limpa
    avisa(s, 'nasce', p.id);
  }
  function voam(s, dt) {
    s.contas = s.contas.filter((c) => {
      const alvo = c.rota && c.rota.length ? c.rota[0] : c.para === 'eu' ? s.eu : s.gente.find((p) => p.id === c.para), d = dist(c, alvo), a = K.VEL_CONTA * dt;
      if (d > a) { c.x += (alvo.x - c.x) / d * a; c.y += (alvo.y - c.y) / d * a; return true; }
      if (c.rota && c.rota.length) { c.de = c.rota[0]; c.rota = c.rota.slice(1); return true; }
      if (c.livre) { if (alvo !== s.eu || !s.eu.elos.includes(c.livre)) return false; c.de = 'eu'; c.para = c.livre; c.livre = 'fim'; return true; }
      if (alvo === s.eu) { if (!s.eu.colapso) s.eu.fila = [...s.eu.fila, c.cor]; avisa(s, 'pega', 'eu', { cor: c.cor }); return false; }
      if (alvo.tipo === 'ponte' || daCorrente(alvo)) return false;
      const antes = alvo.vida; alvo.vida = Math.min(1, alvo.vida + K.CONTA); alvo.recebeu[c.cor] += 1; avisa(s, 'come', alvo.id, { cor: c.cor });
      if (alvo.cena === 2 && alvo.nome === 'h' && !s.ganhou) entrega(s);
      if (alvo.tipo === 'nucleo' && alvo.cena === 4) { alvo.primeira = alvo.primeira || c.cor; alvo.vida = 0.1 + 0.15 * (alvo.recebeu.A + alvo.recebeu.B); if (alvo.recebeu.A >= 2 && alvo.recebeu.B >= 2) forma(s, alvo); }
      if (alvo.tipo === 'nucleo' && alvo.cena === 0 && antes <= 0.55 && alvo.vida > 0.55) { alvo.tipo = 'corpo'; avisa(s, 'nasce', alvo.id); }
      if (alvo.tipo === 'nucleo' && alvo.cena === 3 && alvo.vida > 0.45) { alvo.tipo = 'fonte'; alvo.vida = 1; avisa(s, 'nasce', alvo.id); } // o que ganhou consistência passa a sustentar
      return false;
    });
  }
  // Só a repetição de quem joga faz a trilha.
  function entrega(s) {
    s.levou += 1; if (s.levou < K.MAO) return;
    s.levou = 0; s.entregas += 1; s.habito = Math.min(1, s.entregas / K.ENTREGAS); avisa(s, 'trilha', '2h');
    const n = quem(s, 'n');
    if (s.preso && n.visivel) s.liso += 1;
    if (s.preso && !n.visivel) { n.visivel = true; avisa(s, 'brota', '2n'); }
    if (s.habito === 1 && !s.preso && !s.solto) { s.preso = true; s.forca = 1; avisa(s, 'prende', '2h'); }
  }
  const naTrilha = (s) => { const u = eixo(s), k = lim((s.eu.x - 2500) * u.x + (s.eu.y - 320) * u.y, -K.MEIA_TRILHA, K.MEIA_TRILHA); return { x: 2500 + u.x * k, y: 320 + u.y * k }; };
  function habitua(s, dt) {
    s.tres += ((s.solto ? 1 : s.preso ? 0.4 * (1 - s.forca) : 0) - s.tres) * Math.min(1, dt * 0.7);
    const alvo = s.cena !== 2 ? 0 : Math.min(1, (s.entregas + s.levou / K.MAO) / K.ENTREGAS); s.sulco += (alvo - s.sulco) * Math.min(1, dt * 1.2);
  }
  const folga = (s) => K.FOLGA + (K.FOLGA_MAX - K.FOLGA) * (1 - s.forca);
  const xLocal = (s) => s.eu.x - s.cena * K.LARG;
  const noMar = (s) => s.cena >= 3 && !s.fim && xLocal(s) > K.MAR[0] && xLocal(s) < K.MAR[1];

  function anda(s, dt, e) {
    const eu = s.eu; let dx = e.dx || 0, dy = e.dy || 0; const m = Math.hypot(dx, dy);
    if (m > 0) { eu.ocioso = 0; eu.andou = true; dx /= m; dy /= m; } else eu.ocioso += dt;
    let vel = K.VEL * (noMar(s) ? K.LENTO : 1);
    vel *= 0.9 + 0.2 * eu.rap;
    if (m === 0 && s.cena === 2 && s.habito >= 0.6 && eu.ocioso > 0.25) Flu.orbita(s, dt); // o corpo já sabe o caminho
    else { Flu.nada(s, dt, dx, dy, vel, m || !eu.elos.length ? 1 : 0.45); if (!m) segura(s, dt); }
    if (dx || dy) eu.olhar = [dx, dy];
    if (s.preso && !s.ganhou) prende(s, dt, m > 0, dx, dy);
    const x0 = s.cena * K.LARG; eu.x = lim(eu.x, x0 + 25, x0 + K.LARG - 25); eu.y = lim(eu.y, 25, K.ALT - 25);
  }
  function segura(s, dt) { // sem remar, a mão dada impede que a corrente o leve embora
    const eu = s.eu; eu.elos.forEach((id) => { const p = s.gente.find((q) => q.id === id), d = dist(p, eu), F = corda(s) * 0.82; if (d > F) { const v = Math.min(d - F, 90 * dt); eu.x += (p.x - eu.x) / d * v; eu.y += (p.y - eu.y) / d * v; } });
  }
  function prende(s, dt, quer, dx, dy) {
    const eu = s.eu, c = naTrilha(s), d = dist(eu, c), F = folga(s);
    const insiste = quer && d > F * 0.7 && dx * (eu.x - c.x) + dy * (eu.y - c.y) > 0.3 * d, antes = Math.ceil(s.forca * 8);
    s.forca = lim(s.forca + (insiste ? -K.DESGASTE : K.REFAZ) * dt, 0, 1);
    if (insiste && Math.ceil(s.forca * 8) < antes) avisa(s, 'fio', 'eu');
    if (s.forca <= 0) { // nada se rompe: a mesma corrente ganha outro rumo e passa a correr pelos três
      s.preso = false; s.solto = true; s.forca = 1; s.liso = 0; eu.vx = eu.vy = 0;
      const n = quem(s, 'n'); if (!n.visivel) { n.visivel = true; avisa(s, 'brota', n.id); } return avisa(s, 'solta', 'eu');
    }
    const alvo = quer ? F : 1e9; // sem remar, já está em órbita
    if (d > alvo) { const v = Math.min(d - alvo, (quer ? (d - F) * 12 : 60) * dt); eu.x += (c.x - eu.x) / d * v; eu.y += (c.y - eu.y) / d * v; }
  }
  function ondas(s, dt) { // um ritmo que não é o seu atravessa o caminho
    const n = s.cena === 2 && quem(s, 'n'); if (!n || !n.visivel || s.ganhou || s.solto || n.tipo !== 'nucleo') return;
    const r0 = s.onda * K.ONDA_VEL; s.onda = (s.onda + dt) % K.ONDA_CADA; const r = s.onda * K.ONDA_VEL, d = dist(n, s.eu);
    if (r > r0 && d >= r0 && d < r) { const eu = s.eu; const u = eixo(s); eu.x += u.y * 26; eu.y -= u.x * 26; avisa(s, 'onda', n.id); }
  }
  function caos(s, dt) {
    const eu = s.eu;
    if (eu.colapso > 0) {
      eu.colapso = Math.max(0, eu.colapso - dt);
      if (!eu.colapso) { eu.x = s.cena * K.LARG + (s.margem === 'e' ? 240 : 900); eu.coesao = 1; avisa(s, 'refaz', 'eu'); }
      return;
    }
    if (s.cena >= 3 && !noMar(s)) s.margem = xLocal(s) < 500 ? 'e' : 'd';
    const amarrado = eu.elos.some((id) => s.gente.find((p) => p.id === id).tipo !== 'nucleo');
    const casa = Rit.abrigo(s, eu);
    if (!noMar(s) || amarrado || casa === 2) { eu.coesao = Math.min(1, eu.coesao + dt * 1.5); return; }
    const calma = Math.max(0.4, 0.7 ** s.restos.filter((r) => dist(r, eu) < 120).length);
    eu.coesao -= dt / K.FOLEGO[s.via] * calma * (casa ? 0.35 : 1);
    if (eu.coesao > 0) return;
    eu.fila.forEach((cor) => Flu.perde(s, { x: eu.x, y: eu.y }, 1, cor)); eu.vx = eu.vy = 0;
    s.restos = [...s.restos, { x: eu.x, y: eu.y, cores: eu.fila }].slice(-12); // algo sempre fica
    eu.coesao = 0; eu.fila = []; eu.elos = []; eu.colapso = K.COLAPSO; avisa(s, 'colapso', 'eu');
  }

  // Turbilhão: cada lugar gira inteiro, e por isso as distâncias entre as coisas se conservam. Onde há margens, ele gira sem virar.
  function gira(s, p) {
    const x0 = p.cena * K.LARG, antes = { x: p.x, y: p.y };
    if (p.cena > 2) { p.x = p.casa.x + Math.cos(s.giro * 0.35) * 26; p.y = p.casa.y + Math.sin(s.giro * 0.35) * 26; }
    else { const a = s.giro * GIRO[p.cena], dx = p.casa.x - x0 - 500, dy = p.casa.y - 320; p.x = x0 + 500 + dx * Math.cos(a) - dy * Math.sin(a); p.y = 320 + dx * Math.sin(a) + dy * Math.cos(a); }
    p.x += p.ox || 0; p.y += p.oy || 0; // o que as outras revolvem a tira um pouco do lugar
    p.dx = p.x - antes.x; p.dy = p.y - antes.y;
  }
  function acompanha(s, dt) { // de mãos dadas, você é levado; parado e preso a uma só coisa, orbita em volta dela
    const eu = s.eu; if (s.fim || s.passagem > 0 || eu.colapso || s.cena === 2 || !eu.elos.length) return;
    const l = eu.elos.map((id) => s.gente.find((p) => p.id === id)); l.forEach((p) => { eu.x += p.dx / l.length; eu.y += p.dy / l.length; });
    if (l.length > 1 || eu.ocioso < 0.6) return;
    const p = l[0], d = dist(p, eu) || 1, v = Math.min(45, d * 0.6) * dt; const x = -(eu.y - p.y) / d, y = (eu.x - p.x) / d; eu.x += x * v; eu.y += y * v; eu.olhar = [x, y];
  }
  // Tudo se move; o firme é só o lento. Correntes e repetição desaceleram; perder consistência acelera.
  function velocidades(s, dt) {
    const eu = s.eu;
    if (!s.fim) {
      s.gente.forEach((p) => {
        const quieto = p.cena === 2 && (s.cena > 2 ? s.via === 'liso' : true) ? (s.cena > 2 ? 1 : s.habito) : 0;
        const alvo = p.tipo === 'nucleo' ? 0.95 - 0.4 * p.vida : daCorrente(p) ? 0.3 * (1 - 0.85 * quieto) : (0.2 + 0.7 * (1 - p.vida)) * (1 - 0.8 * quieto);
        p.rap += (alvo - p.rap) * Math.min(1, dt * 1.5);
      });
      const l = eu.elos.map((id) => s.gente.find((p) => p.id === id).rap), solto = noMar(s) ? 1 : 0.5;
      const alvo = s.preso ? 0.1 + 0.4 * (1 - s.forca) : l.length ? l.reduce((n, v) => n + v, 0) / l.length : solto;
      eu.rap += (alvo - eu.rap) * Math.min(1, dt * (l.length || noMar(s) ? 1 : 0.4));
    }
    eu.fase += dt * (0.4 + 7 * eu.rap);
    s.giro += dt; if (!s.fim) Flu.cede(s, dt);
    s.gente.forEach((p) => { p.fase += dt * (0.25 + 6 * p.rap); if (p.id === '1b') p.vida = Math.min(p.vida, K.ABERTA); /* esta nunca se fecha, por mais que se alimente */ if (s.fim) { p.x = p.casa.x; p.y = p.casa.y; return; } gira(s, p, dt); });
    acompanha(s, dt); habitua(s, dt);
  }

  const vence = (s, id) => { s.ganhou = s.t; s.adia = 0; avisa(s, 'festa', id); };
  function passagens(s, dt) {
    const p = (n) => quem(s, n);
    if (s.fim) return; if (s.contempla) { if (s.ganhou) s.adia += dt; return; } // quem contempla não é levado adiante
    if (!s.ganhou) {
      if (s.cena === 0 && p('b').tipo === 'corpo') vence(s, '0b');
      if (s.cena === 1) { s.segura = p('b').vida > 0.45 && p('c').vida > 0.45 ? s.segura + dt : 0; if (s.segura > 5) vence(s, '1c'); }
      if (s.cena === 2) {
        const n = p('n');
        if (s.solto && n.vida >= 0.95 && s.tres > 0.9) { n.tipo = 'corpo'; s.via = 'aberto'; vence(s, n.id); }
        else if (s.liso >= K.VOLTAS_LISAS) { s.via = 'liso'; vence(s, '2h'); }
      }
      if (s.cena >= 3 && p('h').vida > 0.9) vence(s, s.cena + 'h');
      return;
    }
    if (s.t - s.ganhou - s.adia < K.ESPERAS[s.cena]) return;
    if (s.cena === K.LUGARES - 1) { Final.abre(s); return avisa(s, 'fim', 'eu'); }
    s.cena += 1; s.ganhou = 0; s.segura = 0; s.passagem = K.VIAGEM; s.contas = []; s.margem = 'e'; s.preso = false; s.eu.elos = []; s.eu.fila = []; s.eu.andou = true; s.eu.vx = s.eu.vy = 0; s.perdidas = []; s.esteira = []; Object.assign(s, Rit.novo(), { melodia: s.melodia });
    const [x, y] = LUGARES[s.cena].eu; s.vindo = { x: s.eu.x, y: s.eu.y, para: [x + s.cena * K.LARG, y] }; avisa(s, 'passa', 'eu');
  }
  function passo(s, dt, e) { // o que quer que segure o corpo, ele nunca para de todo
    const { x, y } = s.eu, cena = s.cena, antes = s.contempla && !s.fim ? s.gente.map((p) => p.vida) : null; umPasso(s, dt, e); if (antes) antes.forEach((v, i) => { s.gente[i].vida = Math.max(v, s.gente[i].vida); }); // olhar não custa nada
    const eu = s.eu, d = Math.hypot(eu.x - x, eu.y - y), falta = Flu.P.MINIMO * dt - d;
    if (falta > 0 && !eu.colapso && s.cena === cena && !(s.passagem > 0)) { const h = s.t * 0.9 + s.caos[1] * 0.05, a = d > 1e-6 ? Math.atan2(eu.y - y, eu.x - x) : h; eu.x += Math.cos(a) * falta; eu.y += Math.sin(a) * falta; }
    return s;
  }
  function umPasso(s, dt, e) {
    s.eventos = []; s.t += dt;
    Flu.agita(s, dt); Flu.leva(s, dt); Flu.enlaca(s, dt); velocidades(s, dt); Flu.ronda(s, dt);
    if (s.outros) { Outros.passo(s, dt, e || {}); return s; }
    if (s.fim) { Final.passo(s, dt, e || {}); return s; }
    if (s.passagem > 0) {
      s.passagem = Math.max(0, s.passagem - dt); const k = 1 - s.passagem / K.VIAGEM, q = k * k * (3 - 2 * k), v = s.vindo;
      s.eu.x = v.x + (v.para[0] - v.x) * q; s.eu.y = v.y + (v.para[1] - v.y) * q; return s;
    }
    if (!s.eu.colapso) { anda(s, dt, e || {}); ondas(s, dt); maos(s); correm(s, dt); }
    comunga(s, dt);
    Rit.passo(s, dt, s.cena === 2 && dist(s.eu, naTrilha(s)) < 80); if (!s.contempla || s.eu.colapso) caos(s, dt); natureza(s, dt); voam(s, dt); passagens(s, dt);
    return s;
  }
  const api = { K, sulca, eixo, corda, abreFinal: Final.abre, criar, passo, quem, ligado, folga, naTrilha, noMar, daCorrente };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Sim = api;
})(this);
