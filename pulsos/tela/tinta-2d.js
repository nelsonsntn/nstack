// CONTRATO DO MÓDULO: tinta-2d (pintor de reserva da mesma lista de traços, em canvas 2D)
// - cria(tela) → { mostra(t) }. Usado quando não há WebGL2, ou com ?tinta=2d para comparar as duas pinturas.
// Pedaços com a mesma ordem (z) são o mesmo traço: viram um caminho só, pintado de uma vez.
(function (raiz) {
  'use strict';
  const { CAMPOS, MODO } = raiz.Tinta;
  const css = (c, a) => `rgb(${c >> 16} ${(c >> 8) & 255} ${c & 255} / ${a})`;
  function matiz(d, a0, a1, c) { // o degradê passa de 0..1; os cortes viram paradas
    const cabe = (a) => Math.max(0, Math.min(1, a)), em = [0, 1, ...[0, 1].map((v) => (v - a0) / (a1 - a0)).filter((k) => k > 0 && k < 1)].sort((x, y) => x - y);
    em.forEach((k) => d.addColorStop(k, css(c, cabe(a0 + (a1 - a0) * k))));
    return d;
  }
  function curva(g, P, ini, n, modo) {
    const x = (i) => P[(ini + i) * 2], y = (i) => P[(ini + i) * 2 + 1], fim = modo & MODO.FIM;
    if (modo & MODO.INICIO) g.moveTo((x(0) + x(1)) / 2, (y(0) + y(1)) / 2); else g.moveTo(x(0), y(0));
    for (let j = modo & MODO.INICIO ? 1 : 0; j < n - 1; j++) {
      if (j === n - 2 && !fim) g.quadraticCurveTo(x(j), y(j), x(j + 1), y(j + 1));
      else g.quadraticCurveTo(x(j), y(j), (x(j) + x(j + 1)) / 2, (y(j) + y(j + 1)) / 2);
    }
  }
  function cria(tela) {
    const g = tela.getContext('2d', { alpha: false });
    function pinta(t, k) { // um traço inteiro; devolve o próximo
      const { I, P } = t, z = I[k * CAMPOS + 3], [ini, n, larg, , a0, a1, c, modo, cx, cy, teto] = I.subarray(k * CAMPOS, k * CAMPOS + CAMPOS), cheio = modo & MODO.CHEIO;
      let cor = css(c, 1), fim = k;
      if (a0 !== a1) {
        const x = P[ini * 2], y = P[ini * 2 + 1];
        cor = matiz(cheio ? g.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(x - cx, y - cy)) : g.createLinearGradient(x, y, P[(ini + n) * 2 - 2], P[(ini + n) * 2 - 1]), a0, a1, c);
      }
      g.beginPath();
      if (modo === 3 || cheio) { // fechado: os pedaços se emendam num caminho só
        let primeiro = true;
        while (fim < t.ni && I[fim * CAMPOS + 3] === z) {
          const i = I[fim * CAMPOS], m = I[fim * CAMPOS + 1];
          for (let j = primeiro ? 0 : 1; j < m - 1; j++) {
            const x = P[(i + j) * 2], y = P[(i + j) * 2 + 1], bx = (x + P[(i + j) * 2 + 2]) / 2, by = (y + P[(i + j) * 2 + 3]) / 2;
            if (primeiro) { g.moveTo(bx, by); primeiro = false; } else g.quadraticCurveTo(x, y, bx, by);
          }
          fim += 1;
        }
        g.closePath();
      } else while (fim < t.ni && I[fim * CAMPOS + 3] === z) { curva(g, P, I[fim * CAMPOS], I[fim * CAMPOS + 1], I[fim * CAMPOS + 7]); fim += 1; }
      g.globalAlpha = Math.max(0, Math.min(1, teto));
      if (cheio) { g.fillStyle = cor; g.fill(); } else { g.lineCap = modo & MODO.RETO ? 'butt' : 'round'; g.lineWidth = larg; g.strokeStyle = cor; g.stroke(); }
      return fim;
    }
    return {
      nome: '2d',
      mostra(t) {
        if (tela.width !== t.w || tela.height !== t.h) { tela.width = t.w; tela.height = t.h; }
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineJoin = 'round'; g.fillStyle = css(t.fundo, 1); g.fillRect(0, 0, t.w, t.h);
        t.grupos.forEach((q, i) => {
          const ate = i + 1 < t.grupos.length ? t.grupos[i + 1].i0 : t.ni;
          g.save();
          if (q.dis) { g.beginPath(); g.arc(q.dis.x, q.dis.y, q.dis.r, 0, 7); g.clip(); }
          g.setTransform(...q.M);
          if (q.rec) { g.beginPath(); g.rect(q.rec[0], -1e4, q.rec[1] - q.rec[0], 2e4); g.clip(); }
          for (let k = q.i0; k < ate;) k = pinta(t, k);
          g.restore();
        });
      },
    };
  }
  raiz.Tinta2D = { cria };
})(this);
