// CONTRATO DO MÓDULO: musica (núcleo puro)
// A música não está escrita: é o fluido que a toca. Boias invisíveis são levadas pela corrente, e cada uma soa a cada meia volta.
// Redemoinho rápido, notas apressadas; lento, notas longas; o que gira regular vira refrão, o que se desfaz vira pausa. O caos troca o acorde grave.
// - cria()                      estado da música · passo(m, s, dt, sorte)  as notas deste instante [{f, lado, vol, dura, forte}]
// - NOTAS, CHAO                 a escala e os dois acordes · sorte: função 0..1 (Math.random; nos testes, com semente)
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { lim, norma } = no ? require('./base.js') : raiz.Base;
  const Corrente = no ? require('./corrente.js') : raiz.Corrente, { F } = no ? require('./final.js') : raiz.Final;
  const NOTAS = [130.8, 146.8, 164.8, 196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3], CHAO = [[110, 164.8, 220], [130.8, 196, 261.6]];
  const VOLTA = Math.PI, ESPERA = 0.35, TROCA = 8;
  const cria = () => ({ boias: [], polo: 0, desde: 0, casa: '', vel: 0, t: 0 });
  const caixa = (s) => (s.fim ? [F.X0, F.X1, F.Y0, F.Y1] : [s.cena * 1000, s.cena * 1000 + 1000, 0, 640]);
  let vivos = null;

  function nasce(sorte) { // perto de algo que gira
    const i = Math.floor(sorte() * vivos.n), a = sorte() * 6.283, r = 45 + sorte() * 85;
    return { x: vivos.x[i] + Math.cos(a) * r, y: vivos.y[i] + Math.sin(a) * r, giro: sorte() * 2, rumo: null, t: 0, dura: 10 + sorte() * 10, calada: 0 };
  }
  function passo(m, s, dt, sorte = Math.random) {
    const casa = `${s.cena}${s.fim}${s.outros}`, notas = [], [x0, x1, y0, y1] = caixa(s);
    if (casa !== m.casa) { m.casa = casa; m.boias = []; }
    m.t += dt;
    if (m.t - m.desde > TROCA && (m.polo ? s.caos[0] < -4 : s.caos[0] > 4)) { m.polo = 1 - m.polo; m.desde = m.t; }
    vivos = Corrente.corpos(s, false, vivos);
    while (m.boias.length < (s.fim ? 8 : 3 + s.cena)) m.boias.push(nasce(sorte));
    let soma = 0;
    m.boias.forEach((b, i) => {
      const { u, v } = Corrente.em(s, vivos, b.x, b.y), vel = norma(u, v), rumo = Math.atan2(v, u);
      soma += vel; b.x += u * dt; b.y += v * dt; b.t += dt; b.calada += dt;
      if (b.rumo !== null) { const d = rumo - b.rumo; b.giro += d - Math.round(d / 6.2832) * 6.2832; }
      b.rumo = rumo;
      if (Math.abs(b.giro) >= VOLTA && b.calada > ESPERA) {
        const alto = 1 - lim((b.y - y0) / (y1 - y0), 0, 1), forte = Math.min(1, vel / 200);
        b.giro = 0; b.calada = 0;
        notas.push({ f: NOTAS[Math.round(alto * (NOTAS.length - 1))], lado: lim((b.x - x0) / (x1 - x0) * 2 - 1, -1, 1) * 0.8, vol: 0.035 + 0.05 * forte, dura: 3.6 - 2.4 * forte, forte });
      }
      if (b.t > b.dura || b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) m.boias[i] = nasce(sorte);
    });
    m.vel += (soma / m.boias.length - m.vel) * Math.min(1, dt * 0.8);
    return notas;
  }
  const api = { cria, passo, NOTAS, CHAO };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Musica = api;
})(this);
