// CONTRATO DO MÓDULO: toque
// A mão. O dedo (ou o ponteiro) chama: o ser nada até ele. Dois toques rápidos: só contemplar, o mesmo que C.
// - cria(tela, {olhar, sair, contemplando}) → { dedo() }  {x, y} de onde se chama, ou null
(function (raiz) {
  'use strict';
  const TOQUE = 0.25, DUPLO = 0.38, SEGURA = 0.14, DESPERTA = 0.5, TREMOR = 14; // segundos; pontos de tela
  const seg = () => performance.now() / 1000;
  function cria(tela, { olhar, sair, contemplando }) {
    let dedo = null, ultimo = -9, pediu = false;
    function acorda() { // sem isto a tela apaga enquanto se olha; se for negado, só apaga
      if (raiz.navigator.wakeLock && document.visibilityState === 'visible') raiz.navigator.wakeLock.request('screen').catch(() => {});
    }
    tela.addEventListener('pointerdown', (e) => {
      if (dedo) return;
      dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: seg(), andou: false };
      tela.setPointerCapture(e.pointerId);
    });
    tela.addEventListener('pointermove', (e) => {
      if (!dedo || dedo.id !== e.pointerId) return;
      dedo.x = e.clientX; dedo.y = e.clientY;
      if (Math.hypot(dedo.x - dedo.x0, dedo.y - dedo.y0) > TREMOR) dedo.andou = true;
    });
    tela.addEventListener('pointerup', (e) => {
      if (!dedo || dedo.id !== e.pointerId) return;
      const curto = !dedo.andou && seg() - dedo.t < TOQUE;
      dedo = null;
      if (!pediu) { pediu = true; acorda(); }
      if (!curto) return;
      if (seg() - ultimo < DUPLO) { ultimo = -9; olhar(); } else ultimo = seg();
    });
    tela.addEventListener('pointercancel', () => { dedo = null; });
    document.addEventListener('visibilitychange', () => { dedo = null; if (pediu) acorda(); });
    return {
      dedo() {
        if (!dedo || !(dedo.andou || seg() - dedo.t > SEGURA)) return null;
        if (contemplando()) { if (!dedo.andou && seg() - dedo.t < DESPERTA) return null; sair(); }
        return dedo;
      },
    };
  }
  raiz.Toque = { cria };
})(this);
