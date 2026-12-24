// CONTRATO DO MÓDULO: formas
// Como cada coisa se mostra: o estado se lê na consistência (contorno firme ou desmanchando), na cor e no pulso. Nada ganha rosto.
// - coisa(t, m, p) · ser(t, m, {mergulho, dedal}) · braco(t, m, x1, y1, x2, y2, tensao, cor) · fita(t, tempo, cor, x, y, raio, a0, abre, larg, alfa)
// - massa(t, tempo, x, y, r, lados, v, cor, q, giro, derrete) · contorna(t, tempo, x, y, r, lados, solto, giro, q)
// derrete: 0 a forma é sólida; 1 já é só fluido (o cheio recolhe por baixo dos fios, que são feitos dele).
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de0 = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { lim, suave, achar } = de0('../nucleo/base.js', 'Base'), { K, ligado, daCorrente } = de0('../nucleo/sim.js', 'Sim');
  const Condensado = de0('./condensado.js', 'Condensado'), Mundo = de0('./mundo.js', 'Mundo'), { COR, OURO } = Mundo;
  const NOITE = 0x14181f, CLARO = 0xf2f0e8, PEDRA = 0xd9c3b0, LADOS = [3, 0, 5, 4, 7, 6], PONTOS = 40, VOLTA = 6.2832;
  const pulsa = (p, c, forca) => 1 + forca[0] * Math.sin(p.fase + p.x) + forca[1] * Math.sin(c.pulo * 9) * Math.min(1, c.pulo * 2);

  const ruido = (i, q, tempo) => Math.sin(i * 12.9 + tempo * (5 + (i % 5)) + q) * Math.cos(i * 4.7 - tempo * (3 + (i % 3)));
  function contorna(t, tempo, x, y, r, lados, solto, giro, q) {
    t.inicia();
    for (let i = 0; i < PONTOS; i++) {
      const a = i * VOLTA / PONTOS, b = a - Math.PI / 2 + giro, R = r * Condensado.contorno(a, lados) * (solto > 0 ? 1 + solto * 0.55 * ruido(i, q, tempo) : 1);
      t.p(x + Math.cos(b) * R, y + Math.sin(b) * R);
    }
  }
  // v: consistência. Firme e cheio com 1; perto de 0, contorno solto, falho, soltando grãos.
  function massa(t, tempo, x, y, r0, lados, v, cor, q, giro = 0, derrete = 0) {
    if (derrete > 0.8) return;
    const r = r0 * (1 - 0.9 * suave(derrete, 0.2, 0.8)), solto = lim(1 - v, 0, 1);
    contorna(t, tempo, x, y, r, lados, solto, giro, q);
    t.enche(x, y, cor, 0.12 + 0.88 * v ** 1.5);
    if (v < 0.5) t.tracejada([5 + 30 * v, Math.max(0, 12 - 14 * v)], 0, 3, cor, 0.45 + 0.55 * v, true); else t.fecha(3, cor, 0.45 + 0.55 * v);
    for (let i = 0; i < solto * 12; i++) {
      const k = (tempo * (0.5 + (i % 4) * 0.13) + i * 0.37) % 1, a = i * 2.4 + q, d = r * (0.9 + 1.1 * k);
      t.bola(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.6, cor, (1 - k) * solto);
    }
  }
  function cometa(t, x, y, r, rap, fase, cor, derrete) { // a velocidade, igual em tudo: um risco que dá voltas, longo no rápido, quase um ponto no lento
    const a = fase * 1.1, l = 0.12 + 2.6 * rap, some = 1 - suave(derrete, 0, 0.5);
    for (let i = 0; i < 4; i++) { t.inicia(); t.arco(x, y, r, a - l * (i + 1) / 4, a - l * i / 4); t.traca(3.4 - i * 0.6, cor, (0.85 - i * 0.2) * some); }
  }
  // Nada corre em grãos: tudo o que passa é fio. O azul é cheio; o laranja, aberto no meio, para se distinguirem também sem a cor.
  function risca(t, cor, larg, alfa) { t.traca(larg, COR[cor] || COR.A, alfa); if (cor === 'B' && larg > 3) t.traca(larg * 0.34, 0x3a2a18, alfa * 0.85); }
  function fita(t, tempo, cor, x, y, raio, a0, abre, larg, alfa = 1) {
    t.inicia();
    for (let i = 0; i <= 8; i++) { const a = a0 + abre * i / 8, r = raio + 1.6 * Math.sin(a * 3 + tempo * 2.2 + raio); t.p(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    risca(t, cor, larg, alfa);
  }
  function orbita(t, tempo, x, y, r, cores, giro, derrete) {
    const cai = suave(derrete, 0.05, 0.6);
    if (cai >= 1) return;
    for (let i = 0; i < 6; i++) fita(t, tempo, cores[i % cores.length], x, y, (r + 13) * (1 - 0.75 * cai), i * VOLTA / 6 + giro + cai * 2.5, 0.62, 5 - 2 * cai);
  }
  function braco(t, m, x1, y1, x2, y2, tensao, cor = CLARO) {
    const f = suave(Mundo.flui(m, (x1 + x2) / 2, (y1 + y2) / 2), 0.1, 0.9);
    if (f > 0) Condensado.fio(t, x1, y1, x2, y2, cor, m.s.t, f);
    if (f >= 1) return;
    const cy = 30 * (1 - tensao) * Math.min(1, Math.hypot(x2 - x1, y2 - y1) / 200);
    t.inicia();
    for (let i = 0; i <= 10; i++) { const k = i / 10; t.p(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k + 2 * k * (1 - k) * cy); }
    if (tensao > 0.8) t.tracejada([9, 6], 0, 3.5 - 2 * tensao, cor, 1 - f); else t.traca(3.5 - 2 * tensao, cor, 1 - f);
  }
  function abre(t, x, y, r, d, eu) { // duas bordas que se afastam para quem chega, e um fio que procura
    const k = lim((210 - d) / 80, 0, 1), a = Math.atan2(eu.y - y, eu.x - x), v = 0.25 + 0.6 * k;
    t.inicia(); t.arco(x, y, r + 12, a + v, a + v + 1); t.traca(3.5, OURO, k);
    t.inicia(); t.arco(x, y, r + 12, a - v - 1, a - v); t.traca(3.5, OURO, k);
    t.inicia(); t.p(x, y); t.p(eu.x, eu.y); t.tracejada([2, 8], 0, 1.5, OURO, 0.6 * k);
  }

  // ——— As coisas sólidas. Cada uma devolve a sua base {r, lados, giro, cor}: é dela que os fios se soltam depois. ———
  function nucleo(t, s, p, v, bate, k, derrete) { // ainda não é nada: troca de forma sem parar, até algo o sustentar
    const r = (22 + 26 * v) * k * bate, n = Math.floor(s.t * (3.2 - 2.6 * v) + p.x), lados = LADOS[n % 6], cor = p.nome === 'n' ? 0xc9a6ff : 0xaeb6cc;
    massa(t, s.t, p.x, p.y, r, lados, 0.12 + 0.6 * v, cor, p.x * 0.7 + n, n, derrete);
    if (p.cena === 4) ['A', 'B'].forEach((c, j) => { for (let i = 0; i < p.recebeu[c]; i++) fita(t, s.t, c, p.x, p.y, r + 14, s.t * 1.5 + i * 3.14 + j * 1.57, 0.95, 6); });
    return { r, lados, giro: n, cor, x: p.x, y: p.y };
  }
  function matiz(v) { // do frio e apagado ao quente e claro, com a consistência
    const h = (((40 - 170 * (1 - v)) % 360) + 360) % 360, s = (12 + 20 * v) / 100, l = (42 + 36 * v) / 100, a = s * Math.min(l, 1 - l);
    const c = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return (c(0) << 16) | (c(8) << 8) | c(4);
  }
  function corpo(t, s, p, v, bate, derrete) {
    const falta = 1 - v, cor = matiz(v), r = (30 + 18 * v) * bate, cai = suave(derrete, 0.05, 0.6);
    let { x, y } = p;
    if (!s.fim && v < 0.6 && p.cena < 3) { // pende para de onde vem a corrente
      const fonte = s.gente.find((q) => q.cena === p.cena && q.tipo === 'fonte');
      if (fonte) { const f = Math.hypot(fonte.x - x, fonte.y - y); x += (fonte.x - x) / f * 16 * falta; y += (fonte.y - y) / f * 16 * falta; }
    }
    massa(t, s.t, x, y, r, p.lados, v, cor, p.x * 0.7, 0, derrete);
    if (p.cena === 4 && p.nome === 'h' && !s.fim && cai < 1) ['A', 'B'].forEach((c, j) => {
      for (let i = 0; i < K.CABE; i++) fita(t, s.t, c, x, y, 70 * (1 - 0.8 * cai), -Math.PI / 2 + (j ? -1 : 1) * (0.3 + i * 0.6) + cai * 2 - 0.2, 0.4, 8 - 3 * cai, i < p.recebeu[c] ? 1 : 0.22 * (1 - cai));
    });
    return { r, lados: p.lados, giro: 0, cor, x, y };
  }
  function solida(t, m, p, derrete) {
    const s = m.s, eu = s.eu, c = Mundo.de(m, p), bate = pulsa(p, c, [0.05, 0.14]), gira = p.fase * 0.35, daFonte = daCorrente(p);
    let b;
    if (daFonte) {
      b = { r: (p.tipo === 'fonte' ? 36 : 30) * bate, lados: 0, giro: 0, cor: PEDRA, x: p.x, y: p.y };
      massa(t, s.t, p.x, p.y, b.r, 0, 1, PEDRA, 0, 0, derrete); orbita(t, s.t, p.x, p.y, b.r, p.tipo === 'fonte' ? [p.cor] : ['A', 'B'], gira, derrete);
    } else if (p.tipo === 'ponte') {
      b = { r: 26 * bate, lados: 4, giro: p.fase * 0.3, cor: 0xe8e2f5, x: p.x, y: p.y };
      massa(t, s.t, p.x, p.y, b.r, 4, p.vida, b.cor, p.x * 0.7, b.giro, derrete);
    } else b = p.tipo === 'nucleo' ? nucleo(t, s, p, c.vida, bate, 0.2 + 0.8 * c.nasce, derrete) : corpo(t, s, p, c.vida, bate, derrete);
    cometa(t, b.x, b.y, b.r + (daFonte ? 20 : 7), p.rap, p.fase, 0xdfe5f2, derrete);
    const d = Math.hypot(eu.x - p.x, eu.y - p.y) || 1;
    if (!ligado(s, p) && s.cena === p.cena && !s.ganhou && d < 210) abre(t, b.x, b.y, b.r + (daFonte ? 8 : 0), d, eu);
    return b;
  }
  function coisa(t, m, p) {
    if (!p.visivel) return;
    const s = m.s, f = Mundo.flui(m, p.x, p.y), c = m.corpo[p.id];
    if (f < 1) { const b = solida(t, m, p, f); if (f > 0 && c) c.base = { ...(c.base || b), r: b.r }; }
    if (!(f > 0 && c && c.fios)) return;
    const r = Mundo.raioDe(p) * pulsa(p, c, [0.04, 0.12]), d = Math.hypot(s.eu.x - p.x, s.eu.y - p.y) || 1;
    Condensado.desenha(t, c.fios, p, r, { lados: daCorrente(p) ? 0 : p.lados, volta: p.x * 0.001, solto: f, base: c.base });
    if (s.fim && !p.vontade && p.tipo !== 'natureza' && !ligado(s, p) && d < 150) abre(t, p.x, p.y, r, d, s.eu);
  }

  // ——— O ser ———
  function companhia(t, s, e, R) { // o que nasceu de um choque fica com ele: correntes que o acompanham, da cor de quem as abriu
    e.fluxos.forEach((f, i) => {
      const n = suave(s.t - f.nasceu, 0, 2.5), raio = R + (10 + i * 8) * n + 3 * Math.sin(s.t * 1.3 + i);
      [0, 2.3, 4.1].forEach((d, j) => { t.inicia(); t.arco(e.x, e.y, raio, f.a + d, f.a + d + 1.1 + 0.4 * Math.sin(s.t * 0.8 + j)); t.traca(5 - j, f.cor, n * (0.9 - j * 0.2)); });
    });
  }
  function dedinho(t, s) { // no aparelho, em vez das teclas: um toque que se afasta do ser, chamando
    const f = (s.t * 0.45) % 1, n = Math.sin(f * Math.PI), x = s.eu.x + 40 + 120 * suave(f, 0.15, 0.85), y = s.eu.y;
    t.bola(x, y, 17, 0xffffff, 0.28 * n);
    t.inicia(); t.arco(x, y, 17 + 12 * f, 0, VOLTA); t.traca(2.5, 0xffffff, 0.8 * n);
  }
  function setas(t, s, x, y) { // único sinal de comando: as teclas de andar, até a primeira vez
    [[0, -1], [-1, 0], [0, 0], [1, 0]].forEach(([i, j], k) => {
      const cx = x + i * 36, cy = y + j * 36, acesa = Math.floor(s.t * 1.6) % 4 === k, a = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][k];
      t.inicia(); [[-9, -15], [9, -15], [15, -9], [15, 9], [9, 15], [-9, 15], [-15, 9], [-15, -9]].forEach(([u, v]) => t.p(cx + u, cy + v));
      t.enche(cx, cy, acesa ? 0xffffff : NOITE, 1); t.fecha(2, 0xffffff, 1);
      const [A, B, C] = [0, 2.4, -2.4].map((b) => [cx + Math.cos(a + b) * 8, cy + Math.sin(a + b) * 8]);
      t.inicia(); [A, A, B, B, C, C].forEach(([u, v]) => t.p(u, v)); t.enche(cx, cy, acesa ? NOITE : 0xffffff, 1);
    });
  }
  function ser(t, m, { mergulho = false, dedal = false } = {}) {
    const s = m.s, e = s.eu, r = 24, c = m.corpo.eu;
    if (e.colapso) { m.cacos.forEach((k) => t.bola(k.x, k.y, 4, 0xffffff, 1)); return; }
    m.cauda.forEach((k) => fita(t, s.t, k.cor, k.x, k.y, k.r, k.a, 2.1, 5, Math.min(1, k.t * 3)));
    const f = Mundo.flui(m, e.x, e.y), mo = Math.hypot(...e.olhar) || 1, anda = e.ocioso < 0.1 ? 4 : 0;
    if (f >= 1) {
      const R = r * (e.pot ? 0.55 + 0.45 * e.pot : 1);
      if (c) Condensado.desenha(t, c.fios, e, R);
      if (e.fluxos) companhia(t, s, e, R);
    } else {
      massa(t, s.t, e.x + e.olhar[0] / mo * anda, e.y + e.olhar[1] / mo * anda, r, 0, 0.15 + 0.85 * e.coesao, 0xffffff, 1, 0, f);
      cometa(t, e.x, e.y, r + 6, e.rap, e.fase, 0xffffff, f);
      if (f > 0 && c) { c.base = c.base || { r, lados: 0, giro: 0, cor: 0xffffff }; Condensado.desenha(t, c.fios, e, r, { solto: f, base: c.base }); }
      e.elos.forEach((id) => { const p = achar(s.gente, id), a = Math.atan2(p.y - e.y, p.x - e.x); t.inicia(); t.arco(e.x, e.y, 21, a - 0.35, a + 0.35); t.traca(6, 0x3c7a5a, 1); }); // na borda, no lado de quem está ligado
    }
    if (e.andou || s.t <= 0.8 || mergulho || s.contempla) return;
    if (dedal) dedinho(t, s); else setas(t, s, e.x, e.y + 78);
  }
  const api = { coisa, ser, braco, fita, risca, massa, contorna };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Formas = api;
})(this);
