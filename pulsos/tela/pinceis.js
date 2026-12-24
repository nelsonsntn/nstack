// CONTRATO DO MÓDULO: pinceis
// O espaço como matéria: pinceladas arrastadas pelos turbilhões que cada coisa (e o ser) faz à sua volta.
// - cria(sorte) → { passo(s, dt, feitio, leve, outra), desenha(t, xa, xb), quantos }   feitio: lado maior / lado menor da tela; leve: 0..1, menos pinceladas em máquina lenta;
//   outra(x, y, saida): corrente que só a pintura sente (a das letras)
// Cada pincelada olha a corrente uma vez a cada CADA passos, quando guarda um ponto do seu risco, e segue com a média das duas últimas
// olhadas (Adams-Bashforth de 2ª ordem): cinco vezes menos contas que olhar sempre, com erro equivalente (medido em DESEMPENHO.md).
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const Corrente = no ? require('../nucleo/corrente.js') : raiz.Corrente, { F } = no ? require('../nucleo/final.js') : raiz.Final;
  const N = 900, N_FINAL = 1250, PONTOS = 17, CADA = 5; // PONTOS: 16 guardados e a cabeça
  const TINTAS = [
    [0x2f5d7c, 0xc7a27a, 0x46708a, 0x31465e], [0x5a4a78, 0x2f5d7c, 0xb98a6a, 0x3b3f63], [0x9a7440, 0x7a5238, 0x3d5a6b, 0x5b4630],
    [0x2a5566, 0x4a4380, 0x6e7fa0, 0x22384a], [0x2f5d7c, 0xa5682f, 0x4b4272, 0x3a5a55], [0x46708a, 0xa5682f, 0x5a4a78, 0x8f8a6a],
  ];
  const OURADAS = [0xd9a94e, 0xc7834a, 0x8fb7cf, 0xe0c489], AGUAS = { A: [0x3f86ad, 0x5a9cc0, 0x2f6d94], B: [0xb5782c, 0xc98f45, 0x96612a] };

  function cria(sorte = Math.random) {
    const de = (l) => l[Math.floor(sorte() * l.length)], f64 = () => new Float64Array(N_FINAL);
    const X = f64(), Y = f64(), U = f64(), V = f64(), U0 = f64(), V0 = f64(), T = f64(), DURA = f64(), LARG = f64();
    const COR = new Int32Array(N_FINAL), FORTE = new Uint8Array(N_FINAL), TEM = new Uint8Array(N_FINAL), K = new Uint8Array(N_FINAL);
    const riscos = new Float32Array(N_FINAL * PONTOS * 2);
    let quantos = 0, olhar = 0, vivos = null, posto = -1, base = 0, mais = null; // olhar: 0 agindo … 1 só contemplando; a pintura toma a tela

    function quadro(s, feitio) { // o fluido vai até a borda da tela, seja qual for o feitio dela
      const [a, b, c, d] = s.fim ? [F.X0 - 60, F.X1 + 60, F.Y0 - 110, F.Y1 + 110] : [s.cena * 1000 - 40, s.cena * 1000 + 1040, -90, 730];
      const larg = s.fim ? F.X1 - F.X0 : 1000, m = Math.max(0, (larg * 0.64 * feitio - larg) / 2);
      return [a - m - (!s.fim && s.passagem > 0 ? 1000 : 0), b + m, c, d]; // na travessia, o lugar que fica para trás ainda corre
    }
    // ——— Onde nasce uma pincelada ———
    function naRaia(s, i) { // perto de um dos giros do hábito: dois fluxos que viram três
      const u = Corrente.eixo(s), { MEIA: m, ALTURA: H } = Corrente.P;
      const S = [2500 - u.x * m, 320 - u.y * m], h = [2500 + u.x * m, 320 + u.y * m], n = [2500 + u.y * H, 320 - u.x * H];
      const [a, b] = sorte() < s.tres * 0.66 ? (sorte() < 0.5 ? [h, n] : [n, S]) : [S, h], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, k = L * (sorte() * 1.2 - 0.1), r = (sorte() < 0.5 ? -1 : 1) * (12 + sorte() * (30 + 90 * s.sulco));
      X[i] = a[0] + tx * k - ty * r; Y[i] = a[1] + ty * k + tx * r; COR[i] = de(OURADAS); FORTE[i] = 1;
    }
    function noLeito(s, i) { // na água que o desejo abriu, pinceladas da cor dele
      const l = de(s.leitos), k = l.L * (0.08 + 0.7 * sorte()), r = (sorte() + sorte() - 1) * 34;
      if (sorte() > l.h) return;
      X[i] = l.x + l.tx * k - l.ty * r; Y[i] = l.y + l.ty * k + l.tx * r; COR[i] = de(AGUAS[l.cor] || AGUAS.A); DURA[i] = 1.2 + sorte() * 1.6;
    }
    function noEnlace(s, i) { // o fluxo comum das coisas ligadas
      const l = de(s.enlaces), k = l.L * (sorte() * 1.3 - 0.15), r = (sorte() < 0.5 ? -1 : 1) * (30 + sorte() * 46);
      if (sorte() > l.h) return;
      X[i] = l.x + l.tx * k - l.ty * r; Y[i] = l.y + l.ty * k + l.tx * r; FORTE[i] = 1;
    }
    function noFluxo(s, i) { // a corrente que a repetição firmou
      const { a, b, t, n } = de(s.trechos), f = sorte(), r = (sorte() - 0.5) * 80;
      if (sorte() > 0.3 + n) return;
      X[i] = a.x + (b.x - a.x) * f - t[1] * r; Y[i] = a.y + (b.y - a.y) * f + t[0] * r; COR[i] = de(OURADAS); FORTE[i] = 1;
    }
    function nasce(s, q, i) {
      X[i] = q[0] + sorte() * (q[1] - q[0]); Y[i] = q[2] + sorte() * (q[3] - q[2]); T[i] = 0; DURA[i] = 2.5 + sorte() * 5;
      COR[i] = de(s.fim ? de(TINTAS) : TINTAS[s.cena]); LARG[i] = (s.fim ? 2.5 : 1.5) + sorte() * (s.fim ? 9 : 6); FORTE[i] = 0; TEM[i] = 0; K[i] = 0;
      if (s.enlaces.length && sorte() < Math.min(0.35, 0.12 * s.enlaces.length)) noEnlace(s, i);
      else if (s.leitos.length && sorte() < Math.min(0.22, 0.07 * s.leitos.length)) noLeito(s, i);
      else if (!s.fim && s.cena === 2 && sorte() < 0.5 * s.sulco) naRaia(s, i);
      else if (s.trechos.length && sorte() < Math.min(0.4, s.trechos.length * 0.02)) noFluxo(s, i);
    }

    function olha(s, i, dt) { // a corrente aqui, e o rumo até a próxima olhada
      const w = Corrente.em(s, vivos, X[i], Y[i]); if (mais) mais(X[i], Y[i], w);
      const novo = TEM[i] === 0;
      U[i] = (novo ? w.u : 1.5 * w.u - 0.5 * U0[i]) * dt; V[i] = (novo ? w.v : 1.5 * w.v - 0.5 * V0[i]) * dt; U0[i] = w.u; V0[i] = w.v;
      const o = i * PONTOS * 2;
      if (TEM[i] === PONTOS - 1) riscos.copyWithin(o, o + 2, o + (PONTOS - 1) * 2); else TEM[i] += 1;
      riscos[o + TEM[i] * 2 - 2] = X[i]; riscos[o + TEM[i] * 2 - 1] = Y[i];
    }
    function passo(s, dt, feitio, leve = 1, outra = null) {
      mais = outra;
      const q = quadro(s, feitio), alvo = Math.round((s.fim ? N_FINAL : N) * leve);
      vivos = Corrente.corpos(s, false, vivos);
      olhar += ((s.contempla || s.eu.ocioso > 3 ? 1 : 0) - olhar) * dt * (s.contempla ? 0.8 : 0.35);
      for (; quantos < alvo; quantos++) { nasce(s, q, quantos); T[quantos] = sorte() * DURA[quantos]; olha(s, quantos, dt); K[quantos] = 1 + quantos % CADA; } // cada uma na sua vez: o trabalho se espalha pelos passos
      quantos = alvo;
      for (let i = 0; i < quantos; i++) {
        T[i] += dt;
        if (T[i] > DURA[i] || X[i] < q[0] || X[i] > q[1] || Y[i] < q[2] || Y[i] > q[3]) { nasce(s, q, i); continue; }
        if (K[i] % CADA === 0) { olha(s, i, dt); K[i] = 0; }
        K[i] += 1; X[i] += U[i]; Y[i] += V[i];
      }
    }
    function passa(i, xa, xb) { // algum ponto do risco cai entre xa e xb?
      for (let k = i * PONTOS * 2, fim = k + TEM[i] * 2; k <= fim; k += 2) if (riscos[k] > xa && riscos[k] < xb) return true;
      return false;
    }
    function desenha(t, xa, xb) { // com xa e xb, só as pinceladas que passam por ali
      if (posto !== t.quadro) { // os pontos vão uma vez por quadro, mesmo que se pinte de novo por cima
        for (let i = 0, o = 0; i < quantos; i++, o += PONTOS * 2) { const k = o + TEM[i] * 2; riscos[k] = X[i]; riscos[k + 1] = Y[i]; }
        base = t.bloco(riscos, quantos * PONTOS); posto = t.quadro;
      }
      const fraco = 0.45 + 0.35 * olhar, grosso = 1 + 0.8 * olhar;
      for (let i = 0; i < quantos; i++) {
        if (TEM[i] < 2 || (xa !== undefined && !passa(i, xa - 20, xb + 20))) continue;
        t.z += 1;
        t.traco(base + i * PONTOS, TEM[i] + 1, LARG[i] * grosso, COR[i], 1, 1, 0, 0, 0, (FORTE[i] ? 0.8 : fraco) * Math.sin(Math.PI * Math.min(1, T[i] / DURA[i])));
      }
    }
    return { passo, desenha, get quantos() { return quantos; }, onde: (i) => [X[i], Y[i]] };
  }
  const api = { cria, CADA, N, N_FINAL };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Pinceis = api;
})(this);
