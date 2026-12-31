// CONTRATO DO MÓDULO: Leitura óptica (OMR) da folha de respostas, funções puras sem DOM. Exporta CG_OMR / module.exports.
// - paraCinza(imageData) -> {width, height, gray} : RGBA para tons de cinza
// - otsu(gray) -> number : limiar de binarização
// - acharAncoras(img, limiar) -> pontos | null : quatro quadrados dos cantos
// - abertura(img, limiar, x0, y0, x1, y1, raio) -> img 0/255 : apaga riscos finos, mantém quadrados
// - acharCantos(img) -> {pontos, reserva} | null : cantos com reservas (risco, 3 de 4, posição nominal)
// - ajustarGrade(ctx, layout) -> [{dx, dy, nitidez}] : deslocamento (mm) de cada linha em papel amassado
// - acharAncorasLivre(img) -> pontos | null : idem, em foto com a folha em qualquer posição
// - homografia(src, dst) / aplicar(H, x, y) : transformação entre folha (mm) e imagem
// - endireitar(img, ancorasImagem, pxPorMm) -> img | null : página A4 endireitada e orientada
// - desentortar(img, H, rect, pxPorMm) -> img : recorte retificado
// - escoresDaLinha(brutos) -> number[] : escuridão de cada bolha comparada com as vazias da linha
// - classificar(escores, letras) -> {estado, resposta} : ok, duvida, branco ou dupla
// - lerFolha(img, esperado?) -> {ok, nQuestoes, nAlternativas, questoes[], reserva[], emBranco} | {ok:false, erro}
// - LIMITES : limiares de decisão
/* Leitura óptica da folha de respostas (OMR).
   Entrada: imagem em tons de cinza { width, height, gray: Uint8Array } (0 = preto, 255 = branco).
   Tudo aqui é função pura, sem DOM, para poder ser testado no Node. */
(function (root, factory) {
  const L = (typeof module === 'object' && module.exports) ? require('./layout.js') : root.CG_Layout;
  const m = factory(L);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.CG_OMR = m;
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  const LIMITES = {
    marcada: 0.33,      // escuridão (acima das vazias da linha) de uma marcação firme
    branco: 0.1,        // abaixo disso a bolha está vazia
    folgaRelativa: 0.5, // segunda bolha a partir de 50% da primeira gera dúvida
    nitidez: 0.3,       // contorno das bolhas: abaixo disso não se sabe onde está a linha
    sobra: 0.45,        // contorno além da grade a partir disso: ela está deslocada de uma linha ou letra
    segunda: 0.28,      // segunda marca acima disso sempre pede conferência
    regiaoCanto: 0.22,  // fração da página onde se procura cada âncora
  };

  /** RGBA (ImageData) → cinza. */
  function paraCinza(imageData) {
    const { width, height, data } = imageData;
    const gray = new Uint8Array(width * height);
    for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
      gray[j] = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
    }
    return { width, height, gray };
  }

  /** Limiar de Otsu sobre o histograma da imagem inteira. */
  function otsu(gray) {
    const hist = new Float64Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let soma = 0;
    for (let t = 0; t < 256; t++) soma += t * hist[t];
    let somaB = 0, pesoB = 0, melhor = 0, limiar = 128;
    for (let t = 0; t < 256; t++) {
      pesoB += hist[t];
      if (pesoB === 0) continue;
      const pesoF = total - pesoB;
      if (pesoF === 0) break;
      somaB += t * hist[t];
      const mB = somaB / pesoB;
      const mF = (soma - somaB) / pesoF;
      const v = pesoB * pesoF * (mB - mF) * (mB - mF);
      if (v > melhor) { melhor = v; limiar = t; }
    }
    return limiar;
  }

  /** Componentes escuros dentro de um retângulo da imagem. */
  function componentes(img, limiar, x0, y0, x1, y1) {
    const w = x1 - x0, h = y1 - y0;
    const visto = new Uint8Array(w * h);
    const lista = [];
    const pilha = [];
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const k = yy * w + xx;
        if (visto[k] || img.gray[(y0 + yy) * img.width + x0 + xx] >= limiar) continue;
        visto[k] = 1;
        pilha.push(k);
        let n = 0, sx = 0, sy = 0, minX = xx, maxX = xx, minY = yy, maxY = yy;
        while (pilha.length) {
          const p = pilha.pop();
          const px = p % w, py = (p - px) / w;
          n++; sx += px; sy += py;
          if (px < minX) minX = px; if (px > maxX) maxX = px;
          if (py < minY) minY = py; if (py > maxY) maxY = py;
          const viz = [p - 1, p + 1, p - w, p + w];
          const ok = [px > 0, px < w - 1, py > 0, py < h - 1];
          for (let v = 0; v < 4; v++) {
            const q = viz[v];
            if (!ok[v] || visto[q]) continue;
            if (img.gray[(y0 + ((q - (q % w)) / w)) * img.width + x0 + (q % w)] < limiar) {
              visto[q] = 1;
              pilha.push(q);
            }
          }
        }
        lista.push({
          n, cx: x0 + sx / n + 0.5, cy: y0 + sy / n + 0.5,
          largura: maxX - minX + 1, altura: maxY - minY + 1,
        });
      }
    }
    return lista;
  }

  /** Procura as quatro âncoras, uma em cada canto da imagem. Ordem: sup.esq, sup.dir, inf.dir, inf.esq. */
  function acharAncoras(img, limiar) {
    const { width: W, height: H } = img;
    const ladoEsperado = Math.min(W, H) / L.PAGINA.largura * L.ANCORA_LADO;
    const min = ladoEsperado * 0.5, max = ladoEsperado * 1.9;
    const rx = Math.round(W * LIMITES.regiaoCanto), ry = Math.round(H * LIMITES.regiaoCanto);
    const cantos = [[0, 0], [W, 0], [W, H], [0, H]];
    const regioes = [[0, 0, rx, ry], [W - rx, 0, W, ry], [W - rx, H - ry, W, H], [0, H - ry, rx, H]];
    const achadas = [];
    for (let i = 0; i < 4; i++) {
      const [x0, y0, x1, y1] = regioes[i];
      const candidatas = componentes(img, limiar, x0, y0, x1, y1).filter((c) => {
        const aspecto = c.largura / c.altura;
        return c.largura >= min && c.largura <= max && c.altura >= min && c.altura <= max
          && aspecto > 0.7 && aspecto < 1.43 && c.n / (c.largura * c.altura) >= 0.7;
      });
      if (!candidatas.length) return null;
      const [kx, ky] = cantos[i];
      candidatas.sort((a, b) => Math.hypot(a.cx - kx, a.cy - ky) - Math.hypot(b.cx - kx, b.cy - ky));
      achadas.push({ x: candidatas[0].cx, y: candidatas[0].cy, lado: (candidatas[0].largura + candidatas[0].altura) / 2 });
    }
    return achadas;
  }

  /** Erosão seguida de dilatação (quadrado de lado 2·raio+1) no retângulo: some o que é mais fino que isso. */
  function abertura(img, limiar, x0, y0, x1, y1, raio) {
    const w = x1 - x0, h = y1 - y0;
    let m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) m[y * w + x] = img.gray[(y0 + y) * img.width + x0 + x] < limiar ? 1 : 0;
    }
    const passar = (origem, erodir) => {
      const soma = new Int32Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) {
        let linha = 0;
        for (let x = 0; x < w; x++) {
          linha += origem[y * w + x];
          soma[(y + 1) * (w + 1) + x + 1] = soma[y * (w + 1) + x + 1] + linha;
        }
      }
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const a = Math.max(0, y - raio), b = Math.min(h, y + raio + 1);
        for (let x = 0; x < w; x++) {
          const c = Math.max(0, x - raio), d = Math.min(w, x + raio + 1);
          const n = soma[b * (w + 1) + d] - soma[a * (w + 1) + d] - soma[b * (w + 1) + c] + soma[a * (w + 1) + c];
          out[y * w + x] = (erodir ? n === (b - a) * (d - c) : n > 0) ? 1 : 0;
        }
      }
      return out;
    };
    m = passar(passar(m, true), false);
    const gray = new Uint8Array(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = m[i] ? 0 : 255;
    return { width: w, height: h, gray };
  }

  /** O quadrado do canto `i` (0 = sup.esq, horário), ou null. Com `raio` > 0, ignora riscos finos. */
  function acharCanto(img, limiar, i, raio) {
    const { width: W, height: H } = img;
    const ladoEsperado = Math.min(W, H) / L.PAGINA.largura * L.ANCORA_LADO;
    const min = ladoEsperado * 0.6, max = ladoEsperado * 1.6;
    const rx = Math.round(W * LIMITES.regiaoCanto), ry = Math.round(H * LIMITES.regiaoCanto * 0.6);
    const x0 = i === 1 || i === 2 ? W - rx : 0, y0 = i >= 2 ? H - ry : 0;
    const origem = raio ? abertura(img, limiar, x0, y0, x0 + rx, y0 + ry, raio) : null;
    const lista = origem
      ? componentes(origem, 128, 0, 0, rx, ry).map((c) => ({ ...c, cx: c.cx + x0, cy: c.cy + y0 }))
      : componentes(img, limiar, x0, y0, x0 + rx, y0 + ry);
    const kx = i === 1 || i === 2 ? W : 0, ky = i >= 2 ? H : 0;
    // O quadrado fica a 12 mm das duas bordas; nada muito longe disso é âncora.
    const alcance = Math.min(W, H) / L.PAGINA.largura * 40;
    const boas = lista.filter((c) => {
      const aspecto = c.largura / c.altura;
      return c.largura >= min && c.largura <= max && c.altura >= min && c.altura <= max
        && aspecto > 0.7 && aspecto < 1.43 && c.n / (c.largura * c.altura) >= 0.7
        && Math.hypot(c.cx - kx, c.cy - ky) <= alcance;
    });
    if (!boas.length) return null;
    boas.sort((a, b) => Math.hypot(a.cx - kx, a.cy - ky) - Math.hypot(b.cx - kx, b.cy - ky));
    return { x: boas[0].cx, y: boas[0].cy, lado: (boas[0].largura + boas[0].altura) / 2 };
  }

  /**
   * Cantos de uma página já em pé (scanner ou foto endireitada). Cada canto é procurado sozinho,
   * com os dois limiares e, se preciso, apagando riscos. Reservas: o quarto canto sai dos outros três;
   * sem três, numa página com proporção A4, valem as posições impressas.
   * @returns {{pontos: object[], reserva: null|'estimado'|'nominal'} | null}
   */
  function acharCantos(img) {
    const limiares = limiaresCandidatos(img.gray);
    const raio = Math.max(1, Math.round(Math.min(img.width, img.height) / L.PAGINA.largura * 1.2));
    const pontos = [0, 1, 2, 3].map((i) => {
      for (const r of [0, raio]) {
        for (const t of limiares) {
          const c = acharCanto(img, t, i, r);
          if (c) return c;
        }
      }
      return null;
    });
    const faltam = pontos.filter((p) => !p).length;
    if (!faltam) return { pontos, reserva: null };
    if (faltam === 1) {
      const i = pontos.indexOf(null);
      const a = pontos[(i + 1) % 4], oposto = pontos[(i + 2) % 4], b = pontos[(i + 3) % 4];
      pontos[i] = { x: a.x + b.x - oposto.x, y: a.y + b.y - oposto.y, lado: oposto.lado };
      return { pontos, reserva: 'estimado' };
    }
    if (Math.abs(img.width / img.height - L.PAGINA.largura / L.PAGINA.altura) > 0.02) return null;
    const kx = img.width / L.PAGINA.largura, ky = img.height / L.PAGINA.altura;
    return { pontos: L.ANCORAS.map((p) => ({ x: p.x * kx, y: p.y * ky, lado: L.ANCORA_LADO * kx })), reserva: 'nominal' };
  }

  /** Resolve o sistema 8×8 da homografia que leva src[i] → dst[i]. */
  function homografia(src, dst) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const { x, y } = src[i], { x: u, y: v } = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < 8; c++) {
      let piv = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      if (Math.abs(A[piv][c]) < 1e-12) return null;
      [A[c], A[piv]] = [A[piv], A[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
      }
    }
    const h = A.map((linha, i) => linha[8] / linha[i]);
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }

  function aplicar(H, x, y) {
    const w = H[6] * x + H[7] * y + H[8];
    return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w };
  }

  function pixel(img, x, y) {
    const xi = Math.round(x), yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= img.width || yi >= img.height) return 255;
    return img.gray[yi * img.width + xi];
  }

  /** Valores de cinza num anel (mm) em torno de (cx, cy) na folha. raioInterno 0 = disco. */
  function amostras(img, H, passo, cx, cy, raioInterno, raioExterno) {
    const vals = [];
    for (let dy = -raioExterno; dy <= raioExterno; dy += passo) {
      for (let dx = -raioExterno; dx <= raioExterno; dx += passo) {
        const d = Math.hypot(dx, dy);
        if (d > raioExterno || d < raioInterno) continue;
        const p = aplicar(H, cx + dx, cy + dy);
        vals.push(pixel(img, p.x, p.y));
      }
    }
    return vals;
  }

  const media = (v) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
  function mediana(v) {
    const s = v.slice().sort((a, b) => a - b);
    return s.length ? s[s.length >> 1] : 255;
  }

  /** 0 = papel limpo, 1 = tão escuro quanto as âncoras. */
  function escuridao(contexto, cx, cy, raio, aneis) {
    const { img, H, passo, tinta } = contexto;
    const dentro = media(amostras(img, H, passo, cx, cy, 0, raio));
    const fundo = mediana(amostras(img, H, passo, cx, cy, aneis[0], aneis[1]));
    const faixa = Math.max(fundo - tinta, 40);
    return Math.min(1, Math.max(0, (fundo - dentro) / faixa));
  }

  function montarContexto(img, ancorasImagem, giro) {
    const canon = L.ANCORAS;
    const dst = canon.map((_, i) => ancorasImagem[(i + giro) % 4]);
    const H = homografia(canon, dst);
    if (!H) return null;
    const distImg = Math.hypot(dst[1].x - dst[0].x, dst[1].y - dst[0].y);
    const pxPorMm = distImg / (canon[1].x - canon[0].x);
    const passo = Math.max(0.12, 0.9 / pxPorMm);
    const tinta = media(canon.flatMap((a) => amostras(img, H, passo, a.x, a.y, 0, L.ANCORA_LADO * 0.3)));
    return { img, H, passo, tinta, pxPorMm };
  }

  function escuridaoQuadrado(ctx, p, lado) {
    return escuridao(ctx, p.x, p.y, lado * 0.32, [lado * 0.8, lado * 1.1]);
  }

  const ANGULOS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);

  /** Quanto o contorno impresso das bolhas aparece com o deslocamento (dx, dy): 0 = nada, 1 = nítido. */
  function contorno(ctx, bolhas, dx, dy) {
    const { img, H, tinta, pxPorMm } = ctx;
    const r = ctx.raio || L.BOLHA_RAIO, k = 1 / pxPorMm;
    const em = (x, y) => { const p = aplicar(H, x, y); return pixel(img, p.x, p.y); };
    let soma = 0;
    for (const b of bolhas) {
      const x = b.x + dx, y = b.y + dy;
      for (const [c, s] of ANGULOS) {
        const fora = em(x + c * (r + 1.1), y + s * (r + 1.1));
        const linha = Math.min(em(x + c * r, y + s * r), em(x + c * (r + k), y + s * (r + k)), em(x + c * (r - k), y + s * (r - k)));
        soma += Math.min(1, (fora - linha) / Math.max(fora - tinta, 40));
      }
    }
    return soma / (bolhas.length * ANGULOS.length);
  }

  /** Melhor deslocamento numa janela em torno de `centro`; empates ficam perto do centro. */
  function buscar(ctx, bolhas, centro, janela, passo) {
    let melhor = null;
    const n = Math.round(janela / passo);
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const dx = centro.dx + i * passo, dy = centro.dy + j * passo;
        const nitidez = contorno(ctx, bolhas, dx, dy);
        const nota = nitidez - 0.008 * Math.hypot(dx - centro.dx, dy - centro.dy);
        if (!melhor || nota > melhor.nota) melhor = { dx, dy, nitidez, nota };
      }
    }
    return melhor;
  }

  /** Mínimos quadrados (polinômio de grau `grau`), refeito só com os 60% que melhor se ajustam. */
  function curvaRobusta(xs, vs, grau) {
    const potencias = (x) => Array.from({ length: grau + 1 }, (_, k) => Math.pow((x - 150) / 100, k));
    const resolver = (indices) => {
      const n = grau + 1;
      const M = Array.from({ length: n }, () => new Array(n + 1).fill(0));
      for (const i of indices) {
        const p = potencias(xs[i]);
        for (let a = 0; a < n; a++) {
          for (let b = 0; b < n; b++) M[a][b] += p[a] * p[b];
          M[a][n] += p[a] * vs[i];
        }
      }
      for (let c = 0; c < n; c++) {
        for (let r = 0; r < n; r++) {
          if (r === c || !M[c][c]) continue;
          const f = M[r][c] / M[c][c];
          for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
        }
      }
      return M.map((linha, i) => (linha[i] ? linha[n] / linha[i] : 0));
    };
    const valor = (w, x) => potencias(x).reduce((s, p, k) => s + p * w[k], 0);
    let indices = xs.map((_, i) => i);
    let w = resolver(indices);
    for (let volta = 0; volta < 3; volta++) {
      indices = xs.map((_, i) => i).sort((a, b) => Math.abs(vs[a] - valor(w, xs[a])) - Math.abs(vs[b] - valor(w, xs[b])))
        .slice(0, Math.max(grau + 2, Math.ceil(xs.length * 0.6)));
      w = resolver(indices);
    }
    return (x) => valor(w, x);
  }

  /** Segue a coluna de baixo para cima, cada linha perto da anterior. */
  function seguir(ctx, linhas, semente) {
    let anterior = semente;
    const achado = new Array(linhas.length);
    for (let k = linhas.length - 1; k >= 0; k--) {
      const b = buscar(ctx, linhas[k].bolhas, anterior, 1.6, 0.4);
      achado[k] = b;
      if (b.nitidez >= LIMITES.nitidez) anterior = b;
    }
    return achado;
  }

  /**
   * Há contorno de bolha logo além da grade? Devolve para onde andar ({dx, dy} em mm) ou null.
   * Fora da grade certa só existe papel, o número da questão ou a letra do cabeçalho.
   */
  function bolhasSobrando(ctx, linhas, achado) {
    const passoX = L.BOLHA_PASSO, passoY = linhas.length > 1 ? linhas[1].y - linhas[0].y : 9;
    const ver = (bolhas, a) => buscar(ctx, bolhas, a, 0.8, 0.4).nitidez;
    const ultima = linhas.length - 1;
    const lado = (dx) => linhas.reduce((s, q, k) => {
      const b = dx < 0 ? q.bolhas[0] : q.bolhas[q.bolhas.length - 1];
      return s + ver([{ x: b.x + dx, y: b.y }], achado[k]);
    }, 0) / linhas.length;
    const vizinhos = [
      { dx: 0, dy: passoY, n: ver(linhas[ultima].bolhas.map((b) => ({ x: b.x, y: b.y + passoY })), achado[ultima]) },
      { dx: 0, dy: -passoY, n: ver(linhas[0].bolhas.map((b) => ({ x: b.x, y: b.y - passoY })), achado[0]) },
      { dx: passoX, dy: 0, n: lado(passoX) },
      { dx: -passoX, dy: 0, n: lado(-passoX) },
    ].sort((a, b) => b.n - a.n);
    return vizinhos[0].n >= LIMITES.sobra ? vizinhos[0] : null;
  }

  /**
   * Onde está cada linha de bolhas numa folha amassada ou dobrada. Segue a coluna de baixo para cima
   * (o desvio entre linhas vizinhas é pequeno, então não há como pular uma linha) e suaviza.
   */
  function ajustarGrade(ctx, layout) {
    ctx.raio = layout.raio;
    const saida = new Array(layout.questoes.length);
    const colunas = new Map();
    layout.questoes.forEach((q, i) => {
      if (!colunas.has(q.x)) colunas.set(q.x, []);
      colunas.get(q.x).push(i);
    });
    for (const indices of colunas.values()) {
      const linhas = indices.map((i) => layout.questoes[i]);
      // Parte das últimas linhas: perto do rodapé o papel quase não se desloca.
      const baixo = linhas.slice(-4).flatMap((q) => q.bolhas);
      let semente = buscar(ctx, baixo, { dx: 0, dy: 0 }, 4, 0.5);
      let achado = seguir(ctx, linhas, semente);
      let sobra = bolhasSobrando(ctx, linhas, achado);
      // Bolhas fora da grade: ela encaixou na linha ou na letra vizinha. Anda um passo e segue de novo.
      for (let vez = 0; vez < 2 && sobra; vez++) {
        semente = buscar(ctx, baixo, { dx: semente.dx + sobra.dx, dy: semente.dy + sobra.dy }, 1.5, 0.5);
        achado = seguir(ctx, linhas, semente);
        sobra = bolhasSobrando(ctx, linhas, achado);
      }
      const ys = linhas.map((q) => q.y);
      const curta = linhas.length < 6;
      const fx = curta ? null : curvaRobusta(ys, achado.map((a) => a.dx), 1);
      const fy = curta ? null : curvaRobusta(ys, achado.map((a) => a.dy), 2);
      linhas.forEach((q, k) => {
        const base = curta ? achado[k] : { dx: fx(q.y), dy: fy(q.y) };
        // Retoque local: acompanha um amassado que a curva suave não descreve.
        const local = buscar(ctx, q.bolhas, base, 0.9, 0.3);
        saida[indices[k]] = { dx: local.dx, dy: local.dy, nitidez: sobra ? 0 : local.nitidez };
      });
    }
    return saida;
  }

  /** Quanto cada bolha da linha passa das vazias (a segunda mais clara): anula sombra e linha cinza. */
  function escoresDaLinha(brutos) {
    const referencia = brutos.slice().sort((a, b) => a - b)[1];
    return brutos.map((e) => Math.min(1, Math.max(0, e - referencia)));
  }

  /** Escuridão da marca de orientação, procurada a até `folga` mm do lugar. */
  function orientacao(ctx, folga) {
    const o = L.MARCA_ORIENTACAO;
    let e = 0;
    for (let dy = -folga; dy <= folga; dy += 1) {
      for (let dx = -folga; dx <= folga; dx += 1) e = Math.max(e, escuridaoQuadrado(ctx, { x: o.x + dx, y: o.y + dy }, o.lado));
    }
    return e;
  }

  function classificar(escores, letras) {
    const ordem = escores.map((e, i) => ({ e, i })).sort((a, b) => b.e - a.e);
    const [p1, p2] = ordem;
    const e2 = p2 ? p2.e : 0;
    if (p1.e < LIMITES.branco) return { resposta: null, estado: 'branco' };
    const marcadas = ordem.filter((o) => o.e >= LIMITES.marcada).length;
    if (marcadas >= 2 && e2 >= p1.e * 0.7) return { resposta: null, estado: 'dupla' };
    const duvidosa = p1.e < LIMITES.marcada || e2 >= LIMITES.segunda || (e2 >= LIMITES.branco && e2 >= p1.e * LIMITES.folgaRelativa);
    return { resposta: letras[p1.i], estado: duvidosa ? 'duvida' : 'ok' };
  }

  /** Limiares a tentar: Otsu e, como reserva, o meio entre o papel (mediana) e os pixels mais escuros. */
  function limiaresCandidatos(gray) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const percentil = (p) => {
      const alvo = gray.length * p;
      let acc = 0;
      for (let t = 0; t < 256; t++) { acc += hist[t]; if (acc >= alvo) return t; }
      return 255;
    };
    const reserva = Math.round((percentil(0.5) + percentil(0.001)) / 2);
    const o = otsu(gray);
    return Math.abs(o - reserva) < 8 ? [o] : [o, reserva];
  }

  /** Lê o código do rodapé procurando cada quadradinho a até 3 mm do lugar (papel torto). */
  function lerCodigo(ctx) {
    const bits = L.posicoesCodigo().map((p) => {
      for (let dy = -3; dy <= 3; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          if (escuridaoQuadrado(ctx, { x: p.x + dx, y: p.y + dy }, L.CODIGO.lado) >= 0.6) return 1;
        }
      }
      return 0;
    });
    return L.decodificar(bits);
  }

  /** 2 se o rodapé tem o quadradinho do modelo novo (bolinha menor), senão 1. */
  function lerModelo(ctx) {
    const m = L.MARCA_MODELO;
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        if (escuridaoQuadrado(ctx, { x: m.x + dx, y: m.y + dy }, m.lado) >= 0.6) return 2;
      }
    }
    return 1;
  }

  /** Ajusta a grade de um formato de folha e diz que fração das linhas foi encontrada. */
  function encaixar(ctx, formato) {
    const layout = L.montar(formato.nQuestoes, formato.nAlternativas, ctx.modelo);
    const ajustes = ajustarGrade(ctx, layout);
    const achadas = ajustes.filter((a) => a.nitidez >= LIMITES.nitidez).length / ajustes.length;
    return { formato, layout, ajustes, achadas };
  }

  function lerQuestoes(ctx, encaixe) {
    const r = encaixe.layout.raio;
    const letras = L.letrasDe(encaixe.formato.nAlternativas);
    return encaixe.layout.questoes.map((q, i) => {
      const { dx, dy, nitidez } = encaixe.ajustes[i];
      const brutos = q.bolhas.map((b) => {
        const dentro = media(amostras(ctx.img, ctx.H, ctx.passo, b.x + dx, b.y + dy, 0, r * 0.7));
        const fundo = mediana(amostras(ctx.img, ctx.H, ctx.passo, b.x + dx, b.y + dy, r + 0.9, r + 1.7));
        return (fundo - dentro) / Math.max(fundo - ctx.tinta, 40);
      });
      const escores = escoresDaLinha(brutos);
      let lido = classificar(escores, letras);
      // Três ou mais pintadas: não sobra bolha vazia para comparar.
      if (brutos.filter((e) => e >= LIMITES.marcada + 0.1).length >= 3) lido = { resposta: null, estado: 'dupla' };
      else if (nitidez < LIMITES.nitidez) lido = { resposta: lido.resposta, estado: 'duvida' };
      return { numero: q.numero, dx, dy, escores: escores.map((e) => Math.round(e * 100) / 100), ...lido };
    });
  }

  /**
   * Lê uma folha.
   * @param {object} img imagem em cinza de uma página em pé, deitada ou de cabeça para baixo
   * @param {{nQuestoes:number, nAlternativas:number}} [esperado] formato do gabarito, usado só se o
   *   código do rodapé sair ilegível ou não combinar com as linhas que se veem na folha
   * @returns {{ ok: boolean, erro?: string, H?: number[], giro?: number, nQuestoes?: number,
   *   nAlternativas?: number, reserva?: string[], emBranco?: boolean,
   *   questoes?: Array<{numero:number, escores:number[], resposta:string|null, estado:string}> }}
   */
  function lerFolha(img, esperado) {
    const semCantos = { ok: false, erro: 'Não achei os quatro quadrados pretos dos cantos.' };
    const cantos = acharCantos(img);
    if (!cantos) return semCantos;
    const reserva = cantos.reserva ? [`cantos: ${cantos.reserva}`] : [];

    let melhor = null;
    for (let giro = 0; giro < 4; giro++) {
      const ctx = montarContexto(img, cantos.pontos, giro);
      if (!ctx) continue;
      const e = orientacao(ctx, 2);
      if (!melhor || e > melhor.e) melhor = { e, ctx, giro };
    }
    if (!melhor || melhor.e < 0.5) {
      return cantos.reserva ? semCantos : { ok: false, erro: 'Não consegui descobrir a orientação da folha.' };
    }
    const ctx = melhor.ctx;
    // Sem o quadrado não há medida da tinta nele: não deixa o papel passar por tinta.
    if (cantos.reserva) ctx.tinta = Math.min(ctx.tinta, 60);

    ctx.modelo = lerModelo(ctx);
    const codigo = lerCodigo(ctx);
    let encaixe = codigo ? encaixar(ctx, codigo) : null;
    if (esperado && (!codigo || codigo.nQuestoes !== esperado.nQuestoes)) {
      const outro = encaixar(ctx, { nQuestoes: esperado.nQuestoes, nAlternativas: codigo ? codigo.nAlternativas : esperado.nAlternativas });
      // Só troca se o código não explica a folha e o gabarito explica.
      if (outro.achadas >= 0.9 && (!encaixe || encaixe.achadas < 0.9)) {
        encaixe = outro;
        reserva.push('nº de questões: o do gabarito');
      }
    }
    if (!encaixe) return { ok: false, erro: 'O código do rodapé da folha está ilegível.' };
    if (cantos.reserva && encaixe.achadas < 0.8) return semCantos;

    const questoes = lerQuestoes(ctx, encaixe);
    // Quase nenhuma marca firme na folha inteira: o resto é sujeira ou faixa do scanner; não inventa resposta.
    const firmes = questoes.filter((q) => q.estado === 'ok').length;
    const emBranco = firmes <= questoes.length * 0.1;
    if (emBranco) for (const q of questoes) if (q.estado !== 'ok' && q.estado !== 'branco') Object.assign(q, { resposta: null, estado: 'duvida' });
    return {
      ok: true, modelo: ctx.modelo, H: ctx.H, giro: melhor.giro, pxPorMm: ctx.pxPorMm, reserva, emBranco,
      nQuestoes: encaixe.formato.nQuestoes, nAlternativas: encaixe.formato.nAlternativas, questoes,
    };
  }

  /** Recorta um retângulo da folha (em mm) já endireitado, com a resolução pedida. */
  function desentortar(img, H, rect, pxPorMm) {
    const width = Math.round(rect.largura * pxPorMm);
    const height = Math.round(rect.altura * pxPorMm);
    const gray = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = aplicar(H, rect.x + (x + 0.5) / pxPorMm, rect.y + (y + 0.5) / pxPorMm);
        gray[y * width + x] = pixel(img, p.x, p.y);
      }
    }
    return { width, height, gray };
  }


  /**
   * Procura as quatro âncoras numa foto em que a folha pode ocupar só parte da imagem (mesa em volta).
   * Ordem devolvida: sup.esq, sup.dir, inf.dir, inf.esq da imagem. null se não houver folha confiável.
   */
  function acharAncorasLivre(img) {
    const limiares = limiaresCandidatos(img.gray);
    const raio = Math.max(1, Math.round(Math.min(img.width, img.height) / L.PAGINA.largura * 0.9));
    // Se um risco esconde um quadrado, uma bolinha pintada pode passar por canto: por isso vale o conjunto
    // de tamanhos mais parecidos, e só se para cedo quando eles já são bem iguais.
    const desigualdade = (p) => Math.max(...p.map((c) => c.lado)) / Math.min(...p.map((c) => c.lado));
    let melhor = null;
    for (const r of [0, raio]) {
      for (const limiar of limiares) {
        const base = r ? abertura(img, limiar, 0, 0, img.width, img.height, r) : img;
        const a = ancorasNaImagemToda(base, r ? 128 : limiar);
        if (a && (!melhor || desigualdade(a) < desigualdade(melhor))) melhor = a;
        if (melhor && desigualdade(melhor) <= 1.3) return melhor;
      }
    }
    return melhor;
  }

  function ancorasNaImagemToda(img, limiar) {
    const { width: W, height: H } = img;
    const ladoPagina = Math.min(W, H) / L.PAGINA.largura * L.ANCORA_LADO;
    const min = Math.max(5, ladoPagina * 0.25), max = ladoPagina * 1.9;
    const quadrados = componentes(img, limiar, 0, 0, W, H).filter((c) => {
      const aspecto = c.largura / c.altura;
      return c.largura >= min && c.largura <= max && c.altura >= min && c.altura <= max
        && aspecto > 0.6 && aspecto < 1.67 && c.n / (c.largura * c.altura) >= 0.55;
    });
    if (quadrados.length < 4) return null;
    const area = (c) => c.n;
    const quarto = quadrados.map(area).sort((a, b) => b - a)[3];
    // Âncoras são os maiores quadrados da folha; bolinhas pintadas e o código do rodapé são menores.
    const grandes = quadrados.filter((c) => area(c) >= quarto * 0.55);
    const extremo = (f) => grandes.reduce((m, c) => (f(c) > f(m) ? c : m));
    const cantos = [
      extremo((c) => -c.cx - c.cy), extremo((c) => c.cx - c.cy),
      extremo((c) => c.cx + c.cy), extremo((c) => -c.cx + c.cy),
    ];
    if (new Set(cantos).size < 4) return null;
    const pts = cantos.map((c) => ({ x: c.cx, y: c.cy, lado: (c.largura + c.altura) / 2 }));
    return quadrilateroPlausivel(pts) ? pts : null;
  }

  /** Confere se os quatro pontos parecem os cantos de uma folha A4 vista de frente ou um pouco de lado. */
  function quadrilateroPlausivel(p) {
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const lados = [d(p[0], p[1]), d(p[1], p[2]), d(p[2], p[3]), d(p[3], p[0])];
    const curto = Math.min(lados[0] + lados[2], lados[1] + lados[3]) / 2;
    const longo = Math.max(lados[0] + lados[2], lados[1] + lados[3]) / 2;
    const razaoA4 = (L.ANCORAS[1].x - L.ANCORAS[0].x) / (L.ANCORAS[2].y - L.ANCORAS[1].y);
    const razao = curto / longo;
    if (razao < razaoA4 * 0.7 || razao > Math.min(1, razaoA4 * 1.35)) return false;
    // Cada lado oposto parecido com o outro (perspectiva moderada).
    if (Math.min(lados[0], lados[2]) / Math.max(lados[0], lados[2]) < 0.6) return false;
    if (Math.min(lados[1], lados[3]) / Math.max(lados[1], lados[3]) < 0.6) return false;
    // Convexo, sem cruzar.
    let sinal = 0;
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4];
      const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (sinal && Math.sign(z) !== sinal) return false;
      sinal = Math.sign(z);
    }
    // As quatro âncoras do mesmo tamanho (com folga para a perspectiva).
    const tam = p.map((a) => a.lado);
    if (Math.max(...tam) / Math.min(...tam) > 1.6) return false;
    // Tamanho das âncoras coerente com o tamanho da folha.
    const ladoEsperado = longo / (L.ANCORAS[2].y - L.ANCORAS[1].y) * L.ANCORA_LADO;
    return p.every((a) => a.lado > ladoEsperado * 0.45 && a.lado < ladoEsperado * 1.8);
  }

  /**
   * Endireita a folha fotografada numa página A4 em pé, como se viesse do scanner.
   * Fora da área impressa fica branco, para a mesa não confundir a leitura depois.
   * @returns {{ width, height, gray } | null}
   */
  function endireitar(img, ancorasImagem, pxPorMm) {
    let melhor = null;
    for (let giro = 0; giro < 4; giro++) {
      const ctx = montarContexto(img, ancorasImagem, giro);
      if (!ctx) continue;
      const o = L.MARCA_ORIENTACAO;
      const e = escuridaoQuadrado(ctx, o, o.lado);
      if (!melhor || e > melhor.e) melhor = { e, ctx };
    }
    if (!melhor || melhor.e < 0.5) return null;
    const pagina = desentortar(img, melhor.ctx.H, { x: 0, y: 0, largura: L.PAGINA.largura, altura: L.PAGINA.altura }, pxPorMm);
    const m = MARGEM_LIMPA;
    const x0 = Math.round(m.esquerda * pxPorMm), x1 = Math.round((L.PAGINA.largura - m.direita) * pxPorMm);
    const y0 = Math.round(m.topo * pxPorMm), y1 = Math.round((L.PAGINA.altura - m.baixo) * pxPorMm);
    for (let y = 0; y < pagina.height; y++) {
      for (let x = 0; x < pagina.width; x++) {
        if (x < x0 || x >= x1 || y < y0 || y >= y1) pagina.gray[y * pagina.width + x] = 255;
      }
    }
    return pagina;
  }

  // Faixa da borda (mm) que fica branca na página endireitada: nada impresso ali.
  const MARGEM_LIMPA = { esquerda: 3, direita: 3, topo: 3, baixo: 2 };

  return { LIMITES, paraCinza, otsu, acharAncoras, abertura, acharCantos, ajustarGrade, escoresDaLinha,
    homografia, aplicar, classificar, lerFolha, desentortar,
    acharAncorasLivre, endireitar };
});
