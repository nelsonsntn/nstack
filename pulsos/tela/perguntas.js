// CONTRATO DO MÓDULO: perguntas
// Na segunda travessia, depois de cada lugar, uma pergunta se forma na água e se desfaz nela. Pergunta, nunca explica; não pede resposta nem toque.
// - TEXTOS                     uma por lugar (0 a 4) e a dos outros (5). O final não tem: ele não se fecha. Para mudar um texto, basta mudar aqui.
// - cria() → { passo(s, dt, deitado), desenha(t, fundo), texto, legivel, caixa() }   deitado: o mundo aparece virado (tela em pé)
// - ligadas(busca, guarda) → ligar?   ?perguntas liga, ?perguntas=nao desliga; sem isso, vale já ter chegado a um final
// - atravessou(guarda)         anota no aparelho (só um "1") que se chegou a um final; se o navegador negar, nada acontece
// Cada ponto das letras é levado pela mesma corrente que pinta o fundo, e uma força o chama ao seu lugar. Ela cresce, e a letra se forma;
// some, e a letra vai embora na água. Só lê o jogo: com ou sem perguntas, a partida é a mesma.
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined', de0 = (arquivo, nome) => (no ? require(arquivo) : raiz[nome]);
  const { lim, suave } = de0('../nucleo/base.js', 'Base'), { K } = de0('../nucleo/sim.js', 'Sim'), { F } = de0('../nucleo/final.js', 'Final');
  const Corrente = de0('../nucleo/corrente.js', 'Corrente'), Letras = de0('./letras.js', 'Letras');
  const TEXTOS = [
    'Quem puxou quem?', 'O que você alimenta sem que tome forma?', 'Você ainda nada, ou já é levado?',
    'O que você deixou para trás ainda circula em você?', 'O que era firme?', 'O que veio contra você e depois virou caminho?',
  ];
  const OUTROS = 5, CHAVE = 'pulsos.atravessou', INICIO = 1.2, REVELA = 6.2, ANTES_DO_MERGULHO = 3.2, FICA = 9; // segundos
  const FORMA = 1.5, FILA = 1.1, DESFAZ = 2.4, PRESA = 14, SOLTA = 0.22, CADA = 4, TINTA = 0xf3eadb;
  const ALTURAS = [0.36, -0.36, 0.24, -0.24, 0.12, -0.12, 0];

  function hora(s) { // qual pergunta cabe agora, ou -1
    if (s.contempla || s.passagem > 0) return -1;
    if (s.outros) return s.eventos.some((e) => e.tipo === 'mais') ? OUTROS : -1;
    if (s.fim || !s.ganhou) return -1;
    const r = s.t - s.ganhou - s.adia, ultimo = s.cena === K.LUGARES - 1;
    return r > (ultimo ? REVELA : INICIO) && r < K.ESPERAS[s.cena] - (ultimo ? ANTES_DO_MERGULHO + 2 : 4) ? s.cena : -1;
  }
  function acaba(s, p) {
    if (s.contempla) return true;
    if (p.qual === OUTROS) return p.t > FICA;
    return s.cena !== p.qual || s.fim || (p.qual === K.LUGARES - 1 && s.t - s.ganhou - s.adia > K.ESPERAS[p.qual] - ANTES_DO_MERGULHO);
  }
  const roda = (deitado, x, y) => (deitado ? [y, -x] : [x, y]); // da tela para o mundo
  function lugar(s, b, deitado, e, cx) { // onde, acima ou abaixo, há mais água livre
    const alto = (deitado ? 1000 : 640) * e, folga = (y) => Math.min(...[s.eu, ...s.gente].filter((p) => p.visivel !== false).map((p) => {
      const dx = p.x - cx, dy = p.y - 320, [sx, sy] = deitado ? [-dy, dx] : [dx, dy];
      return Math.hypot(Math.max(0, Math.abs(sx) - b.larg / 2), Math.max(0, Math.abs(sy - y) - b.alt / 2));
    }));
    const limite = (alto - b.alt) / 2 - 14 * e;
    return ALTURAS.map((k) => lim(k * alto, -limite, limite)).reduce((a, y) => (Math.min(folga(y), 90 * e) > Math.min(folga(a), 90 * e) + 1 ? y : a));
  }

  function cria() {
    let p = null, vivos = null, feitas = new Set();
    function comeca(s, qual, deitado) {
      const e = s.fim ? (F.X1 - F.X0) / 1000 : 1, cx = s.fim ? 2500 : s.cena * K.LARG + 500, b = Letras.compoe(TEXTOS[qual], (deitado ? 560 : 800) * e, (deitado ? 25 : 22) * e);
      const y = lugar(s, b, deitado, e, cx);
      const riscos = b.tracos.map(({ letra, pontos }, i) => {
        const casa = pontos.map(([a, c]) => { const [x, z] = roda(deitado, a, c + y); return [cx + x, 320 + z]; }), w = Corrente.em(s, vivos, casa[0][0], casa[0][1]), g = i * 2.4;
        const x = -w.u * 0.7 + Math.cos(g) * 26 * e, z = -w.v * 0.7 + Math.sin(g) * 26 * e; // vem de rio acima, cada risco por si
        return { casa, vez: letra / b.letras, pontos: casa.map(([a, c]) => ({ x: a + x, y: c + z, u: 0, v: 0 })) };
      });
      p = { qual, riscos, e, t: 0, fim: 0 };
    }
    function move(s, dt) {
      const some = p.fim > 0 ? p.fim : 0;
      let n = 0;
      p.riscos.forEach((r) => {
        const firme = suave(p.t - r.vez * FILA, 0, FORMA) * (1 - suave(some - r.vez * 0.5, 0, 0.5)), k = Math.min(1, PRESA * firme * firme * dt), leva = (1 - (1 - SOLTA) * firme) * dt;
        r.pontos.forEach((q, i) => {
          if ((n + p.passos) % CADA === 0 || !p.passos) { const w = Corrente.em(s, vivos, q.x, q.y); q.u = w.u; q.v = w.v; }
          n += 1; q.x += (r.casa[i][0] - q.x) * k + q.u * leva; q.y += (r.casa[i][1] - q.y) * k + q.v * leva;
        });
      });
      p.passos += 1;
    }
    const alfa = (r) => suave(p.t - r.vez * FILA, 0, FORMA) * (1 - suave(p.fim - r.vez * 0.5, 0, DESFAZ - 0.5));
    function passo(s, dt, deitado) {
      const qual = hora(s);
      if (!p && qual >= 0 && !feitas.has(qual)) { vivos = Corrente.corpos(s, false, vivos); comeca(s, qual, deitado); p.passos = 0; feitas = new Set([...feitas, qual]); }
      if (!p) return;
      if (!p.fim && acaba(s, p)) {
        if (s.contempla) feitas = new Set([...feitas].filter((q) => q !== p.qual)); // calou-se antes da hora: pode voltar
        p.fim = dt;
      } else if (p.fim) p.fim += dt;
      p.t += dt;
      if (p.fim > DESFAZ) { p = null; return; }
      vivos = Corrente.corpos(s, false, vivos); move(s, dt);
    }
    function risca(t, r, larg, cor, a) {
      t.inicia(); r.pontos.forEach((q) => t.p(q.x, q.y)); t.traca(larg, cor, a);
    }
    function desenha(t, fundo) { // primeiro a água escura que abre lugar, depois a tinta
      if (!p) return;
      const fino = (p.qual === OUTROS ? 3.4 : 3.2) * p.e, f = p.riscos.map(alfa);
      p.riscos.forEach((r, i) => risca(t, r, fino * 5, fundo, 0.55 * f[i] * f[i]));
      p.riscos.forEach((r, i) => risca(t, r, fino * (1.5 - 0.5 * f[i]), TINTA, 0.96 * f[i]));
    }
    function caixa() {
      const l = p.riscos.flatMap((r) => r.casa), x = l.map((q) => q[0]), y = l.map((q) => q[1]);
      return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) };
    }
    return { passo, desenha, caixa, get texto() { return p ? TEXTOS[p.qual] : null; }, get legivel() { return !!p && !p.fim && p.t > FORMA + FILA; } };
  }
  function ligadas(busca, guarda) {
    const m = /[?&]perguntas(?:=([^&]*))?(?:&|$)/.exec(busca);
    if (m) return m[1] !== 'nao';
    try { return guarda.getItem(CHAVE) === '1'; } catch (e) { return false; } // sem guarda, ou negada: é sempre a primeira vez
  }
  function atravessou(guarda) { try { guarda.setItem(CHAVE, '1'); } catch (e) { /* o navegador não deixa guardar: a próxima vez será como a primeira */ } }
  const api = { TEXTOS, cria, ligadas, atravessou };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Perguntas = api;
})(this);
