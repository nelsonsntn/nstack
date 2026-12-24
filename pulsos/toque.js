// A mão. O dedo chama: o ser nada até ele. Dois toques rápidos: só contemplar (o mesmo que C).
(function (raiz) {
  'use strict';
  const TOQUE = 0.25, DUPLO = 0.38, SEGURA = 0.14;
  function cria(tela, { olhar, sair, contemplando }) {
    let dedo = null, ultimo = -9, pediu = false; const seg = () => performance.now() / 1000;
    function acorda() { if (raiz.navigator.wakeLock && document.visibilityState === 'visible') raiz.navigator.wakeLock.request('screen').catch(() => {}); } // sem isto a tela apaga enquanto se olha; se for negado, só apaga
    function primeiro() { if (pediu) return; pediu = true; acorda(); }
    tela.addEventListener('pointerdown', (e) => { if (dedo) return; dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: seg(), andou: false }; tela.setPointerCapture(e.pointerId); });
    tela.addEventListener('pointermove', (e) => { if (!dedo || dedo.id !== e.pointerId) return; dedo.x = e.clientX; dedo.y = e.clientY; if (Math.hypot(dedo.x - dedo.x0, dedo.y - dedo.y0) > 14) dedo.andou = true; });
    tela.addEventListener('pointerup', (e) => {
      if (!dedo || dedo.id !== e.pointerId) return; const curto = !dedo.andou && seg() - dedo.t < TOQUE; dedo = null; primeiro(); if (!curto) return;
      if (seg() - ultimo < DUPLO) { ultimo = -9; olhar(); } else ultimo = seg();
    });
    tela.addEventListener('pointercancel', () => { dedo = null; });
    document.addEventListener('visibilitychange', () => { dedo = null; if (pediu) acorda(); });
    return {
      dedo() { if (!dedo || !(dedo.andou || seg() - dedo.t > SEGURA)) return null; if (contemplando()) { if (!dedo.andou && seg() - dedo.t < 0.5) return null; sair(); } return dedo; },
    };
  }
  const api = { cria }; if (typeof module !== 'undefined') module.exports = api; else raiz.Toque = api;
})(this);
