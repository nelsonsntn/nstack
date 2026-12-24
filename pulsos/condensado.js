// O segredo do fim: as formas nunca foram sólidas. Cada uma é um fluido condensado, um redemoinho tão junto que parecia coisa.
// O lento é denso e difícil de desfazer; o rápido é ralo e se abre. Quem passa por dentro arrasta a matéria, e ela se junta de novo.
const Condensado = (() => {
  const FIOS = 36, sorte = (l) => l[Math.floor(Math.random() * l.length)];
  function cria(tintas) { return Array.from({ length: FIOS }, (_, i) => ({ a: Math.random() * 6.283, r: i < 5 ? 0.1 + i * 0.035 : Math.sqrt((i + 0.5) / FIOS), l: i < 5 ? 10 : 4.5 + Math.random() * 6.5, // miolo cheio: um centro escuro viraria pupila
    c: sorte(tintas), v: 0.7 + Math.random() * 0.6, x: 0, y: 0, vx: 0, vy: 0 })); }
  const lim = (n, a, b) => Math.max(a, Math.min(b, n)), suave = (n, a, b) => { const k = lim((n - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tinge = (de, para, k) => { const a = rgb(de), b = rgb(para); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(' ')})`; };
  function borda(a, lados, giro) { // o mesmo contorno que a tela desenha
    if (!lados) return 1; const f = 6.2832 / lados, x = a + Math.PI / 2 - giro, b = ((x % f) + f) % f - f / 2; return (lados === 3 ? 0.68 : 0.92) * Math.cos(f / 2) / Math.cos(b) * (1 / Math.cos(f / 2)) ** 0.45;
  }
  function passo(fios, p, raio, eu, dt, solto = 1) {
    const mola = 26 - 21 * p.rap, perto = Math.hypot(eu.x - p.x, eu.y - p.y) < raio + 90 && p !== eu;
    fios.forEach((f) => {
      f.a += dt * solto * f.v * (0.5 + 5.5 * p.rap) * (1.7 - f.r);
      if (perto) { const x = p.x + Math.cos(f.a) * f.r * raio + f.x, y = p.y + Math.sin(f.a) * f.r * raio + f.y, k = Math.exp(-((x - eu.x) ** 2 + (y - eu.y) ** 2) / 1500) * dt * (3 + 9 * p.rap); f.vx += (eu.vx || 0) * k; f.vy += (eu.vy || 0) * k; }
      f.vx += (-mola * f.x - 3.2 * f.vx) * dt; f.vy += (-mola * f.y - 3.2 * f.vy) * dt; f.x += f.vx * dt; f.y += f.vy * dt;
    });
  }
  // solto: 0, os fios são a própria forma, da mesma cor e tão juntos que não se veem; 1, só o redemoinho. Nada é trocado: a matéria é a mesma.
  // Primeiro surgem veios, depois o giro, depois a borda cede. A forma antiga ainda se adivinha, como uma onda parada na borda.
  function desenha(g, fios, p, raio, lados, q, solto = 1, base = null, abre = 0, alfa = 1) {
    const veio = suave(solto, 0, 0.55), cede = suave(solto, 0.25, 1), largo = raio * (1 + 0.45 * Math.max(0, p.rap - 0.35)), n = lados || 0, volta = q + (p.fase || 0) * 0.05; g.lineCap = 'round'; g.lineJoin = 'round';
    fios.forEach((f) => {
      const arco = 0.5 + 0.9 * (1 - f.r) + 0.5 * p.rap, l = f.l * (1.15 - 0.45 * p.rap * cede) * (1 - 0.35 * abre), fr = f.r + (1.02 + 0.5 * f.r - f.r) * abre, N = abre > 0 ? 16 : 4; g.beginPath(); // de perto, a curva precisa ser curva
      for (let i = 0; i <= N; i++) {
        const k = i / N, a = f.a - arco * (1 - k), onda = n ? 1 + 0.13 * f.r * Math.cos(n * (a - volta)) : 1; let r = fr * largo * onda * (1 + 0.05 * Math.sin((p.fase || 0) * 0.7 + f.a * 3));
        if (base && cede < 1) { const dentro = Math.max(0, base.r * borda(a, base.lados, base.giro) - l / 2) * f.r; r = dentro + (r - dentro) * cede; }
        g.lineTo(p.x + Math.cos(a) * r + f.x * k, p.y + Math.sin(a) * r + f.y * k);
      }
      g.globalAlpha = alfa * (0.9 - 0.45 * p.rap * f.r * cede); g.strokeStyle = base && veio < 1 ? tinge(base.cor, f.c, veio) : f.c; g.lineWidth = l; g.stroke();
    });
    g.globalAlpha = 1;
  }
  function fio(g, x1, y1, x2, y2, cor, t, k0 = 1) { // o que liga também corre: três correntes finas, trançadas
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d; g.strokeStyle = cor; g.lineCap = 'round';
    for (let j = 0; j < 3; j++) { g.globalAlpha = (0.55 - j * 0.13) * k0; g.lineWidth = 4 - j; g.setLineDash([26 + j * 9, 15]); g.lineDashOffset = -t * (34 + j * 15); g.beginPath(); for (let i = 0; i <= 12; i++) { const k = i / 12, w = Math.sin(k * 6.283 + t * 1.1 + j * 2.1) * 9 * Math.sin(k * 3.1416); g.lineTo(x1 + dx * k + nx * w, y1 + dy * k + ny * w); } g.stroke(); }
    g.setLineDash([]); g.globalAlpha = 1;
  }
  return { cria, passo, desenha, fio, suave };
})();
