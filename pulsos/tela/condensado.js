// CONTRATO DO MÓDULO: condensado
// O segredo do fim: as formas nunca foram sólidas. Cada uma é um fluido condensado, um redemoinho tão junto que parecia coisa.
// O lento é denso e difícil de desfazer; o rápido é ralo e se abre. Quem passa por dentro arrasta a matéria, e ela se junta de novo.
// - cria(tintas, sorte) → fios · tinge(fios, tintas) troca as cores aos poucos · passo(fios, p, raio, eu, dt, solto)
// - desenha(t, fios, p, raio, {lados, volta, solto, base, abre, alfa})
//     solto: 0, os fios são a própria forma, da mesma cor e tão juntos que não se veem; 1, só o redemoinho. Nada é trocado: a matéria é a mesma.
//     base: {r, lados, giro, cor} da forma antiga, que ainda se adivinha · abre: 0..1, os fios se afastam do centro (mergulho)
// - fio(t, x1, y1, x2, y2, cor, tempo, forca)  o que liga também corre: três correntes finas, trançadas
// - contorno(a, lados)  distância da borda de uma forma no ângulo a, para raio 1
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { lim, suave } = no ? require('../nucleo/base.js') : raiz.Base, { cor } = no ? require('./tinta.js') : raiz.Tinta;
  const FIOS = 36, VOLTA = 6.2832;
  const FORMA = [0, 0, 0, 3, 4, 5, 6, 7].map((n) => (n ? { f: VOLTA / n, k: (n === 3 ? 0.68 : 0.92) * Math.cos(Math.PI / n) * (1 / Math.cos(Math.PI / n)) ** 0.45 } : null));
  function contorno(a, lados) {
    const q = lados && FORMA[lados];
    if (!q) return 1;
    return q.k / Math.cos(((a % q.f) + q.f) % q.f - q.f / 2);
  }
  const cria = (tintas, sorte = Math.random) => Array.from({ length: FIOS }, (_, i) => ({
    a: sorte() * VOLTA, r: i < 5 ? 0.1 + i * 0.035 : Math.sqrt((i + 0.5) / FIOS), l: i < 5 ? 10 : 4.5 + sorte() * 6.5, // miolo cheio: um centro escuro viraria pupila
    c: cor(tintas[Math.floor(sorte() * tintas.length)]), v: 0.7 + sorte() * 0.6, x: 0, y: 0, vx: 0, vy: 0,
  }));
  const tinge = (fios, tintas, sorte = Math.random) => fios.map((f) => ({ ...f, c: cor(tintas[Math.floor(sorte() * tintas.length)]) }));
  function entre(a, b, k) { // de uma cor a outra
    const m = (d) => { const x = (a >> d) & 255; return Math.round(x + (((b >> d) & 255) - x) * k) << d; };
    return m(16) | m(8) | m(0);
  }

  function passo(fios, p, raio, eu, dt, solto = 1) {
    const mola = 26 - 21 * p.rap, longe = raio + 90, ex = eu.x - p.x, ey = eu.y - p.y, perto = p !== eu && ex * ex + ey * ey < longe * longe;
    for (const f of fios) {
      f.a += dt * solto * f.v * (0.5 + 5.5 * p.rap) * (1.7 - f.r);
      if (perto) {
        const x = Math.cos(f.a) * f.r * raio + f.x - ex, y = Math.sin(f.a) * f.r * raio + f.y - ey, k = Math.exp(-(x * x + y * y) / 1500) * dt * (3 + 9 * p.rap);
        f.vx += (eu.vx || 0) * k; f.vy += (eu.vy || 0) * k;
      }
      f.vx += (-mola * f.x - 3.2 * f.vx) * dt; f.vy += (-mola * f.y - 3.2 * f.vy) * dt; f.x += f.vx * dt; f.y += f.vy * dt;
    }
  }
  // Primeiro surgem veios, depois o giro, depois a borda cede. A forma antiga ainda se adivinha, como uma onda parada na borda.
  function desenha(t, fios, p, raio, { lados = 0, volta = 0, solto = 1, base = null, abre = 0, alfa = 1 } = {}) {
    const veio = suave(solto, 0, 0.55), cede = suave(solto, 0.25, 1), largo = raio * (1 + 0.45 * Math.max(0, p.rap - 0.35)), fase = p.fase || 0, gira = volta + fase * 0.05;
    const N = abre > 0 ? 16 : 4, firme = base && cede < 1; // de perto, a curva precisa ser curva
    for (const f of fios) {
      const arco = 0.5 + 0.9 * (1 - f.r) + 0.5 * p.rap, l = f.l * (1.15 - 0.45 * p.rap * cede) * (1 - 0.35 * abre), fr = f.r + (1.02 + 0.5 * f.r - f.r) * abre;
      const raioDele = fr * largo * (1 + 0.05 * Math.sin(fase * 0.7 + f.a * 3));
      t.inicia();
      for (let i = 0; i <= N; i++) {
        const k = i / N, a = f.a - arco * (1 - k);
        let r = lados ? raioDele * (1 + 0.13 * f.r * Math.cos(lados * (a - gira))) : raioDele;
        if (firme) { const dentro = Math.max(0, base.r * contorno(a + Math.PI / 2 - base.giro, base.lados) - l / 2) * f.r; r = dentro + (r - dentro) * cede; }
        t.p(p.x + Math.cos(a) * r + f.x * k, p.y + Math.sin(a) * r + f.y * k);
      }
      t.traca(l, base && veio < 1 ? entre(base.cor, f.c, veio) : f.c, alfa * (0.9 - 0.45 * p.rap * f.r * cede));
    }
  }
  function fio(t, x1, y1, x2, y2, tinta, tempo, forca = 1) {
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    for (let j = 0; j < 3; j++) {
      t.inicia();
      for (let i = 0; i <= 12; i++) {
        const k = i / 12, w = Math.sin(k * 6.283 + tempo * 1.1 + j * 2.1) * 9 * Math.sin(k * 3.1416);
        t.p(x1 + dx * k + nx * w, y1 + dy * k + ny * w);
      }
      t.tracejada([26 + j * 9, 15], -tempo * (34 + j * 15), 4 - j, tinta, (0.55 - j * 0.13) * forca);
    }
  }
  const api = { cria, tinge, passo, desenha, fio, contorno, entre, lim };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Condensado = api;
})(this);
