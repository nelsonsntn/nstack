// CONTRATO DO MÓDULO: perguntas
// Na segunda travessia, depois de cada lugar, uma pergunta se forma na água e se desfaz nela. Pergunta, nunca explica; não pede resposta nem toque.
// - TEXTOS                     uma por lugar (0 a 4) e a dos outros (5). O final não tem: ele não se fecha. Para mudar um texto, basta mudar aqui.
// - cria() → { passo(s, dt, deitado), desenha(t, fundo), texto, legivel, caixa() }   deitado: o mundo aparece virado (tela em pé)
// - ligadas(busca, guarda) → ligar?   ?perguntas liga, ?perguntas=nao desliga; sem isso, vale já ter chegado a um final
// - atravessou(guarda)         anota no aparelho (só um "1") que se chegou a um final; se o navegador negar, nada acontece
// Nenhuma letra é desenhada: cada risco dela é uma corrente estreita, que puxa a água para o seu leito e a leva até a ponta. O que se lê são
// os fios que passam por ali, sempre outros. A corrente ganha força, e a palavra surge; perde, e os mesmos fios seguem com a água.
// - mexe(x, y, saida)          a corrente das letras age também na água do fundo (pinceis), que se desvia por elas
// Só na tela: as regras não a sentem, e a partida é a mesma com ou sem perguntas.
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
  const FORMA = 1.5, FILA = 1.1, DESFAZ = 2.4;
  // CORRE: velocidade da água na letra; PUXA: quanto o leito a chama; VEZES: fios que cobrem cada ponto; RASTO: pontos de um fio, um a cada PASSO passos
  const CORRE = 34, PUXA = 9, VEZES = 4.5, MAXIMO = 1500, RASTO = 9, PASSO = 4, OLHA = 5, CELA = 12, ENTRADA = 5, SURGE = 0.12, SAI = 0.28;
  const TINTAS = [0xf3eadb, 0xf3eadb, 0xffffff, 0xcfe6f4, 0xe9d3a4, 0xd9dcef];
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

  function leito(casa, vez) { // um risco vira corrente: pontos, rumo em cada um e comprimento
    const n = casa.length, fim = casa[n - 1], rumo = casa.map((_, i) => { const a = casa[Math.max(0, i - 1)], b = casa[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; });
    const L = casa.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - casa[i - 1][0], q[1] - casa[i - 1][1]) : 0), 0);
    return { casa, rumo, L, vez, roda: Math.hypot(fim[0] - casa[0][0], fim[1] - casa[0][1]) < L * 0.06, forca: 0 };
  }
  function malha(leitos) { // onde está o trecho mais perto de um ponto qualquer da água
    const m = new Map();
    leitos.forEach((l) => l.casa.forEach(([x, y], i) => { const k = Math.floor(x / CELA) * 8192 + Math.floor(y / CELA); if (!m.has(k)) m.set(k, []); m.get(k).push([l, i]); }));
    return m;
  }

  function cria(sorte = Math.random) {
    let p = null, vivos = null, feitas = new Set();
    function nasce(f, longe) { // a água entra pela ponta do risco, um pouco antes dela; nos longos e nos fechados, também pelo caminho
      const l = f.l, vai = CORRE * p.e * 1.3, entra = !l.roda && sorte() < (l.L < vai ? 0.88 : vai / (vai + l.L)), i = entra ? 0 : Math.floor(sorte() * l.casa.length), antes = entra ? ENTRADA * p.e * sorte() : 0, a = sorte() * 6.283, r = longe * (0.3 + 0.7 * sorte());
      f.i = i; f.x = l.casa[i][0] - l.rumo[i][0] * antes + Math.cos(a) * r; f.y = l.casa[i][1] - l.rumo[i][1] * antes + Math.sin(a) * r; f.t = 0; f.dura = 0.9 + sorte() * 1.3; f.solto = 0; f.h = [[f.x, f.y]];
    }
    function comeca(s, qual, deitado) {
      const e = s.fim ? (F.X1 - F.X0) / 1000 : 1, cx = s.fim ? 2500 : s.cena * K.LARG + 500, b = Letras.compoe(TEXTOS[qual], (deitado ? 560 : 800) * e, (deitado ? 25 : 22) * e);
      const y = lugar(s, b, deitado, e, cx), leitos = b.tracos.map(({ letra, pontos }) => leito(pontos.map(([a, c]) => { const [x, z] = roda(deitado, a, c + y); return [cx + x, 320 + z]; }), letra / b.letras));
      const total = leitos.reduce((n, l) => n + l.L, 0), cobre = CORRE * e * (RASTO - 1) * PASSO / 60, vezes = Math.min(VEZES, MAXIMO * cobre / total), fios = [];
      p = { e };
      leitos.forEach((l) => { for (let n = Math.max(3, Math.round(l.L / cobre * vezes)); n > 0; n--) { const f = { l, u: 0, v: 0, larg: 1.1 + sorte() * 1.5, cor: TINTAS[Math.floor(sorte() * TINTAS.length)] }; nasce(f, 30 * e); f.t = sorte() * f.dura * 0.5; fios.push(f); } });
      p = { qual, leitos, fios, malha: malha(leitos), e, t: 0, fim: 0, passos: 0 };
    }
    function corre(s, f, n, dt) { // no leito, a corrente da letra; fora dele, a de sempre
      const l = f.l, ult = l.casa.length - 1;
      if ((n + p.passos) % OLHA === 0 || !p.passos) { const w = Corrente.em(s, vivos, f.x, f.y); f.u = w.u; f.v = w.v; }
      for (let k = 0; k < 3; k++) { // avança para o trecho seguinte assim que passa por este
        const [x, y] = l.casa[f.i], [tx, ty] = l.rumo[f.i];
        if ((f.x - x) * tx + (f.y - y) * ty < 0) break;
        if (f.i < ult) f.i += 1; else if (l.roda) f.i = 0; else { f.solto = f.solto || dt; break; } // na ponta, a água sai da letra
      }
      if (f.solto) f.solto += dt;
      const w = l.forca * (f.solto ? Math.max(0, 1 - f.solto / 0.25) : 1), [x, y] = l.casa[f.i], [tx, ty] = l.rumo[f.i], fora = (f.x - x) * -ty + (f.y - y) * tx, v = CORRE * p.e;
      const chama = PUXA * w * Math.min(1, 40 * p.e / (Math.abs(fora) || 1));
      f.x += ((tx * v + ty * fora * chama) * w + f.u * (1 - w) * 0.8) * dt; f.y += ((ty * v - tx * fora * chama) * w + f.v * (1 - w) * 0.8) * dt;
      f.t += dt;
      if ((n + p.passos) % PASSO === 0) { f.h.push([f.x, f.y]); if (f.h.length > RASTO) f.h.shift(); }
      if (!p.fim && (f.t > f.dura || f.solto > SAI)) nasce(f, 5 * p.e * (1 - l.forca));
    }
    function passo(s, dt, deitado) {
      const qual = hora(s);
      if (!p && qual >= 0 && !feitas.has(qual)) { comeca(s, qual, deitado); feitas = new Set([...feitas, qual]); }
      if (!p) return;
      if (!p.fim && acaba(s, p)) {
        if (s.contempla) feitas = new Set([...feitas].filter((q) => q !== p.qual)); // calou-se antes da hora: pode voltar
        p.fim = dt;
      } else if (p.fim) p.fim += dt;
      p.t += dt;
      if (p.fim > DESFAZ) { p = null; return; }
      p.leitos.forEach((l) => { l.forca = suave(p.t - l.vez * FILA, 0, FORMA) * (1 - suave(p.fim - l.vez * 0.5, 0, 0.6)); });
      vivos = Corrente.corpos(s, false, vivos);
      p.fios.forEach((f, n) => corre(s, f, n, dt)); p.passos += 1;
    }
    function mexe(x, y, saida) {
      if (!p) return;
      const l = p.malha.get(Math.floor(x / CELA) * 8192 + Math.floor(y / CELA));
      if (!l) return;
      const [q, i] = l[0], w = 0.75 * q.forca, v = CORRE * p.e;
      saida.u = saida.u * (1 - w) + q.rumo[i][0] * v * w; saida.v = saida.v * (1 - w) + q.rumo[i][1] * v * w;
    }
    function alfa(f) {
      const l = f.l, surge = suave(p.t - l.vez * FILA, 0, FORMA * 0.8), some = 1 - suave(p.fim - l.vez * 0.5, 0.2, DESFAZ - 0.5);
      return surge * some * (p.fim ? 1 : Math.min(1, f.t / SURGE, (f.dura - f.t) / 0.25)) * (f.solto && !p.fim ? Math.max(0, 1 - f.solto / SAI) : 1);
    }
    function desenha(t, fundo) { // primeiro a água funda que a corrente abre, depois os fios que passam
      if (!p) return;
      p.leitos.forEach((l) => { if (l.forca < 0.05) return; t.inicia(); l.casa.forEach(([x, y]) => t.p(x, y)); t.traca(15 * p.e, fundo, 0.5 * l.forca * l.forca); });
      p.fios.forEach((f) => { const a = 0.8 * alfa(f); if (a < 0.01 || f.h.length < 2) return; t.inicia(); f.h.forEach(([x, y]) => t.p(x, y)); t.p(f.x, f.y); t.traca(f.larg * p.e, f.cor, a); });
    }
    function caixa() {
      const l = p.leitos.flatMap((r) => r.casa), x = l.map((q) => q[0]), y = l.map((q) => q[1]);
      return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) };
    }
    const desvio = () => { // de cada fio preso ao leito, a distância até ele; e quanto do leito tem água passando
      const presos = p.fios.filter((f) => !f.solto && f.t > 0.4), d = presos.map((f) => Math.min(...f.l.casa.map(([x, y]) => Math.hypot(x - f.x, y - f.y)))).sort((a, b) => a - b);
      const pontos = p.leitos.flatMap((l) => l.casa.map((c) => [l, c])), com = pontos.filter(([l, [x, y]]) => p.fios.some((f) => f.l === l && alfa(f) > 0.35 && f.h.some(([a, b]) => Math.hypot(a - x, b - y) < 4 * p.e)));
      return { meio: d[Math.floor(d.length / 2)], quase: d[Math.floor(d.length * 0.95)], coberto: com.length / pontos.length, onde: p.fios.map((f) => [f.x, f.y]) };
    };
    return { passo, desenha, caixa, mexe, desvio, get texto() { return p ? TEXTOS[p.qual] : null; }, get legivel() { return !!p && !p.fim && p.t > FORMA + FILA; } };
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
