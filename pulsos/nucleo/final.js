// CONTRATO DO MÓDULO: final (núcleo puro)
// O final aberto: todos os lugares se juntam. Só existe a velocidade, de 0 (quase parado) a 1 (quase caos). Não há fim nem estado certo.
// - abre(s)            transforma o estado do quinto lugar em final
// - passo(s, dt, e)    dar a mão mistura velocidades, e o ser leva a mistura adiante; quaisquer duas, seguradas juntas, se enlaçam
// - F                  constantes (a área do final também serve à fase dos outros)
// Depois de DESPERTA segundos jogados, a forma que nunca se fechava solta-se: não era falta, era vontade. Então s.sai fica true.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { lim, norma, dist, media, suave, achar } = no ? require('./base.js') : raiz.Base;
  const Ritornelo = no ? require('./ritornelo.js') : raiz.Ritornelo, Corrente = no ? require('./corrente.js') : raiz.Corrente;
  const Fluido = no ? require('./fluido.js') : raiz.Fluido;
  const F = {
    X0: 1650, X1: 3350, Y0: -224, Y1: 864, ESPERA: 0.3, DESPERTA: 45, REUNE: 4, ESCALA: 0.45, TOQUE: 95, CORDA: 600,
    RECEBE: 0.7, PASSA: 0.6, DERIVA: 0.006, VIZINHO: 0.04, LACO: 0.12, PARECIDO: 0.2, SEPARA: 0.5, SEGURA: 2, DIFERE: 5, ACERTA: 10, LACOS: 14,
    MAX: 28, SOME: 0.97, DURO: 0.03, ESPACO: 105, BORDA: 70,
  };
  const CENTROS = [[1990, 40], [2500, 0], [3010, 40], [2060, 610], [2940, 610]], FORMAS = [0, 3, 4, 5, 6, 7];
  const avisa = (s, tipo, id) => s.eventos.push({ tipo, id });
  const naArea = (p, borda) => ({ x: lim(p.x, F.X0 + borda, F.X1 - borda), y: lim(p.y, F.Y0 + borda, F.Y1 - borda) });
  let todos = null;

  // Cada caminho deixa lugares em velocidades diferentes: o hábito e o que anda sozinho ficam lentos; o que foi largado, rápido.
  function comeco(s, p) {
    if (p.tipo === 'nucleo') return 0.86;
    const liso = s.via === 'liso', sozinho = s.gente.some((q) => q.cena === 4 && q.tipo === 'ponte');
    return [0.5, 0.36, liso ? 0.05 : 0.3, 0.8, liso ? 0.3 : sozinho ? 0.08 : 0.14][p.cena] + (p.nome.charCodeAt(0) % 5) * 0.01;
  }
  function abre(s) {
    Object.assign(s, { fim: true, reune: 0, lacos: [], par: 0, contas: [], habito: 0, preso: false, nascidos: 0, perdidas: [], esteira: [], sulco: 0 }, Ritornelo.novo(), { fios: [], nasceu: 0 });
    Object.assign(s.eu, { elos: [], fila: [], coesao: 1, colapso: 0, x: 2500, y: 320, vx: 0, vy: 0, ocioso: 0, de: { x: 2500, y: 320 }, rap: 0.5 });
    s.gente.forEach((p) => {
      const [cx, cy] = CENTROS[p.cena];
      p.rap = comeco(s, p); p.visivel = true; p.perto = false;
      if (p.tipo === 'nucleo') { p.tipo = 'corpo'; p.lados = 5; }
      p.vai = { x: cx + (p.casa.x - p.cena * 1000 - 500) * F.ESCALA, y: cy + (p.casa.y - 320) * F.ESCALA };
      p.de = { x: 2500 + (p.vai.x - 2500) * 0.3, y: 320 + (p.vai.y - 320) * 0.3 }; // desabrocham de dentro
    });
  }
  function junta(s, dt) { // true enquanto os lugares ainda se juntam
    if (s.reune >= F.ESPERA + F.REUNE) return false;
    s.reune += dt;
    const k = lim((s.reune - F.ESPERA) / F.REUNE, 0, 1), q = suave(k, 0, 1), entre = (a, b) => a + (b - a) * q;
    s.gente.forEach((p) => { p.casa = { x: entre(p.de.x, p.vai.x), y: entre(p.de.y, p.vai.y) }; });
    s.eu.x = entre(s.eu.de.x, 2500); s.eu.y = entre(s.eu.de.y, 320);
    if (k < 1) return true;
    // quem já vivia junto continua junto: cada fio guarda a sua distância
    s.gente.forEach((p, i) => s.gente.slice(i + 1).forEach((q2) => { if (q2.cena === p.cena) s.fios.push([p.id, q2.id, dist(p.casa, q2.casa)]); }));
    return false;
  }

  // ——— Turbilhão: cada coisa corre em volta das que a seguram, tanto mais quanto mais rápida, e os fios conservam as distâncias. ———
  function meios(s, presos) { // o meio das que seguram cada uma
    const meio = new Map(), soma = (m, n) => {
      let k = meio.get(m);
      if (!k) { k = { x: 0, y: 0, n: 0 }; meio.set(m, k); }
      const c = achar(s.gente, n).casa;
      k.x += c.x; k.y += c.y; k.n += 1;
    };
    presos.forEach(([a, b]) => { soma(a, b); soma(b, a); });
    return meio;
  }
  function impulso(s, p, m, dt) {
    const c = p.casa, v = 8 + 70 * p.rap, gx = c.x - 2500, gy = (c.y - 320) * 1.5, gd = norma(gx, gy) || 1;
    let x = -gy / gd * 9, y = gx / gd * 9; // tudo, devagar, em volta do centro
    if (m) {
      const dx = c.x - m.x / m.n, dy = c.y - m.y / m.n, d = norma(dx, dy) || 1, g = p.cena % 2 ? -1 : 1;
      x += -dy / d * v * g; y += dx / d * v * g;
    }
    const w = Fluido.leveEm(s, p, todos), k = 0.12 + 0.16 * p.rap; // tudo arrasta tudo: o denso cede pouco, o ralo cede mais
    x += w.u * k; y += w.v * k;
    const e = s.eu, jt = Math.exp(-dist(c, e) / 60) * 0.35; // o nado do ser também as empurra
    p.ix = (x + (e.vx || 0) * jt) * dt; p.iy = (y + (e.vy || 0) * jt) * dt;
  }
  function puxa(p, q, f) { // f > 0 aproxima
    const x = (q.casa.x - p.casa.x) * f, y = (q.casa.y - p.casa.y) * f;
    p.ix += x; p.iy += y; q.ix -= x; q.iy -= y;
  }
  function turbilhao(s, dt) {
    const g = s.gente, presos = [...s.fios, ...s.lacos.map((l) => [l[0], l[1], l.longe])], meio = meios(s, presos);
    todos = Corrente.corpos(s, false, todos);
    g.forEach((p) => impulso(s, p, meio.get(p.id), dt));
    presos.forEach(([a, b, longe]) => {
      const p = achar(g, a), q = achar(g, b), d = dist(p.casa, q.casa) || 1;
      puxa(p, q, (d - longe) / d * 0.06);
    });
    for (let i = 0; i < g.length; i++) { // ninguém se amontoa
      const a = g[i].casa;
      for (let j = i + 1; j < g.length; j++) {
        const b = g[j].casa, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 > F.ESPACO * F.ESPACO) continue;
        const d = Math.sqrt(d2) || 1;
        puxa(g[i], g[j], -((F.ESPACO - d) / d * 0.04));
      }
    }
    g.forEach((p) => {
      p.casa = naArea({ x: p.casa.x + p.ix, y: p.casa.y + p.iy }, F.BORDA); p.x = p.casa.x; p.y = p.casa.y;
      Fluido.rastro(s, dt, p.ix / dt, p.iy / dt, p, p.id, 34);
    });
    acompanha(s, dt);
  }
  function acompanha(s, dt) {
    const eu = s.eu, n = eu.elos.length, l = eu.elos.map((id) => achar(s.gente, id));
    l.forEach((p) => { eu.x += p.ix / n; eu.y += p.iy / n; });
    if (n !== 1 || eu.ocioso <= 0.6) return;
    const p = l[0], d = dist(p, eu) || 1, v = Math.min(20 + 90 * eu.rap, d) * dt, x = -(eu.y - p.y) / d, y = (eu.x - p.x) / d;
    eu.x += x * v; eu.y += y * v;
  }

  // ——— O ser ———
  function move(s, dt, e) {
    const eu = s.eu, m = norma(e.dx, e.dy);
    if (m) { // junto do lento, pesa; junto do rápido, dispara
      eu.ocioso = 0; eu.andou = true; eu.olhar = [e.dx / m, e.dy / m];
      Fluido.nada(s, dt, e.dx / m, e.dy / m, 260 * (0.5 + eu.rap));
    } else { eu.ocioso += dt; Fluido.nada(s, dt, 0, 0, 0, eu.elos.length ? 0.5 : 1); }
    Object.assign(eu, naArea(eu, 25));
  }
  function maos(s) { // a mão se dá na chegada: quem foi trocado por outro só volta depois de se afastar
    const eu = s.eu;
    s.gente.forEach((p) => {
      const d = dist(p, eu), chegou = d < F.TOQUE && !p.perto;
      p.perto = d < F.TOQUE;
      if (eu.elos.includes(p.id)) {
        if (d <= F.CORDA) return;
        eu.elos = eu.elos.filter((id) => id !== p.id); avisa(s, 'rompe', p.id); Fluido.perde(s, p, 2, p.cor);
      } else if (chegou && !p.vontade) { eu.elos = [...eu.elos, p.id].slice(-2); s.par = 0; avisa(s, 'liga', p.id); }
    });
  }
  function mistura(s, dt) {
    const eu = s.eu, l = eu.elos.map((id) => achar(s.gente, id)), antes = eu.rap;
    if (l.length) eu.rap += (media(l.map((p) => p.rap)) - eu.rap) * F.RECEBE * dt;
    const soma = [0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0];
    s.gente.forEach((p) => { p.amigos = 0; p.somaAmigos = 0; if (p.cena < 5) { soma[p.cena] += p.rap; n[p.cena] += 1; } });
    s.lacos.forEach(([a, b]) => {
      const p = achar(s.gente, a), q = achar(s.gente, b);
      p.amigos += 1; p.somaAmigos += q.rap; q.amigos += 1; q.somaAmigos += p.rap;
    });
    s.gente.forEach((p) => {
      let d = (l.includes(p) ? (antes - p.rap) * F.PASSA : 0) + (p.cena < 5 ? (soma[p.cena] / n[p.cena] - p.rap) * F.VIZINHO : 0);
      // sozinho, o lento endurece e o rápido se desmancha; um laço segura os dois
      d += p.amigos ? (p.somaAmigos / p.amigos - p.rap) * F.LACO : (p.rap - 0.5) * F.DERIVA * (1 + 2 * Math.abs(p.rap - 0.5));
      p.novo = lim(p.rap + d * dt, p.id === '1b' ? 0.2 : F.DURO, 1);
    });
    s.gente.forEach((p) => { p.rap = p.novo; p.vida = lim(1 - Math.max(0, p.rap - 0.5) * 1.9, 0.08, p.id === '1b' ? 0.85 : 1); });
  }

  // ——— O que nasce, o que se enlaça, o que some ———
  function transforma(s) { // rápido demais, a forma some; outra surge no lugar
    s.gente.forEach((p) => {
      if (p.rap < F.SOME) return;
      const outras = FORMAS.filter((n) => n !== p.lados);
      p.lados = outras[Math.floor(s.t * 7 + p.x) % outras.length]; p.rap = 0.6;
      if (p.tipo === 'fonte') p.cor = p.cor === 'A' ? 'B' : 'A';
      s.lacos = s.lacos.filter((l) => !l.includes(p.id)); avisa(s, 'muda', p.id); Fluido.perde(s, p, 4, p.cor);
    });
    s.lacos = s.lacos.filter((l) => { // ao diferente, dá-se tempo de se acertar
      const p = achar(s.gente, l[0]), q = achar(s.gente, l[1]);
      if (Math.abs(p.rap - q.rap) < F.SEPARA || (l.desde !== undefined && s.t - l.desde < F.ACERTA)) return true;
      avisa(s, 'rompe', l[0]);
      return false;
    });
  }
  // Quaisquer duas coisas, seguradas juntas, passam a se segurar; quanto mais diferentes as velocidades, mais demora.
  // Se vêm de lugares diferentes e já andam parecido, nasce outra entre elas.
  function enlaca(s, dt) {
    const [a, b] = s.eu.elos.map((id) => achar(s.gente, id));
    if (!a || !b || s.lacos.some((l) => l.includes(a.id) && l.includes(b.id))) { s.par = 0; return; }
    const difere = Math.abs(a.rap - b.rap);
    s.par += dt;
    if (s.par < F.SEGURA + F.DIFERE * difere) return;
    const laco = Object.assign([a.id, b.id], { longe: Math.max(130, dist(a, b)), desde: s.t });
    s.par = 0; s.lacos = [...s.lacos, laco].slice(-F.LACOS); avisa(s, 'laco', a.id);
    if (a.cena === b.cena || difere > F.PARECIDO || s.gente.length >= F.MAX) return;
    nasce(s, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { cor: a.cor, lados: a.lados + b.lados + s.nascidos, rap: (a.rap + b.rap) / 2 }, [a, b]);
  }
  function vagaPerto(s, onde) { // o lugar livre mais próximo; sem espaço, nada nasce
    for (const r of [0, 130, 200, 280]) {
      for (let k = 0; k < 8; k++) {
        const v = { x: onde.x + Math.cos(k * 0.785 + 1.57) * r, y: onde.y + Math.sin(k * 0.785 + 1.57) * r };
        const cabe = v.x > F.X0 + F.BORDA && v.x < F.X1 - F.BORDA && v.y > F.Y0 + F.BORDA && v.y < F.Y1 - F.BORDA;
        if (cabe && s.gente.every((p) => dist(p, v) > 115)) return v;
      }
    }
    return null;
  }
  function nasce(s, onde, traco, pais) {
    const vaga = vagaPerto(s, onde);
    if (!vaga) return;
    s.nascidos += 1;
    const id = 'n' + s.nascidos;
    s.gente = [...s.gente, {
      id, nome: 'z', cena: 5, casa: vaga, x: vaga.x, y: vaga.y, lados: FORMAS[traco.lados % 6], vida: 1, tipo: 'corpo', cor: traco.cor, visivel: true,
      recebeu: { A: 0, B: 0 }, tique: 0, vez: 0, parada: 0, primeira: null, fase: 0, rap: traco.rap,
    }];
    pais.forEach((p) => s.fios.push([id, p.id, dist(vaga, p)]));
    avisa(s, 'nasce', id);
  }
  function corre(s, dt) { // a corrente passa pelos laços, na velocidade de quem a manda
    s.lacos.forEach((l) => {
      const a = achar(s.gente, l[0]);
      l.tique = (l.tique || 0) + dt * (0.3 + 2 * a.rap);
      if (l.tique <= 1) return;
      l.tique = 0; s.contas.push({ x: a.x, y: a.y, de: a.id, para: l[1], cor: a.cor, v: 60 + 300 * a.rap });
    });
    if (!s.contas.length) return;
    s.contas = s.contas.filter((c) => {
      const p = achar(s.gente, c.para), d = dist(c, p), a = c.v * dt;
      if (d <= a + 20) return false;
      c.x += (p.x - c.x) / d * a; c.y += (p.y - c.y) / d * a;
      return true;
    });
  }
  function linhas(s, dt) { // a linha muito repetida endurece o que está perto; onde linhas se cruzam, algo surge
    Ritornelo.passo(s, dt); s.nasceu += dt;
    const duras = [];
    s.chao.forEach((c) => { if (c.n >= 5) duras.push(c); });
    if (duras.length) s.gente.forEach((p) => { if (duras.some((c) => dist(c, p) < 60)) p.rap = Math.max(F.DURO, p.rap - 0.03 * dt); });
    if (s.nasceu < 6 || s.gente.length >= F.MAX) return;
    const c = Ritornelo.cruza(s);
    if (!c) return;
    c.deu = true; s.nasceu = 0;
    nasce(s, c, { cor: s.nascidos % 2 ? 'B' : 'A', lados: s.nascidos, rap: s.eu.rap }, []);
  }

  // ——— A segunda revelação: uma das formas faz o que nenhuma fez. Nada contra a corrente, vem até o ser, dá uma volta e parte. ———
  function acorda(s, p) {
    const sem = (l) => l.filter((f) => !f.includes(p.id));
    Object.assign(p, { vontade: true, quando: s.t, vx: 0, vy: 0, sentido: 1 });
    s.fios = sem(s.fios); s.lacos = sem(s.lacos); s.eu.elos = s.eu.elos.filter((id) => id !== p.id);
    avisa(s, 'desperta', p.id); Fluido.perde(s, p, 6, 'A');
  }
  function rumoDela(s, p, dt) { // null quando já partiu
    const t = s.t - p.quando, w = Fluido.leveEm(s, p, Corrente.corpos(s)), m = norma(w.u, w.v) || 1, u = w.u / m, v = w.v / m;
    const ex = s.eu.x - p.casa.x, ey = s.eu.y - p.casa.y, d = norma(ex, ey) || 1;
    if (t < 4.5) return [-u + ex / d * 0.35, -v + ey / d * 0.35]; // primeiro, só contra
    if (t < 14 && !(p.deu > 6.6)) { // depois, até o ser, e em volta
      if (d < 125) p.deu = (p.deu || 0) + dt * 1.7;
      return d > 95 ? [ex / d, ey / d] : [-ey / d - ex / d * (95 - d) / 60, ex / d - ey / d * (95 - d) / 60];
    }
    p.vai0 = p.vai0 || s.t;
    return s.t - p.vai0 > 3.5 ? null : [-ex / d, -ey / d];
  }
  function desperta(s, dt) {
    if (s.eu.andou && !s.contempla) s.livre = (s.livre || 0) + dt;
    if ((s.livre || 0) < F.DESPERTA || s.sai) return;
    const p = achar(s.gente, '1b');
    if (!p) return;
    if (!p.vontade) acorda(s, p);
    const rumo = rumoDela(s, p, dt);
    if (!rumo) { s.sai = true; return; }
    const [x, y] = rumo, n = norma(x, y) || 1, k = Math.min(1, dt / 0.35), vel = 165 + 30 * Math.sin(s.t * 2.3), g = 0.35 * Math.sin(s.t * 2.7), c = Math.cos(g), z = Math.sin(g);
    p.vx += ((x * c - y * z) / n * vel - p.vx) * k; p.vy += ((x * z + y * c) / n * vel - p.vy) * k; p.rap += (0.5 - p.rap) * dt;
    p.casa = naArea({ x: p.casa.x + p.vx * dt, y: p.casa.y + p.vy * dt }, 60); p.x = p.casa.x; p.y = p.casa.y;
    Fluido.rastro(s, dt, p.vx, p.vy, p, p.id, 24);
  }

  function passo(s, dt, e) {
    if (junta(s, dt)) return;
    turbilhao(s, dt); desperta(s, dt); move(s, dt, e); maos(s); mistura(s, dt); transforma(s); enlaca(s, dt); corre(s, dt); linhas(s, dt);
  }
  const api = { F, abre, passo };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Final = api;
})(this);
