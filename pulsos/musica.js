// A música não está escrita: é o fluido que a toca. Algumas boias invisíveis são levadas pela corrente, e cada uma soa a cada meia volta que dá.
// Redemoinho rápido, notas apressadas; lento, notas longas; o que gira regular vira refrão, o que se desfaz vira pausa. O caos troca o chão de lugar.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', Flu = no ? require('./fluido.js') : raiz.Flu, { F } = no ? require('./final.js') : raiz.Final;
  const NOTAS = [130.8, 146.8, 164.8, 196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3], CHAO = [[110, 164.8, 220], [130.8, 196, 261.6]];
  const lim = (n, a, b) => Math.max(a, Math.min(b, n)), VOLTA = Math.PI, ESPERA = 0.35;
  const cria = () => ({ boias: [], polo: 0, desde: 0, casa: '', vel: 0, t: 0 });
  const caixa = (s) => (s.fim ? [F.X0, F.X1, F.Y0, F.Y1] : [s.cena * 1000, s.cena * 1000 + 1000, 0, 640]);
  function nasce(s, vivos, sorte) { // perto de algo que gira
    const p = vivos[Math.floor(sorte() * vivos.length)], a = sorte() * 6.283, r = 45 + sorte() * 85;
    return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, giro: sorte() * 2, rumo: null, t: 0, dura: 10 + sorte() * 10, calada: 0 };
  }
  function passo(m, s, dt, sorte = Math.random) { // devolve as notas deste instante
    const casa = `${s.cena}${s.fim}${s.outros}`; if (casa !== m.casa) { m.casa = casa; m.boias = []; }
    m.t += dt; if (m.t - m.desde > 8 && (m.polo ? s.caos[0] < -4 : s.caos[0] > 4)) { m.polo = 1 - m.polo; m.desde = m.t; }
    const vivos = Flu.corpos(s), [x0, x1, y0, y1] = caixa(s), notas = []; let soma = 0; while (m.boias.length < (s.fim ? 8 : 3 + s.cena)) m.boias.push(nasce(s, vivos, sorte));
    m.boias.forEach((b, i) => {
      const [u, v] = Flu.campo(s, vivos, b.x, b.y), vel = Math.hypot(u, v), rumo = Math.atan2(v, u); soma += vel; b.x += u * dt; b.y += v * dt; b.t += dt; b.calada += dt;
      if (b.rumo !== null) { let d = rumo - b.rumo; d -= Math.round(d / 6.2832) * 6.2832; b.giro += d; } b.rumo = rumo;
      if (Math.abs(b.giro) >= VOLTA && b.calada > ESPERA) {
        b.giro = 0; b.calada = 0; const alto = 1 - lim((b.y - y0) / (y1 - y0), 0, 1), forte = Math.min(1, vel / 200);
        notas.push({ f: NOTAS[Math.round(alto * (NOTAS.length - 1))], lado: lim((b.x - x0) / (x1 - x0) * 2 - 1, -1, 1) * 0.8, vol: 0.035 + 0.05 * forte, dura: 3.6 - 2.4 * forte, forte });
      }
      if (b.t > b.dura || b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) m.boias[i] = nasce(s, vivos, sorte);
    });
    m.vel += (soma / m.boias.length - m.vel) * Math.min(1, dt * 0.8); return notas;
  }
  const api = { cria, passo, NOTAS, CHAO }; if (no) module.exports = api; else raiz.Mus = api;
})(this);
