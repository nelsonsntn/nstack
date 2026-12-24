// CONTRATO DO MÓDULO: fluido (núcleo puro)
// Como os corpos vivem na corrente. A favor, acelera; contra, freia; parar escorre até o atrito vencer. Ninguém nada reto nem para.
// Tudo interfere em tudo; a diferença do ser é ter vontade.
// - novo()  parte do estado que é do fluido
// - agita(s, dt)  o caos (Lorenz) que empurra as correntes, perturbado pelo nado
// - nada(s, dt, dx, dy, vel, freio)  o nado do ser · orbita(s, dt)  o corpo que já sabe o caminho (hábito feito)
// - cede(s, dt)   as formas levadas umas pelas outras · leveEm(s, p, corpos)  a corrente em p, sem a dele mesmo
// - rastro(...)   os redemoinhos que todo movimento deixa · perde/ronda  o que se solta e insiste em rondar até morrer
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { lim, norma, achar } = no ? require('./base.js') : raiz.Base;
  const Corrente = no ? require('./corrente.js') : raiz.Corrente, { P, eixo } = Corrente;
  const novo = () => ({ caos: [1, 1, 24], perdidas: [], contra: 0, tres: 0, solto: false, esteira: [], leitos: [], enlaces: [] });
  let semEu = null, todos = null; // fotografias reaproveitadas

  function agita(s, dt) {
    const [a, b, c] = s.caos, k = dt * 0.35, e = s.eu;
    s.caos = [a + k * 10 * (b - a) + (e.vx || 0) * 1e-5, b + k * (a * (28 - c) - b) + (e.vy || 0) * 1e-5, c + k * (a * b - 8 / 3 * c)];
  }

  function nada(s, dt, dx, dy, vel, freio = 1) { // dx, dy: rumo unitário, ou zero; freio: quanto a corrente o leva
    const e = s.eu, quer = dx || dy;
    semEu = Corrente.corpos(s, true, semEu);
    const { u, v } = Corrente.em(s, semEu, e.x, e.y, 'eu'), m = norma(u, v) || 1, forte = Math.min(1, m / P.FORTE);
    e.ondula = (e.ondula || 0) + dt * (2.4 + Math.abs(s.caos[0]) * 0.09);
    const g = P.ONDULA * Math.sin(e.ondula) + s.caos[0] * 0.008, c = Math.cos(g), z = Math.sin(g), rx = dx * c - dy * z, ry = dx * z + dy * c;
    const a = quer ? (rx * u + ry * v) / m : 0; // de 1, a favor, a -1, contra
    const f = 1 + forte * (a > 0 ? P.FAVOR * a : P.CONTRA * a) - forte * P.LADO * (quer ? 1 - Math.abs(a) : 0), k = Math.min(1, dt / (quer ? P.NADA : P.ATRITO));
    e.vx = (e.vx || 0) + (rx * vel * f - (e.vx || 0)) * k; e.vy = (e.vy || 0) + (ry * vel * f - (e.vy || 0)) * k;
    const leva = P.LEVA * freio * Math.min(1, 220 / m);
    let x = e.vx + u * leva, y = e.vy + v * leva;
    const anda = norma(x, y);
    if (anda < P.MINIMO) { const h = s.t * 0.9 + s.caos[1] * 0.05; x += Math.cos(h) * (P.MINIMO - anda); y += Math.sin(h) * (P.MINIMO - anda); }
    e.x += x * dt; e.y += y * dt; e.favor = a * forte;
    rastro(s, dt, x, y);
    s.contra = lim(s.contra + (quer && a * forte < -0.2 ? dt / 1.5 : -dt), 0, 1); // o esforço contra a corrente vira corrente nova
  }

  // Redemoinhos alternados, como atrás de um peixe. Os do ser e os das formas têm cada qual o seu limite.
  const QUANTOS = 24;
  function rastro(s, dt, x, y, de = s.eu, id = 'eu', raio = 14) {
    const m = norma(x, y), eu = id === 'eu';
    de.passada = (de.passada || 0) + dt * m;
    if (de.passada < (eu ? 30 : 16) || m < (eu ? 30 : 5)) return;
    de.passada = 0; de.lado = -(de.lado || 1);
    const novoRastro = {
      id, t: s.t, g: de.lado * Math.min(1.3, eu ? m / 190 : 0.25 + m / 80),
      x: de.x - x / m * raio - y / m * raio * 0.9 * de.lado, y: de.y - y / m * raio + x / m * raio * 0.9 * de.lado,
    };
    const vivos = s.esteira.filter((r) => s.t - r.t < P.DURA), meu = (r) => (r.id === 'eu') === eu;
    s.esteira = [...vivos.filter((r) => !meu(r)), ...[...vivos.filter(meu), novoRastro].slice(-QUANTOS)];
  }

  const leveEm = (s, p, corpos) => Corrente.em(s, corpos, p.x, p.y, p.id);
  function cede(s, dt) {
    todos = Corrente.corpos(s, false, todos);
    s.gente.forEach((p) => {
      if (!p.visivel || p.cena !== s.cena) return;
      const { u, v } = leveEm(s, p, todos), k = 0.17 + 0.2 * p.rap;
      let x = (p.ox || 0) + (u * k - (p.ox || 0) * 0.9) * dt, y = (p.oy || 0) + (v * k - (p.oy || 0) * 0.9) * dt;
      const m = norma(x, y);
      if (m > P.CEDE) { x *= P.CEDE / m; y *= P.CEDE / m; }
      p.ox = x; p.oy = y;
      rastro(s, dt, (p.dx || 0) / dt, (p.dy || 0) / dt, p, p.id, 34);
    });
  }

  // Com o hábito feito, o corpo contorna o que a corrente une, sejam duas coisas, sejam três. d < 0: está dentro da roda.
  function contorna(s, x, y) {
    const u = eixo(s), m = P.MEIA, S = [2500 - u.x * m, 320 - u.y * m], H = [2500 + u.x * m, 320 + u.y * m], N = [2500 + u.y * P.ALTURA, 320 - u.x * P.ALTURA];
    const lados = s.tres > 0.5 ? [[S, H], [H, N], [N, S]] : [[S, H]];
    let melhor = null, dentro = lados.length > 1;
    lados.forEach(([a, b]) => {
      const lx = b[0] - a[0], ly = b[1] - a[1], k = lim(((x - a[0]) * lx + (y - a[1]) * ly) / (lx * lx + ly * ly), 0, 1);
      const rx = x - a[0] - lx * k, ry = y - a[1] - ly * k, d = norma(rx, ry) || 1;
      if (lx * ry - ly * rx > 0) dentro = false;
      if (!melhor || d < melhor.d) melhor = { d, nx: rx / d, ny: ry / d };
    });
    return dentro ? { d: -melhor.d, nx: -melhor.nx, ny: -melhor.ny } : melhor;
  }
  function orbita(s, dt) {
    const e = s.eu, { d, nx, ny } = contorna(s, e.x, e.y), volta = P.ORBITA + 10 * Math.sin(s.t * 1.1 + s.caos[0] * 0.05);
    const r = lim((volta - d) * 1.6, -110, 110), k = Math.min(1, dt / 0.3), v = 165 * (0.92 + 0.12 * Math.sin(s.t * 0.7));
    e.vx = (e.vx || 0) + (-ny * v + nx * r - (e.vx || 0)) * k; e.vy = (e.vy || 0) + (nx * v + ny * r - (e.vy || 0)) * k;
    e.x += e.vx * dt; e.y += e.vy * dt;
    const m = norma(e.vx, e.vy) || 1;
    e.olhar = [e.vx / m, e.vy / m];
    rastro(s, dt, e.vx, e.vy); s.contra = 0;
  }

  function perde(s, onde, n, cor) {
    for (let i = 0; i < n; i++) s.perdidas.push({ id: onde.id || null, x: onde.x, y: onde.y, a: i * 6.283 / n + s.t * 3, r: 58 + (i % 3) * 9, t: 0, cor: cor || 'A' });
    s.perdidas = s.perdidas.slice(-P.MAX);
  }
  function ronda(s, dt) {
    if (!s.perdidas.length) return;
    s.perdidas = s.perdidas.filter((c) => {
      const vivo = 1 - c.t / P.MORRE;
      c.t += dt;
      if (vivo <= 0) return false;
      const p = c.id === 'eu' ? s.eu : c.id && achar(s.gente, c.id);
      if (!p && c.cx === undefined) { c.cx = c.x; c.cy = c.y; }
      const r = c.r + 13 * Math.sin(c.t * 2.3 + c.a);
      c.a += dt * (0.35 + 1.5 * vivo);
      c.x = (p ? p.x : c.cx) + Math.cos(c.a) * r; c.y = (p ? p.y : c.cy) + Math.sin(c.a) * r; c.vivo = vivo;
      return true;
    });
  }
  const api = { P, novo, agita, nada, cede, leveEm, rastro, orbita, contorna, perde, ronda };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Fluido = api;
})(this);
