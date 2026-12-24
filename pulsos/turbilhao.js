// O espaço como matéria: pinceladas arrastadas pelos turbilhões que cada forma (e você) faz à sua volta.
const criaTurbilhao = () => {
  const N = 900, N_FINAL = 1250, PONTOS = 16;
  const TINTAS = [['#2f5d7c', '#c7a27a', '#46708a', '#31465e'], ['#5a4a78', '#2f5d7c', '#b98a6a', '#3b3f63'], ['#9a7440', '#7a5238', '#3d5a6b', '#5b4630'], ['#2a5566', '#4a4380', '#6e7fa0', '#22384a'], ['#2f5d7c', '#a5682f', '#4b4272', '#3a5a55'], ['#46708a', '#a5682f', '#5a4a78', '#8f8a6a']];
  const OURADAS = ['#d9a94e', '#c7834a', '#8fb7cf', '#e0c489'];
  let pinceis = [], olhar = 0; // olhar: 0 agindo … 1 só contemplando; a pintura toma a tela
  const quadro = (s) => { // o fluido vai até a borda da tela, seja qual for o feitio dela
    const [a, b, c, d] = s.fim ? [Final.F.X0 - 60, Final.F.X1 + 60, Final.F.Y0 - 110, Final.F.Y1 + 110] : [s.cena * 1000 - 40, s.cena * 1000 + 1040, -90, 730], larg = s.fim ? Final.F.X1 - Final.F.X0 : 1000, feitio = Math.max(innerWidth, innerHeight) / Math.min(innerWidth, innerHeight), m = Math.max(0, (larg * 0.64 * feitio - larg) / 2); return [a - m - (!s.fim && s.passagem > 0 ? 1000 : 0), b + m, c, d]; // na travessia, o lugar que fica para trás ainda corre
  };
  function naRaia(s) { // perto de um dos giros do hábito: dois fluxos que viram três
    const u = Flu.eixo(s), m = Flu.P.MEIA, H = Flu.P.ALTURA, S = [2500 - u.x * m, 320 - u.y * m], h = [2500 + u.x * m, 320 + u.y * m], n = [2500 + u.y * H, 320 - u.x * H];
    const [a, b] = Math.random() < s.tres * 0.66 ? (Math.random() < 0.5 ? [h, n] : [n, S]) : [S, h], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, k = L * (Math.random() * 1.2 - 0.1), r = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * (30 + 90 * s.sulco));
    return { x: a[0] + tx * k - ty * r, y: a[1] + ty * k + tx * r, cor: OURADAS[Math.floor(Math.random() * 4)], forte: 1 };
  }
  const AGUAS = { A: ['#3f86ad', '#5a9cc0', '#2f6d94'], B: ['#b5782c', '#c98f45', '#96612a'] };
  function noLeito(s) { // na água que o desejo abriu, pinceladas da cor dele
    const l = s.leitos[Math.floor(Math.random() * s.leitos.length)], k = l.L * (0.08 + 0.7 * Math.random()), r = (Math.random() + Math.random() - 1) * 34, t = AGUAS[l.cor] || AGUAS.A;
    return Math.random() > l.h ? {} : { x: l.x + l.tx * k - l.ty * r, y: l.y + l.ty * k + l.tx * r, cor: t[Math.floor(Math.random() * 3)], dura: 1.2 + Math.random() * 1.6 };
  }
  function noEnlace(s) { // o fluxo comum das coisas ligadas
    const l = s.enlaces[Math.floor(Math.random() * s.enlaces.length)], k = l.L * (Math.random() * 1.3 - 0.15), r = (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 46); return Math.random() > l.h ? {} : { x: l.x + l.tx * k - l.ty * r, y: l.y + l.ty * k + l.tx * r, forte: 1 };
  }
  const nasce = (q, s) => ({ ...solto(q, s), ...(s.enlaces.length && Math.random() < Math.min(0.35, 0.12 * s.enlaces.length) ? noEnlace(s) : s.leitos.length && Math.random() < Math.min(0.22, 0.07 * s.leitos.length) ? noLeito(s) : !s.fim && s.cena === 2 && Math.random() < 0.5 * s.sulco ? naRaia(s) : s.trechos.length && Math.random() < Math.min(0.4, s.trechos.length * 0.02) ? noFluxo(s) : {}) });
  const noFluxo = (s) => { const { a, b, t, n } = s.trechos[Math.floor(Math.random() * s.trechos.length)], f = Math.random(), r = (Math.random() - 0.5) * 80; return Math.random() > 0.3 + n ? {} : { x: a.x + (b.x - a.x) * f - t[1] * r, y: a.y + (b.y - a.y) * f + t[0] * r, cor: OURADAS[Math.floor(Math.random() * 4)], forte: 1 }; };
  const solto = (q, s) => { const [a, b, c, d] = q, t = s.fim ? TINTAS[Math.floor(Math.random() * 6)] : TINTAS[s.cena]; return { x: a + Math.random() * (b - a), y: c + Math.random() * (d - c), h: [], t: 0, dura: 2.5 + Math.random() * 5, cor: t[Math.floor(Math.random() * t.length)], l: (s.fim ? 2.5 : 1.5) + Math.random() * (s.fim ? 9 : 6), k: 0 }; };
  function passo(s, dt, leve = 1) { // leve: numa máquina lenta, menos pinceladas
    const q = quadro(s), vivos = Flu.corpos(s);
    olhar += ((s.contempla || s.eu.ocioso > 3 ? 1 : 0) - olhar) * dt * (s.contempla ? 0.8 : 0.35); const alvo = Math.round((s.fim ? N_FINAL : N) * leve); if (pinceis.length > alvo) pinceis.length = alvo;
    while (pinceis.length < alvo) { const p = nasce(q, s); p.t = Math.random() * p.dura; pinceis.push(p); }
    pinceis.forEach((p, i) => {
      p.t += dt; if (p.t > p.dura || p.x < q[0] || p.x > q[1] || p.y < q[2] || p.y > q[3]) { pinceis[i] = nasce(q, s); return; }
      const [u, v] = Flu.campo(s, vivos, p.x, p.y); p.x += u * dt; p.y += v * dt; if (p.k++ % 5 === 0) { p.h.push([p.x, p.y]); if (p.h.length > PONTOS) p.h.shift(); }
    });
  }
  function desenha(g) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    pinceis.forEach((p) => { if (p.h.length < 2) return; g.globalAlpha = (p.forte ? 0.8 : 0.45 + 0.35 * olhar) * Math.sin(Math.PI * Math.min(1, p.t / p.dura)); g.strokeStyle = p.cor; g.lineWidth = p.l * (1 + 0.8 * olhar); g.beginPath(); g.moveTo(...p.h[0]); p.h.slice(1).forEach(([x, y], i) => { const [a, b] = p.h[i]; g.quadraticCurveTo(a, b, (a + x) / 2, (b + y) / 2); }); g.quadraticCurveTo(...p.h[p.h.length - 1], p.x, p.y); g.stroke(); });
    g.globalAlpha = 1;
  }
  return { passo, desenha };
};
