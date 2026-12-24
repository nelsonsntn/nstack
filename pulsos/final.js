// O final aberto: todos os lugares se juntam. Só existe a velocidade, de 0 (quase parado) a 1 (quase caos).
// Dar a mão mistura a sua velocidade com a do outro, e você leva a mistura adiante. Não há fim nem estado certo.
(function (raiz) {
  'use strict';
  const Rit = typeof module !== 'undefined' ? require('./ritornelo.js') : raiz.Rit;
  const Flu = typeof module !== 'undefined' ? require('./fluido.js') : raiz.Flu;
  const F = { X0: 1650, X1: 3350, Y0: -224, Y1: 864, ESPERA: 0.3, DESPERTA: 45, REUNE: 4, ESCALA: 0.45, TOQUE: 95, CORDA: 600,
    RECEBE: 0.7, PASSA: 0.6, DERIVA: 0.006, VIZINHO: 0.04, LACO: 0.12, PARECIDO: 0.2, SEPARA: 0.5, SEGURA: 2, DIFERE: 5, ACERTA: 10, LACOS: 14, MAX: 28, SOME: 0.97, DURO: 0.03 };
  const CENTROS = [[1990, 40], [2500, 0], [3010, 40], [2060, 610], [2940, 610]];
  const FORMAS = [0, 3, 4, 5, 6, 7];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), lim = (n, a, b) => Math.max(a, Math.min(b, n));
  const media = (l) => l.reduce((n, v) => n + v, 0) / l.length;

  // Cada caminho deixa lugares em velocidades diferentes: o hábito e o que anda sozinho ficam lentos; o que foi largado, rápido.
  function comeco(s, p) {
    if (p.tipo === 'nucleo') return 0.86;
    const sozinho = s.gente.some((q) => q.cena === 4 && q.tipo === 'ponte');
    return [0.5, 0.36, s.via === 'liso' ? 0.05 : 0.3, 0.8, s.via === 'liso' ? 0.3 : sozinho ? 0.08 : 0.14][p.cena] + (p.nome.charCodeAt(0) % 5) * 0.01;
  }
  function abre(s) {
    s.fim = true; s.reune = 0; s.lacos = []; s.par = 0; s.contas = []; s.habito = 0; s.preso = false; s.nascidos = 0; s.pulso = 0;
    s.eu.elos = []; s.eu.fila = []; s.eu.coesao = 1; s.eu.colapso = 0; s.eu.x = 2500; s.eu.y = 320; s.eu.vx = s.eu.vy = 0; s.eu.ocioso = 0; s.eu.de = { x: 2500, y: 320 }; s.perdidas = []; s.esteira = []; s.sulco = 0; s.eu.rap = 0.5;
    Object.assign(s, Rit.novo(), { fios: [], nasceu: 0 });
    s.gente.forEach((p) => {
      const [cx, cy] = CENTROS[p.cena];
      p.rap = comeco(s, p); p.visivel = true; if (p.tipo === 'nucleo') { p.tipo = 'corpo'; p.lados = 5; }
      p.vai = { x: cx + (p.casa.x - p.cena * 1000 - 500) * F.ESCALA, y: cy + (p.casa.y - 320) * F.ESCALA }; p.de = { x: 2500 + (p.vai.x - 2500) * 0.3, y: 320 + (p.vai.y - 320) * 0.3 }; // desabrocham de dentro
    });
  }
  function junta(s, dt) {
    if (s.reune >= F.ESPERA + F.REUNE) return false;
    s.reune += dt; const k = lim((s.reune - F.ESPERA) / F.REUNE, 0, 1), q = k * k * (3 - 2 * k), entre = (a, b) => a + (b - a) * q;
    s.gente.forEach((p) => { p.casa = { x: entre(p.de.x, p.vai.x), y: entre(p.de.y, p.vai.y) }; });
    s.eu.x = entre(s.eu.de.x, 2500); s.eu.y = entre(s.eu.de.y, 320);
    if (k < 1) return true;
    // quem já vivia junto continua junto: cada fio guarda a sua distância
    s.gente.forEach((p, i) => s.gente.slice(i + 1).filter((q) => q.cena === p.cena).forEach((q) => s.fios.push([p.id, q.id, dist(p.casa, q.casa)])));
    return false;
  }
  // Turbilhão: cada coisa corre em volta das que a seguram, tanto mais quanto mais rápida, e os fios conservam as distâncias.
  function turbilhao(s, dt) {
    const por = Object.fromEntries(s.gente.map((p) => [p.id, p])), presos = [...s.fios, ...s.lacos.map((l) => [l[0], l[1], l.longe])];
    const meio = {}; presos.forEach(([a, b]) => { [[a, b], [b, a]].forEach(([m, n]) => { meio[m] = meio[m] || { x: 0, y: 0, k: 0 }; meio[m].x += por[n].casa.x; meio[m].y += por[n].casa.y; meio[m].k += 1; }); });
    const vivos = Flu.corpos(s), soma = {}; s.gente.forEach((p) => {
      const c = p.casa, m = meio[p.id], v = 8 + 70 * p.rap, gx = c.x - 2500, gy = (c.y - 320) * 1.5, gd = Math.hypot(gx, gy) || 1; let x = -gy / gd * 9, y = gx / gd * 9; // e tudo, devagar, em volta do centro
      if (m) { const dx = c.x - m.x / m.k, dy = c.y - m.y / m.k, d = Math.hypot(dx, dy) || 1, g = p.cena % 2 ? -1 : 1; x += -dy / d * v * g; y += dx / d * v * g; }
      const [u, w] = Flu.correnteEm(s, p, vivos), k = 0.12 + 0.16 * p.rap; x += u * k; y += w * k; const e = s.eu, jt = Math.exp(-dist(c, e) / 60) * 0.35; x += (e.vx || 0) * jt; y += (e.vy || 0) * jt; // o seu nado também as empurra
      // tudo arrasta tudo: o denso cede pouco, o ralo cede mais
      soma[p.id] = { x: x * dt, y: y * dt };
    });
    presos.forEach(([a, b, longe]) => { const p = por[a].casa, q = por[b].casa, d = dist(p, q) || 1, f = (d - longe) / d * 0.06; soma[a].x += (q.x - p.x) * f; soma[a].y += (q.y - p.y) * f; soma[b].x -= (q.x - p.x) * f; soma[b].y -= (q.y - p.y) * f; });
    s.gente.forEach((p, i) => s.gente.slice(i + 1).forEach((q) => { const d = dist(p.casa, q.casa) || 1; if (d > 105) return; const f = (105 - d) / d * 0.04; soma[p.id].x -= (q.casa.x - p.casa.x) * f; soma[p.id].y -= (q.casa.y - p.casa.y) * f; soma[q.id].x += (q.casa.x - p.casa.x) * f; soma[q.id].y += (q.casa.y - p.casa.y) * f; }));
    s.gente.forEach((p) => { const m = 70, d = soma[p.id]; p.casa = { x: lim(p.casa.x + d.x, F.X0 + m, F.X1 - m), y: lim(p.casa.y + d.y, F.Y0 + m, F.Y1 - m) }; p.x = p.casa.x; p.y = p.casa.y; Flu.rastro(s, dt, d.x / dt, d.y / dt, p, p.id, 34); });
    const eu = s.eu, l = eu.elos.map((id) => soma[id]).filter(Boolean); l.forEach((d) => { eu.x += d.x / l.length; eu.y += d.y / l.length; });
    if (l.length === 1 && eu.ocioso > 0.6) { const p = por[eu.elos[0]], d = dist(p, eu) || 1, v = Math.min(20 + 90 * eu.rap, d) * dt, x = -(eu.y - p.y) / d, y = (eu.x - p.x) / d; eu.x += x * v; eu.y += y * v; }
  }
  function linhas(s, dt) { // a linha muito repetida prende o que está perto; onde linhas se cruzam, algo surge
    Rit.passo(s, dt); s.nasceu += dt;
    const duras = Object.values(s.chao).filter((c) => c.n >= 5); if (duras.length) s.gente.forEach((p) => { if (duras.some((c) => dist(c, p) < 60)) p.rap = Math.max(F.DURO, p.rap - 0.03 * dt); });
    if (s.nasceu < 6 || s.gente.length >= F.MAX) return; const c = Rit.cruza(s); if (!c) return;
    c.deu = true; s.nasceu = 0; nasce(s, c, { cor: s.nascidos % 2 ? 'B' : 'A', lados: s.nascidos, rap: s.eu.rap }, []);
  }
  function move(s, dt, e) {
    const eu = s.eu, m = Math.hypot(e.dx || 0, e.dy || 0); if (!m) { eu.ocioso += dt; Flu.nada(s, dt, 0, 0, 0, eu.elos.length ? 0.5 : 1); eu.x = lim(eu.x, F.X0 + 25, F.X1 - 25); eu.y = lim(eu.y, F.Y0 + 25, F.Y1 - 25); return; }
     eu.ocioso = 0; eu.andou = true; eu.olhar = [e.dx / m, e.dy / m]; // junto do lento você pesa; junto do rápido, dispara
    Flu.nada(s, dt, e.dx / m, e.dy / m, 260 * (0.5 + eu.rap)); eu.x = lim(eu.x, F.X0 + 25, F.X1 - 25); eu.y = lim(eu.y, F.Y0 + 25, F.Y1 - 25);
  }
  function maos(s) {
    const eu = s.eu;
    s.gente.forEach((p) => {
      const d = dist(p, eu), tem = eu.elos.includes(p.id);
      if (tem && d > F.CORDA) { eu.elos = eu.elos.filter((id) => id !== p.id); s.eventos.push({ tipo: 'rompe', id: p.id }); Flu.perde(s, p, 2, p.cor); }
      if (!tem && !p.vontade && d < F.TOQUE) { eu.elos = [...eu.elos, p.id].slice(-2); s.par = 0; s.eventos.push({ tipo: 'liga', id: p.id }); }
    });
  }
  function mistura(s, dt) {
    const eu = s.eu, l = eu.elos.map((id) => s.gente.find((p) => p.id === id)), antes = eu.rap;
    if (l.length) eu.rap += (media(l.map((p) => p.rap)) - eu.rap) * F.RECEBE * dt;
    const passa = new Map(l.map((p) => [p.id, (antes - p.rap) * F.PASSA]));
    const porLugar = [0, 1, 2, 3, 4].map((c) => media(s.gente.filter((p) => p.cena === c).map((p) => p.rap)));
    s.gente.forEach((p) => {
      const amigos = s.lacos.filter((a) => a.includes(p.id)).map((a) => s.gente.find((q) => q.id === a.find((id) => id !== p.id)));
      let d = (passa.get(p.id) || 0) + (p.cena < 5 ? (porLugar[p.cena] - p.rap) * F.VIZINHO : 0);
      // sozinho, o lento endurece e o rápido se desmancha; um laço segura os dois
      d += amigos.length ? (media(amigos.map((q) => q.rap)) - p.rap) * F.LACO : (p.rap - 0.5) * F.DERIVA * (1 + 2 * Math.abs(p.rap - 0.5));
      p.novo = lim(p.rap + d * dt, p.id === '1b' ? 0.2 : F.DURO, 1);
    });
    s.gente.forEach((p) => { p.rap = p.novo; p.vida = lim(1 - Math.max(0, p.rap - 0.5) * 1.9, 0.08, p.id === '1b' ? 0.85 : 1); });
  }
  function transforma(s) { // rápido demais, a forma some; outra surge no lugar
    s.gente.filter((p) => p.rap >= F.SOME).forEach((p) => {
      const outras = FORMAS.filter((n) => n !== p.lados); p.lados = outras[Math.floor(s.t * 7 + p.x) % outras.length]; if (p.tipo === 'fonte') p.cor = p.cor === 'A' ? 'B' : 'A';
      p.rap = 0.6; s.lacos = s.lacos.filter((a) => !a.includes(p.id)); s.eventos.push({ tipo: 'muda', id: p.id }); Flu.perde(s, p, 4, p.cor);
    });
    s.lacos = s.lacos.filter((l) => { const [a, b] = l; // ao diferente, dá-se tempo de se acertar
      const p = s.gente.find((q) => q.id === a), r = s.gente.find((q) => q.id === b), fica = Math.abs(p.rap - r.rap) < F.SEPARA || s.t - (l.desde === undefined ? -99 : l.desde) < F.ACERTA; if (!fica) s.eventos.push({ tipo: 'rompe', id: a }); return fica;
    });
  }
  // Quaisquer duas coisas, seguradas juntas, passam a se segurar; quanto mais diferentes as velocidades, mais demora.
  // Se vêm de lugares diferentes e já andam parecido, nasce outra entre elas.
  function enlaca(s, dt) {
    const [a, b] = s.eu.elos.map((id) => s.gente.find((p) => p.id === id)); if (!a || !b) { s.par = 0; return; }
    const ja = s.lacos.some((l) => l.includes(a.id) && l.includes(b.id));
    if (ja) { s.par = 0; return; } const difere = Math.abs(a.rap - b.rap);
    s.par += dt; if (s.par < F.SEGURA + F.DIFERE * difere) return;
    s.par = 0; const laco = [a.id, b.id]; laco.longe = Math.max(130, dist(a, b)); laco.desde = s.t; s.lacos = [...s.lacos, laco].slice(-F.LACOS); s.eventos.push({ tipo: 'laco', id: a.id });
    if (a.cena === b.cena || difere > F.PARECIDO || s.gente.length >= F.MAX) return;
    nasce(s, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { cor: a.cor, lados: a.lados + b.lados + s.nascidos, rap: (a.rap + b.rap) / 2 }, [a, b]);
  }
  function nasce(s, onde, traco, pais) { // no lugar livre mais próximo; sem espaço, nada nasce
    const vagas = [0, 130, 200, 280].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: onde.x + Math.cos(k * 0.785 + 1.57) * r, y: onde.y + Math.sin(k * 0.785 + 1.57) * r })));
    const vaga = vagas.find((v) => v.x > F.X0 + 70 && v.x < F.X1 - 70 && v.y > F.Y0 + 70 && v.y < F.Y1 - 70 && s.gente.every((p) => dist(p, v) > 115)); if (!vaga) return;
    s.nascidos += 1; const id = 'n' + s.nascidos;
    s.gente = [...s.gente, { id, nome: 'z', cena: 5, casa: vaga, ...vaga, lados: FORMAS[traco.lados % 6], vida: 1, tipo: 'corpo', cor: traco.cor, visivel: true, recebeu: { A: 0, B: 0 }, tique: 0, vez: 0, parada: 0, primeira: null, fase: 0, rap: traco.rap }];
    pais.forEach((p) => s.fios.push([id, p.id, dist(vaga, p)])); s.eventos.push({ tipo: 'nasce', id });
  }
  function corre(s, dt) { // a corrente passa pelos laços, na velocidade de quem a manda
    s.lacos.forEach((l) => { const a = s.gente.find((p) => p.id === l[0]), b = s.gente.find((p) => p.id === l[1]); l.tique = (l.tique || 0) + dt * (0.3 + 2 * a.rap); if (l.tique > 1) { l.tique = 0; s.contas.push({ x: a.x, y: a.y, de: a.id, para: b.id, cor: a.cor, v: 60 + 300 * a.rap }); } });
    s.contas = s.contas.filter((c) => { const p = s.gente.find((q) => q.id === c.para), d = dist(c, p), a = c.v * dt; if (d <= a + 20) return false; c.x += (p.x - c.x) / d * a; c.y += (p.y - c.y) / d * a; return true; });
  }
  // A segunda revelação começa aqui: uma das formas faz o que nenhuma fez. Solta-se dos seus fios, nada contra a corrente,
  // vem até você, dá uma volta e vai embora. É a que nunca se fechava: não era falta, era vontade.
  function desperta(s, dt) {
    if (s.eu.andou && !s.contempla) s.livre = (s.livre || 0) + dt; if ((s.livre || 0) < F.DESPERTA) return; const p = s.gente.find((q) => q.id === '1b'), eu = s.eu; if (!p || s.sai) return;
    if (!p.vontade) { p.vontade = true; p.quando = s.t; p.vx = p.vy = 0; p.sentido = 1; s.fios = s.fios.filter((f) => !f.includes('1b')); s.lacos = s.lacos.filter((l) => !l.includes('1b')); eu.elos = eu.elos.filter((id) => id !== '1b'); s.eventos.push({ tipo: 'desperta', id: '1b' }); Flu.perde(s, p, 6, 'A'); }
    const t = s.t - p.quando, [u, v] = Flu.correnteEm(s, p, Flu.corpos(s)), m = Math.hypot(u, v) || 1, ex = eu.x - p.casa.x, ey = eu.y - p.casa.y, d = Math.hypot(ex, ey) || 1; let x, y;
    if (t < 4.5) { x = -u / m + ex / d * 0.35; y = -v / m + ey / d * 0.35; } // primeiro, só contra
    else if (t < 14 && !(p.deu > 6.6)) { x = d > 95 ? ex / d : -ey / d - ex / d * (95 - d) / 60; y = d > 95 ? ey / d : ex / d - ey / d * (95 - d) / 60; if (d < 125) p.deu = (p.deu || 0) + dt * 1.7; } // depois, até você, e em volta
    else { p.vai0 = p.vai0 || s.t; x = -ex / d; y = -ey / d; if (s.t - p.vai0 > 3.5) { s.sai = true; return; } }
    const n = Math.hypot(x, y) || 1, k = Math.min(1, dt / 0.35), vel = 165 + 30 * Math.sin(s.t * 2.3), g = 0.35 * Math.sin(s.t * 2.7); p.vx += ((x * Math.cos(g) - y * Math.sin(g)) / n * vel - p.vx) * k; p.vy += ((x * Math.sin(g) + y * Math.cos(g)) / n * vel - p.vy) * k; p.rap += (0.5 - p.rap) * dt;
    p.casa = { x: lim(p.casa.x + p.vx * dt, F.X0 + 60, F.X1 - 60), y: lim(p.casa.y + p.vy * dt, F.Y0 + 60, F.Y1 - 60) }; p.x = p.casa.x; p.y = p.casa.y; Flu.rastro(s, dt, p.vx, p.vy, p, p.id, 24);
  }
  function passo(s, dt, e) {
    if (junta(s, dt)) return;
    turbilhao(s, dt); desperta(s, dt); move(s, dt, e); maos(s); mistura(s, dt); transforma(s); enlaca(s, dt); corre(s, dt); linhas(s, dt);
  }
  const api = { F, abre, passo };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Final = api;
})(this);
