// A mão e o aparelho. O dedo chama: o ser nada até ele. Inclinar o aparelho inclina a água toda, e o ser junto.
// Dois toques rápidos: só contemplar (o mesmo que C). O jeito de segurar vira o nível: a inclinação conta a partir dele.
(function (raiz) {
  'use strict';
  const rad = Math.PI / 180, MORTO = 0.09, CHEIO = 0.4, TOQUE = 0.25, DUPLO = 0.38, SEGURA = 0.14, ACOMODA = 40;
  // A gravidade vista da tela: [para a direita, para baixo, para dentro], já na orientação em que a tela está.
  function gravidade(beta, gama, angulo) {
    const b = beta * rad, c = gama * rad, d = Math.cos(b) * Math.sin(c), e = Math.sin(b), a = ((angulo % 360) + 360) % 360, [x, y] = a === 90 ? [e, -d] : a === 180 ? [-d, -e] : a === 270 ? [-e, d] : [d, e]; return [x, y, Math.cos(b) * Math.cos(c)];
  }
  const asin = (v) => Math.asin(Math.max(-1, Math.min(1, v)));
  function desvio(g, n) { let y = Math.atan2(g[1], g[2]) - Math.atan2(n[1], n[2]); y -= Math.round(y / (2 * Math.PI)) * 2 * Math.PI; return [asin(g[0]) - asin(n[0]), y]; }
  function forca([x, y]) { const m = Math.hypot(x, y); if (m < MORTO) return [0, 0]; const k = Math.min(1, (m - MORTO) / (CHEIO - MORTO)) / m; return [x * k, y * k]; } // 0 a 1

  function cria(tela, { olhar, sair, contemplando }) {
    let dedo = null, ultimo = -9, nivel = null, agora = null, pediu = false; const seg = () => performance.now() / 1000;
    const angulo = () => (screen.orientation && screen.orientation.angle) || Number(raiz.orientation) || 0, desnivela = () => { nivel = null; };
    const sente = (e) => { if (e.beta === null || e.gamma === null) return; agora = gravidade(e.beta, e.gamma, angulo()); if (!nivel) nivel = agora; };
    const escuta = () => { raiz.removeEventListener('deviceorientation', sente); raiz.addEventListener('deviceorientation', sente); }, D = raiz.DeviceOrientationEvent;
    if (D) escuta(); // onde é preciso permissão, nada chega até ela vir
    function acorda() { if (raiz.navigator.wakeLock && document.visibilityState === 'visible') raiz.navigator.wakeLock.request('screen').catch(() => {}); } // sem isto a tela apaga enquanto se olha; se for negado, só apaga
    function primeiro() { if (pediu) return; pediu = true; acorda(); if (D && D.requestPermission) D.requestPermission().then((r) => { if (r === 'granted') escuta(); }).catch(() => { pediu = false; }); } // sem permissão, fica o dedo; o próximo toque pede de novo
    tela.addEventListener('pointerdown', (e) => { if (dedo) return; dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: seg(), andou: false }; tela.setPointerCapture(e.pointerId); });
    tela.addEventListener('pointermove', (e) => { if (!dedo || dedo.id !== e.pointerId) return; dedo.x = e.clientX; dedo.y = e.clientY; if (Math.hypot(dedo.x - dedo.x0, dedo.y - dedo.y0) > 14) dedo.andou = true; });
    tela.addEventListener('pointerup', (e) => {
      if (!dedo || dedo.id !== e.pointerId) return; const curto = !dedo.andou && seg() - dedo.t < TOQUE; dedo = null; primeiro(); if (!curto) return;
      if (seg() - ultimo < DUPLO) { ultimo = -9; olhar(); } else ultimo = seg();
    });
    tela.addEventListener('pointercancel', () => { dedo = null; });
    raiz.addEventListener('orientationchange', desnivela); document.addEventListener('visibilitychange', () => { desnivela(); dedo = null; if (pediu) acorda(); });
    return {
      dedo() { if (!dedo || !(dedo.andou || seg() - dedo.t > SEGURA)) return null; if (contemplando()) { if (!dedo.andou && seg() - dedo.t < 0.5) return null; sair(); } return dedo; },
      inclina(dt) { if (!agora || !nivel) return [0, 0]; const k = Math.min(1, dt / ACOMODA); nivel = nivel.map((v, i) => v + (agora[i] - v) * k); return forca(desvio(agora, nivel)); },
    };
  }
  const api = { cria, gravidade, desvio, forca }; if (typeof module !== 'undefined') module.exports = api; else raiz.Toque = api;
})(this);
