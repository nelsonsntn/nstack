// CONTRATO DO MÓDULO: outros (núcleo puro)
// Fase 6: o mundo inteiro cabia num corpo, e há outros. A natureza revolve sem querer, num ritmo que se aprende; os outros têm vontade:
// hábitos, buscas, a mão que se dá e a que se solta. Mau não é uma coisa, é um encontro: todo contrafluxo começa igual (freia, desvia),
// e só DEPOIS segundos após a saída se sabe se tirou ou abriu algo (s.eu.pot, de MENOS a MAIS).
// - cria(antes)        estado novo; antes: o estado do final, de que só se guarda a via
// - passo(s, dt, e)    um passo · avalia(p, trato, rap)  o que um encontro fez · maos(e)  quantas mãos cabem
// O sorteio tem semente no estado (s.semente): mesma entrada, mesmo resultado.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { lim, norma, dist, achar } = no ? require('./base.js') : raiz.Base;
  const Ritornelo = no ? require('./ritornelo.js') : raiz.Ritornelo, Corrente = no ? require('./corrente.js') : raiz.Corrente;
  const Fluido = no ? require('./fluido.js') : raiz.Fluido, { F } = no ? require('./final.js') : raiz.Final;
  const O = {
    PERTO: 165, SAI: 240, MINIMO: 2.5, LONGO: 14, DEPOIS: 3.5, TOQUE: 90, CORDA: 340, FOLGA: 170, MENOS: 0.35, MAIS: 1.7,
    RAPIDO: 0.55, LENTO: 0.36, PARECIDO: 0.17, FLUXOS: 5, CHEGAM: [35, 60, 85, 110, 140], RECUSA: 8, TROCA: 2.5,
  };
  const sorte = (s) => (s.semente = (s.semente * 1103515245 + 12345) % 2147483648) / 2147483648;
  // id, x, y, velocidade, sentido, raio, ritmo
  const NATUREZA = [['v1', 2020, 60, 0.86, 1, 34, 9], ['v2', 2960, 30, 0.14, -1, 48, 13], ['v3', 2960, 640, 0.76, -1, 34, 7], ['v4', 2040, 620, 0.2, 1, 46, 11], ['v5', 2500, -90, 0.6, 1, 38, 10]];
  const CORES = [
    ['#c9a0a6', '#e3bfb8', '#a9808f', '#d8b2a0'], ['#9cc3a5', '#c2dcc0', '#77a38b', '#b5cf9a'], ['#e0b56a', '#f0d59a', '#bd8f4d', '#e8c27c'],
    ['#8fb4dc', '#bcd4ee', '#6b8fbd', '#a5c6d8'], ['#b9a0dc', '#d8c6f0', '#9079b8', '#c5a9d0'], ['#d98f78', '#efb8a0', '#b56b5a', '#e0a285'],
  ];
  const base = (id, x, y, resto) => ({ id, nome: id, cena: 5, x, y, casa: { x, y }, lados: 0, vida: 1, visivel: true, recebeu: { A: 0, B: 0 }, fase: x * 0.01, vez: 0, tique: 0, pot: 1, ...resto });
  const ehOutro = (p) => p.tipo === 'outro';
  let todos = null;

  function novoOutro(s, i) {
    const lado = i % 2 ? -1 : 1, x = 2500 + lado * 780, y = 120 + sorte(s) * 400;
    const hx = 2500 + lado * (250 + sorte(s) * 250), hy = 60 + sorte(s) * 520;
    return base('o' + (i + 1), x, y, {
      tipo: 'outro', tintas: CORES[i % 6], rap: [0.45, 0.72, 0.25, 0.55, 0.38, 0.8][i % 6], sentido: i % 2 ? 1 : -1, vx: 0, vy: 0,
      habito: { x: hx, y: hy, r: 90 + sorte(s) * 70 }, faz: 'habito', ate: 0, alheio: 0, potAlvo: 1,
    });
  }
  function cria(antes) {
    const s = {
      t: 0, cena: 4, via: (antes && antes.via) || 'aberto', fim: true, outros: true, reune: 99, par: 0, lacos: [], fios: [], contas: [], eventos: [], restos: [],
      ganhou: 0, segura: 0, passagem: 0, habito: 0, sulco: 0, preso: false, forca: 1, entregas: 0, levou: 0, liso: 0, onda: 0, giro: 0, margem: 'e',
      ...Ritornelo.novo(), ...Fluido.novo(), semente: 77, chegaram: 1, tratos: {}, depois: [],
      eu: { x: 2500, y: 330, elos: [], fila: [], ocioso: 0, olhar: [0, 1], andou: true, coesao: 1, colapso: 0, rap: 0.5, fase: 0, vx: 0, vy: 0, pot: 1, potAlvo: 1, fluxos: [], tique: 0 },
    };
    s.gente = NATUREZA.map(([id, x, y, rap, sentido, raio, ritmo]) => base(id, x, y, { tipo: 'natureza', rap, sentido, raio, ritmo, lar: { x, y }, puxa: id === 'v5' ? 1 : 0, lados: rap < 0.3 ? 6 : 0 }));
    s.gente.push({ ...novoOutro(s, 0), x: 3080, y: 330, casa: { x: 3080, y: 330 } });
    return s;
  }

  // ——— Como cada um se move ———
  function nadaOutro(s, p, dx, dy, dt) { // o corpo de um outro obedece às mesmas leis que o do ser
    const { u, v } = Fluido.leveEm(s, p, todos), m = norma(u, v) || 1, d = norma(dx, dy) || 1, g = 0.36 * Math.sin(s.t * 2.6 + p.fase0), c = Math.cos(g), z = Math.sin(g);
    const x = (dx * c - dy * z) / d, y = (dx * z + dy * c) / d, a = (x * u + y * v) / m * Math.min(1, m / 90);
    const vel = 190 * (0.55 + 0.5 * p.rap) * (0.65 + 0.35 * p.pot) * (1 + (a > 0 ? 0.6 : 0.5) * a), k = Math.min(1, dt / 0.3), leva = 0.3 * Math.min(1, 220 / m);
    p.vx += (x * vel - p.vx) * k; p.vy += (y * vel - p.vy) * k;
    const mx = p.vx + u * leva, my = p.vy + v * leva;
    p.x = lim(p.x + mx * dt, F.X0 + 40, F.X1 - 40); p.y = lim(p.y + my * dt, F.Y0 + 40, F.Y1 - 40);
    Fluido.rastro(s, dt, mx, my, p, p.id, 18);
  }
  function decide(s, p) {
    const r = sorte(s);
    p.ate = s.t + 6 + sorte(s) * 8;
    if (r < 0.4 || s.t < 12) p.faz = 'habito';
    else if (r < 0.75) {
      const l = ['eu', ...s.gente.filter((q) => ehOutro(q) && q !== p).map((q) => q.id)];
      p.faz = 'busca'; p.quem = l[Math.floor(sorte(s) * l.length)];
    } else { p.faz = 'anda'; p.ponto = { x: F.X0 + 200 + sorte(s) * 1300, y: F.Y0 + 150 + sorte(s) * 780 }; }
  }
  function vontade(s, p, dt) {
    if (p.fase0 === undefined) p.fase0 = sorte(s) * 6;
    if (s.t > p.ate) decide(s, p);
    let alvo = p.ponto;
    if (p.faz === 'habito') { // dá voltas no seu canto
      const h = p.habito, a = Math.atan2(p.y - h.y, p.x - h.x) + 0.7 * p.sentido;
      alvo = { x: h.x + Math.cos(a) * h.r, y: h.y + Math.sin(a) * h.r };
    } else if (p.faz === 'busca') { // vai até alguém e fica em volta
      const q = p.quem === 'eu' ? s.eu : achar(s.gente, p.quem);
      alvo = (dist(p, q) || 1) > 85 ? q : { x: p.x - (q.y - p.y), y: p.y + (q.x - p.x) };
    } else if (dist(p, alvo) < 40) p.ate = 0;
    nadaOutro(s, p, alvo.x - p.x, alvo.y - p.y, dt);
  }
  function natureza(s, p, dt) { // sem vontade: pulsa no seu ritmo e cede ao que a empurra
    p.peso = 0.75 + 1.5 * Math.max(0, Math.sin(s.t * 6.283 / p.ritmo)) ** 2;
    const { u, v } = Fluido.leveEm(s, p, todos), k = 0.08 + 0.14 * p.rap, a = s.t * 0.07 * p.sentido, lx = p.lar.x + Math.cos(a) * 60, ly = p.lar.y + Math.sin(a) * 60;
    const x = u * k + (lx - p.x) * 0.25, y = v * k + (ly - p.y) * 0.25;
    p.x += x * dt; p.y += y * dt;
    Fluido.rastro(s, dt, x, y, p, p.id, 34);
  }

  // ——— Mãos ———
  const maos = (e) => (e.pot < 0.62 ? 1 : e.pot < 1.35 ? 2 : 3);
  function puxam(a, b, dt) {
    const d = dist(a, b) || 1;
    if (d < O.FOLGA) return;
    const f = Math.min(70, (d - O.FOLGA) * 0.8) * dt / d, x = (b.x - a.x) * f, y = (b.y - a.y) * f;
    a.x += x; a.y += y; b.x -= x; b.y -= y;
  }
  function larga(s, p, tipo) {
    s.eu.elos = s.eu.elos.filter((id) => id !== p.id);
    p.alheio = s.t + (tipo === 'soltou' ? O.RECUSA : O.TROCA); s.eventos.push({ tipo, id: p.id });
  }
  function maoDoSer(s, p, dt) { // também com os redemoinhos sem vontade: esses nunca soltam a mão
    const eu = s.eu, d = dist(p, eu);
    if (!eu.elos.includes(p.id)) {
      if (d < O.TOQUE && s.t > (p.alheio || 0)) {
        if (eu.elos.length >= maos(eu)) larga(s, achar(s.gente, eu.elos[0]), 'troca');
        eu.elos = [...eu.elos, p.id]; p.solta = ehOutro(p) ? s.t + 8 + sorte(s) * 12 : Infinity; s.eventos.push({ tipo: 'liga', id: p.id });
      }
    } else if (d > O.CORDA) larga(s, p, 'rompe');
    else if (s.t > p.solta) { // a mão do outro também é dele
      larga(s, p, 'soltou'); p.faz = 'anda'; p.ate = s.t + 9;
      p.ponto = { x: lim(p.x + (p.x - eu.x) * 4, F.X0 + 100, F.X1 - 100), y: lim(p.y + (p.y - eu.y) * 4, F.Y0 + 100, F.Y1 - 100) };
    }
    if (eu.elos.includes(p.id)) puxam(eu, p, dt);
  }
  function entreSi(s, dt) { // os outros também se ligam uns aos outros, por um tempo
    const outros = s.gente.filter(ehOutro), livre = (p) => s.t > p.alheio && !s.lacos.some((l) => l.includes(p.id));
    outros.forEach((a, i) => outros.slice(i + 1).forEach((b) => {
      if (dist(a, b) < O.TOQUE && livre(a) && livre(b)) s.lacos.push(Object.assign([a.id, b.id], { ate: s.t + 6 + sorte(s) * 14 }));
    }));
    s.lacos = s.lacos.filter((l) => {
      const a = achar(s.gente, l[0]), b = achar(s.gente, l[1]);
      if (s.t > l.ate || dist(a, b) > O.CORDA) { a.alheio = b.alheio = s.t + O.RECUSA; return false; }
      puxam(a, b, dt); a.rap += (b.rap - a.rap) * 0.03 * dt; b.rap += (a.rap - b.rap) * 0.03 * dt;
      return true;
    });
  }
  function enlacam(s, dt) {
    s.gente.forEach((p) => maoDoSer(s, p, dt));
    while (s.eu.elos.length > maos(s.eu)) larga(s, achar(s.gente, s.eu.elos[0]), 'rompe');
    entreSi(s, dt);
  }

  // ——— Encontros ———
  // Ao rápido, cede-se; ao pesado, insiste-se; com quem tem velocidade próxima, basta estar junto. E há o que só tira: ali, o certo é sair.
  function avalia(p, r, rap) {
    if (p.puxa) return -0.42;
    const n = r.insiste + r.cede || 1, f = (v) => (Math.abs(v) < 0.25 ? 0 : v * (v > 0 ? 0.28 : 0.34));
    if (p.rap > O.RAPIDO) return f(r.cede / n - r.insiste / n);
    if (p.rap < O.LENTO) return f(r.insiste / n - r.cede / n);
    return Math.abs(rap - p.rap) < O.PARECIDO ? 0.22 : -0.2;
  }
  function resolve(s, p, r) {
    delete s.tratos[p.id];
    if (r.t < O.MINIMO) return;
    let d = avalia(p, r, s.eu.rap);
    if (d > 0) { // o mesmo encontro, repetido, já não abre
      const novo = p.novo === undefined ? 1 : p.novo;
      d *= novo * lim((O.MAIS - s.eu.potAlvo) / 0.7, 0, 1); p.novo = 0.35 * novo;
    }
    if (d < 0 || d > 0.04) s.depois.push({ em: s.t + O.DEPOIS, d, cor: (p.tintas || ['#6f9aa8'])[0], id: p.id });
  }
  function trata(s, p, dt) {
    const eu = s.eu, d = dist(p, eu), r = s.tratos[p.id], perto = d < O.PERTO;
    if (perto) s.freio = Math.min(s.freio, 0.72 + 0.28 * d / O.PERTO);
    if (!r) { if (perto) { s.tratos[p.id] = { t: 0, insiste: 0, cede: 0 }; s.eventos.push({ tipo: 'encontro', id: p.id }); } return; }
    if (perto) {
      r.t += dt;
      if (eu.ocioso > 0.3 || eu.favor > 0.12) r.cede += dt; else if (eu.favor < -0.12) r.insiste += dt;
    }
    if (d > O.SAI || r.t > O.LONGO) resolve(s, p, r);
  }
  function efeito(s, x) {
    const eu = s.eu, p = achar(s.gente, x.id), abriu = x.d > 0;
    eu.potAlvo = lim(eu.potAlvo + x.d, O.MENOS, O.MAIS);
    if (p && ehOutro(p)) p.potAlvo = lim(p.potAlvo + (abriu ? 0.12 : -0.08), 0.5, 1.5);
    if (abriu) eu.fluxos = [...eu.fluxos, { cor: x.cor, a: s.t, v: 0.8 + eu.fluxos.length * 0.25, nasceu: s.t }].slice(-O.FLUXOS);
    else { eu.fluxos = eu.fluxos.slice(0, -1); Fluido.perde(s, { id: 'eu', x: eu.x, y: eu.y }, 4, 'A'); }
    s.eventos.push({ tipo: abriu ? 'mais' : 'menos', id: 'eu' });
  }
  function encontros(s, dt) {
    const eu = s.eu;
    s.freio = 1;
    s.gente.forEach((p) => { if (p.novo < 1) p.novo = Math.min(1, p.novo + dt / 90); });
    if (eu.potAlvo > 1) eu.potAlvo -= 0.0035 * dt; // o que se abriu, sem novos encontros, assenta
    s.gente.forEach((p) => trata(s, p, dt));
    s.depois = s.depois.filter((x) => { if (s.t < x.em) return true; efeito(s, x); return false; });
    const juntos = eu.elos.map((id) => achar(s.gente, id));
    if (juntos.some((p) => ehOutro(p) && Math.abs(p.rap - eu.rap) < 0.2) && eu.potAlvo < 1) eu.potAlvo = Math.min(1, eu.potAlvo + 0.035 * dt); // bons encontros recompõem
    else if (eu.potAlvo < 0.6) eu.potAlvo += 0.006 * dt;
    [eu, ...s.gente].forEach((e) => { if (e.potAlvo) e.pot += (e.potAlvo - e.pot) * Math.min(1, dt * 0.6); });
    const alvo = juntos.length ? juntos.reduce((n, p) => n + p.rap, 0) / juntos.length : 0.5;
    eu.rap += (alvo - eu.rap) * dt * (juntos.length ? 0.35 : 0.08);
    juntos.forEach((p) => { if (ehOutro(p)) p.rap += (eu.rap - p.rap) * 0.05 * dt; });
  }

  function passo(s, dt, e) {
    const eu = s.eu, m = norma(e.dx, e.dy);
    todos = Corrente.corpos(s, false, todos);
    if (s.chegaram <= O.CHEGAM.length && s.t > O.CHEGAM[s.chegaram - 1]) { s.gente = [...s.gente, novoOutro(s, s.chegaram)]; s.chegaram += 1; }
    s.gente.forEach((p) => { p.x = p.casa.x; p.y = p.casa.y; if (ehOutro(p)) vontade(s, p, dt); else natureza(s, p, dt); });
    if (m) { eu.ocioso = 0; eu.olhar = [e.dx / m, e.dy / m]; } else eu.ocioso += dt;
    Fluido.nada(s, dt, m ? e.dx / m : 0, m ? e.dy / m : 0, 240 * (0.55 + 0.5 * eu.rap) * (0.6 + 0.4 * eu.pot) * (s.freio || 1), !m && eu.elos.length ? 0.6 : 1);
    enlacam(s, dt);
    if (!s.contempla) encontros(s, dt);
    eu.fluxos.forEach((f) => { f.a += dt * f.v * (1 + 2 * eu.rap); });
    [eu, ...s.gente].forEach((p) => {
      p.x = lim(p.x, F.X0 + 25, F.X1 - 25); p.y = lim(p.y, F.Y0 + 25, F.Y1 - 25);
      if (p.casa) p.casa = { x: p.x, y: p.y };
    });
    Ritornelo.passo(s, dt);
  }
  const api = { O, cria, passo, avalia, maos };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Outros = api;
})(this);
