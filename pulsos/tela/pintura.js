// CONTRATO DO MÓDULO: pintura
// O quadro inteiro, na ordem: margens → água → o que pisca → ligações → coisas → o que corre → o ser → fiapos.
// - pinta(t, m, {cam, mergulho, semSer, solto, dedal, tela})   semSer: o corpo é desenhado depois, pelo mergulho; solto: as mãos já não se veem
// - corFundo(m) · mostra(t, vista, m, {dedal, dpr})  câmera, mergulho e tudo o mais
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de0 = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { lim, suave, achar } = de0('../nucleo/base.js', 'Base'), { K, corda, noMar } = de0('../nucleo/sim.js', 'Sim'), { F } = de0('../nucleo/final.js', 'Final');
  const Ligacoes = de0('../nucleo/ligacoes.js', 'Ligacoes'), Mundo = de0('./mundo.js', 'Mundo'), Formas = de0('./formas.js', 'Formas'), Condensado = de0('./condensado.js', 'Condensado');
  const { COR, OURO } = Mundo, ALTO = 1440, RAIO = 24;
  const tom = (r, g, b) => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  const corFundo = ({ fundo: f }) => tom(20 + 34 * f, 24 + 14 * f, 31 - 3 * f), corMargem = ({ fundo: f }) => tom(28 + 30 * f, 33 + 12 * f, 43 - 5 * f);
  const janela = (s) => { const k = s.passagem / K.VIAGEM; return s.cena - k * k * (3 - 2 * k); };

  function margem(t, s, x, ate, cor, alfa) { // da borda firme até a onda
    t.inicia(); t.p(ate, -400); t.p(ate, -400);
    for (let y = -400; y <= 1040; y += 20) t.p(x + Math.sin(y * 0.03 + s.t * 1.3) * 7 + Math.sin(y * 0.071 - s.t) * 5, y);
    t.p(ate, 1040); t.p(ate, 1040); t.enche(ate, 320, cor, alfa);
  }
  function mar(t, m, cam, firme) { // margens firmes, caos no meio
    const s = m.s, cor = corMargem(m);
    if (s.cena < 3 && cam.x < 2600) return;
    [3, 4].forEach((c) => {
      const x = c * K.LARG;
      t.faixa(x, x + 1000, 320, ALTO, 0x0d1016, 1, 1, firme);
      margem(t, s, x + K.MAR[0], x, cor, firme); margem(t, s, x + K.MAR[1], x + 1000, cor, firme);
    });
    t.faixa(2500, 3001, 320, ALTO, cor, 1, 1, firme * lim((cam.x - 2700) / 700, 0, 1)); t.faixa(4999, 5499, 320, ALTO, cor, 1, 1, firme); // em tela comprida, a margem segue até a borda
    s.restos.forEach((r, i) => { t.bola(r.x, r.y, 60, cor, 0.55); Formas.massa(t, s.t, r.x, r.y, 9, 3 + (i % 4), 0.9, 0xdfe5f2, i, i); });
  }
  function pisca(t, m) {
    m.piscas.forEach((p) => {
      const f = Math.sin(p.t / p.dura * Math.PI);
      Formas.contorna(t, m.s.t, p.x, p.y, p.r * (0.6 + 0.5 * f), p.lados, 0.35, p.giro, p.giro); t.fecha(2, p.quente ? COR.A : 0x8a94b0, f * (p.quente ? 0.9 : 0.4));
    });
  }
  function onda(t, s) {
    const n = achar(s.gente, '2n'), r = s.onda * K.ONDA_VEL;
    if (s.cena !== 2 || !n.visivel || s.ganhou || s.solto || r > 620 || r < 1) return;
    t.inicia(); t.arco(n.x, n.y, r, 0, 6.2832); t.tracejada([26, 9, 5, 9], 0, 4, 0xc9a6ff, 0.65 * (1 - r / 640));
  }
  const LACOS = { laco: [0.1, OURO], ponte: [0.4, 0xe8e2f5] };
  function ligacoes(t, m) { // só se desenha o que está na lista de ligações, que é a mesma que move a água
    const s = m.s;
    if (s.cena === 1 && !s.ganhou) { // por onde a corrente vai sozinha
      const f = achar(s.gente, '1s'), b = achar(s.gente, '1b');
      t.inicia(); t.p(f.x, f.y); t.p(b.x, b.y); t.traca(1.5, COR.A, s.eu.elos.includes('1s') ? 0.08 : 0.4);
    }
    onda(t, s);
    Ligacoes.lista(s).forEach(([a, b, tipo]) => {
      if (tipo === 'mao' || tipo === 'caminho') return;
      const p = achar(s.gente, a), q = achar(s.gente, b), [tensao, cor] = LACOS[tipo] || [0.45];
      Formas.braco(t, m, p.x, p.y, q.x, q.y, tensao, cor);
    });
  }
  function maos(t, m) {
    const s = m.s, e = s.eu;
    e.elos.forEach((id) => {
      const p = achar(s.gente, id), d = Math.hypot(p.x - e.x, p.y - e.y);
      if (noMar(s) && p.tipo !== 'nucleo') { t.inicia(); t.p(p.x, p.y); t.p(e.x, e.y); t.traca(12, 0xffffff, 0.25); }
      Formas.braco(t, m, p.x, p.y, e.x, e.y, Math.min(1, d / (s.fim ? F.CORDA : corda(s))), p.tipo === 'nucleo' ? 0xaeb6cc : s.par > 0 ? OURO : undefined);
    });
  }
  function perdidas(t, s) { // o que se soltou e ainda insiste: um fiapo que ronda, afina e some
    s.perdidas.forEach((c) => {
      const v = c.vivo || 0, r = c.r + 13 * Math.sin(c.t * 2.3 + c.a);
      Formas.fita(t, s.t, c.cor, c.x - Math.cos(c.a) * r, c.y - Math.sin(c.a) * r, r, c.a - 0.12 - 0.3 * v, 0.12 + 0.3 * v, 1 + 2 * v, 0.6 * v);
    });
  }
  function correntes(t, m) {
    m.correntes.forEach((f) => {
      const n = f.h.length;
      if (n < 2) return;
      const ponto = (i) => {
        const [x, y] = f.h[i], [ax, ay] = f.h[Math.max(0, i - 1)], [bx, by] = f.h[Math.min(n - 1, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1;
        const o = 5 * Math.sin(i * 0.55 - m.s.t * 7 + f.q) * Math.sin(Math.PI * i / (n - 1));
        t.p(x - (by - ay) / d * o, y + (bx - ax) / d * o);
      };
      t.inicia(); for (let i = 0; i < n; i++) ponto(i); Formas.risca(t, f.c.cor, 4.5, 0.45);
      t.inicia(); for (let i = Math.floor(n * 0.45); i < n; i++) ponto(i); Formas.risca(t, f.c.cor, 7, 0.9);
    });
  }
  // Numa tela comprida sobraria mundo dos lados: ali corre só o fluido. Os outros lugares se mostram na travessia, um de cada vez.
  function escondeVizinhos(t, m, cam, meia, firme) {
    const s = m.s, pos = janela(s), x0 = pos * K.LARG, x1 = x0 + K.LARG, macio = 30 + 220 * Math.sin(Math.PI * s.passagem / K.VIAGEM);
    const lados = [[x0 + 8, -1, x0 - 1500, x0], [x1 - 8, 1, x1, x1 + 1500]].filter((_, i) => (i ? cam.x + meia > x1 : cam.x - meia < x0));
    lados.forEach(([x, d]) => [[corFundo(m), 1], [corMargem(m), firme * lim(pos - 2, 0, 1)]].forEach(([c, a]) => t.faixa(x, x + d * 1500, 320, 2440, c, 0, 1500 / macio, a)));
    lados.forEach(([, , a, b]) => { t.recorte(a, b); m.pinceis.desenha(t, a, b); });
    if (lados.length) t.recorte();
  }
  function pinta(t, m, { cam, meia, mergulho, semSer, solto, dedal }) {
    const s = m.s, some = Mundo.revelando(s) ? suave(s.t - s.ganhou, 1.5, 8) : 0, firme = 1 - 0.85 * some; // as margens também eram só corrente
    if (!s.fim && some < 1) mar(t, m, cam, firme);
    m.pinceis.desenha(t); pisca(t, m); ligacoes(t, m);
    if (!solto) maos(t, m);
    s.gente.forEach((p) => Formas.coisa(t, m, p));
    perdidas(t, s); correntes(t, m);
    if (!s.fim) escondeVizinhos(t, m, cam, meia, some < 1 ? firme : 0);
    if (!semSer) Formas.ser(t, m, { mergulho, dedal });
    m.faiscas.forEach((f) => { t.inicia(); t.p(f.x, f.y); t.p(f.x - f.vx * 0.09, f.y - f.vy * 0.09); t.traca(4, f.cor, 1 - f.t); });
  }

  function interior(t, m, e, abre, k, ro, opcoes) { // o corpo se abre: entre os fios já se vê o interior
    const cor = corFundo(m), veu = 1 - suave(k, 0.72, 0.95), [a, b, c, d, x, y] = opcoes.M;
    t.disco(e.x, e.y, RAIO);
    if (veu < 1) t.faixa(e.x - RAIO, e.x + RAIO, e.y, 2 * RAIO, cor, 1, 1, 1 - veu);
    t.inicia(); t.arco(e.x, e.y, RAIO * 1.05, 0, 6.2); t.enche(e.x, e.y, cor, abre, 1 / 0.55, -0.05 / 0.55); // cheio até 0,45 do raio, e some na borda
    t.camera([a * ro, b * ro, c * ro, d * ro, a * (e.x - 2500 * ro) + c * (e.y - 320 * ro) + x, b * (e.x - 2500 * ro) + d * (e.y - 320 * ro) + y]);
    pinta(t, m, opcoes);
    if (veu > 0) { t.inicia(); t.arco(2500, 320, 1700, 0, 6.2); t.enche(2500, 320, cor, veu, -430 / 290, 1270 / 290); } // de longe, o interior é redondo; de perto, abre-se inteiro
    t.camera(opcoes.M); t.disco();
  }
  function mostra(t, vista, m, { dedal, dpr }) {
    const w = Math.round(vista.larg * dpr), h = Math.round(vista.alt * dpr), g = vista.mergulho, dentro = (g && g.dentro) || m, fora = (g && g.fora) || m;
    const { c, k, ro } = vista.olhar(fora), z = vista.zoom(c.larg) * dpr, cam = vista.cam, meia = vista.vw() / vista.zoom(cam.larg) / 2;
    const M = vista.deitado() ? [0, z, -z, 0, w / 2 + c.y * z, h / 2 - c.x * z] : [z, 0, 0, z, w / 2 - c.x * z, h / 2 - c.y * z];
    const e = fora.s.eu, corpo = fora.corpo.eu, some = g && corpo ? suave(RAIO * z / dpr, 34, 330) : 0;
    t.comeca(w, h, corFundo(fora)); t.camera(M);
    const opcoes = { cam, meia, mergulho: !!g, dedal, M };
    pinta(t, fora, { ...opcoes, semSer: !!(g && corpo), solto: some > 0 });
    if (!g || !corpo) return;
    if (some > 0) interior(t, dentro, e, some, k, ro, opcoes);
    Condensado.desenha(t, corpo.fios, e, RAIO, { abre: some, alfa: 1 - suave(k, 0.8, 0.98) });
  }
  const api = { mostra, corFundo, RAIO };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Pintura = api;
})(this);
