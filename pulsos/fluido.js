// O fluido: um só campo de correntes, que pinta o fundo e em que se nada. A favor, acelera; contra, freia; parar escorre até o atrito vencer.
// É caótico de verdade: três números (Lorenz) empurram as correntes, e o seu nado os perturba; nunca se repete.
(function (raiz) {
  'use strict';
  const Rit = typeof module !== 'undefined' ? require('./ritornelo.js') : raiz.Rit;
  const P = { MEIA: 250, ALTURA: 270, SULCO: 170, MAR: [300, 840], GIRO: 0.03, FORTE: 90, FAVOR: 0.6, CONTRA: 0.5, LADO: 0.2, NADA: 0.2, ONDULA: 0.36, LEVA: 0.32, MINIMO: 17, DURA: 4, ORBITA: 64, CEDE: 36, ATRITO: 0.28, MORRE: 11, MAX: 60, LEITO: 190, MARGEM: 40, ABRE: 0.5, SECA: 1.6, SEGUE: 1.4, COMUM: 120, RAIA: 46, FAIXA: 40 };
  const lim = (n, a, b) => Math.max(a, Math.min(b, n));
  const novo = () => ({ caos: [1, 1, 24], perdidas: [], contra: 0, tres: 0, solto: false, esteira: [], leitos: [], enlaces: [] });
  const eixo = (s) => ({ x: Math.cos(s.giro * P.GIRO), y: Math.sin(s.giro * P.GIRO) }); // o lugar da fase 3 gira com as coisas que une
  // Um giro que abraça duas pontas: ida de um lado, volta do outro.
  function abraca(x, y, ax, ay, bx, by, h) {
    const lx = bx - ax, ly = by - ay, L = Math.hypot(lx, ly), tx = lx / L, ty = ly / L, k = lim((x - ax) * tx + (y - ay) * ty, 0, L), rx = x - ax - tx * k, ry = y - ay - ty * k, d = Math.hypot(rx, ry) || 1, raia = 42;
    const v = P.SULCO * h * (d < raia ? d / raia : Math.exp(-(d - raia) / (25 + 200 * h * h))); return [-ry / d * v, rx / d * v];
  }
  // O hábito não se desfaz: ao insistir em outro rumo, a mesma corrente se abre e passa a correr pelas três coisas juntas.
  function sulca(s, x, y) {
    const h = s.sulco; if (h < 0.01) return [0, 0]; const u = eixo(s), m = P.MEIA, sx = 2500 - u.x * m, sy = 320 - u.y * m, hx = 2500 + u.x * m, hy = 320 + u.y * m, r = abraca(x, y, sx, sy, hx, hy, h * (1 - 0.3 * s.tres));
    if (s.tres < 0.01) return r;
    const nx = 2500 + u.y * P.ALTURA, ny = 320 - u.x * P.ALTURA, f = h * s.tres * 0.8, a = abraca(x, y, hx, hy, nx, ny, f), b = abraca(x, y, nx, ny, sx, sy, f); return [r[0] + a[0] + b[0], r[1] + a[1] + b[1]];
  }
  function corpos(s, semEu) { // cada coisa gira o que está perto; vizinhos giram ao contrário, como engrenagens
    const l = s.gente.filter((p) => p.visivel && (s.fim || p.cena === s.cena)).map((p, i) => ({ id: p.id, x: p.x, y: p.y, rap: p.rap, puxa: p.puxa || 0, gira: p.sentido || (i % 2 ? -1 : 1), peso: s.fim || p.cena !== 2 ? p.peso || 1 : 1 - 0.85 * s.sulco * (p.nome === 'n' ? s.tres : 1) }));
    return semEu ? l : [...l, { x: s.eu.x, y: s.eu.y, rap: s.eu.rap * 0.6, gira: 1, peso: (s.eu.pot || 1) * (1 + 0.25 * (s.eu.fluxos ? s.eu.fluxos.length : 0)) + (s.cena > 2 ? 1.8 * s.habito : 0) }];
  }
  // Onde o desejo passa, a água vai junto, no mesmo sentido: cada passagem abre um leito, que seca quando nada mais passa.
  const onde = (s, q) => (q === 'eu' ? s.eu : typeof q === 'string' ? s.gente.find((p) => p.id === q) : q), nome = (q) => (typeof q === 'string' ? q : `${Math.round(q.x)},${Math.round(q.y)}`);
  function leva(s, dt) {
    const por = new Map(s.leitos.map((l) => [l.chave, l]));
    s.contas.forEach((c) => { if (!c.de) c.de = { x: c.x, y: c.y }; const rota = c.rota || [], pts = [c.de, ...rota, c.para]; // o leito inteiro se abre de uma vez, até o fim do caminho
      pts.slice(1).forEach((b, i) => { const a = pts[i], chave = nome(a) + '>' + nome(b); let l = por.get(chave); if (!l) { l = { chave, a, b, h: 0 }; por.set(chave, l); } l.cor = c.cor; l.visto = s.t; }); });
    s.leitos = [...por.values()].filter((l) => {
      const volta = por.get(nome(l.b) + '>' + nome(l.a)), corre = s.t - l.visto < P.SEGUE && !(volta && volta.visto > l.visto); // se o sentido se inverte, vale o mais novo
      l.h += ((corre ? 1 : 0) - l.h) * Math.min(1, dt / (corre ? P.ABRE : volta ? 0.35 : P.SECA)); const a = onde(s, l.a), b = onde(s, l.b); if (!a || !b || (!corre && l.h < 0.02)) return false;
      const lx = b.x - a.x, ly = b.y - a.y; l.L = Math.hypot(lx, ly) || 1; l.x = a.x; l.y = a.y; l.tx = lx / l.L; l.ty = ly / l.L; l.pa = typeof l.a === 'string'; l.pb = typeof l.b === 'string'; return true;
    });
  }
  // Toda ligação do jogo está nesta lista: a tela desenha o que há nela, e a água faz dela um fluxo comum. Assim não existe laço sem corrente.
  function ligacoes(s) {
    const g = (id) => s.gente.find((p) => p.id === id), l = s.eu.elos.map((id) => ['eu', id, 'mao']), junta = (c, ...pares) => pares.forEach(([a, b]) => l.push([c + a, c + b, 'par']));
    if (s.fim) s.lacos.forEach(([a, b]) => l.push([a, b, 'laco']));
    if (!s.outros) {
      if (s.cena > 0 || s.ganhou) junta(0, 'ab'); if (s.cena > 1 || (s.cena === 1 && s.ganhou)) junta(1, 'sb', 'bc', 'sc'); if (s.via === 'aberto' && (s.fim || s.cena > 2)) junta(2, 'sh', 'hn', 'ns');
      if (s.cena === 1 && !s.ganhou) l.push(['1s', '1b', 'caminho']);
      ['p', 'q'].forEach((n) => { const p = g('4' + n); if (!p || p.tipo !== 'ponte') return; const o = g(n === 'p' ? '4q' : '4p'); (n === 'p' ? ['4s', '4r'] : ['4h']).forEach((id) => l.push([p.id, id, 'ponte'])); if (o.tipo === 'ponte' ? n === 'p' : n === 'q' && o.tipo === 'fonteDupla') l.push([p.id, o.id, 'ponte']); });
    }
    if (!s.outros) (s.tramas || []).forEach((t) => l.push([t.a, t.b, 'trama']));
    const vistos = new Set(); return l.filter(([a, b]) => { const c = [a, b].sort().join('-'); if (vistos.has(c)) return false; vistos.add(c); const p = a === 'eu' ? s.eu : g(a), q = g(b); return p && q && !p.vontade && !q.vontade && q.visivel; });
  }
  function enlaca(s, dt) {
    const por = new Map(s.enlaces.map((l) => [l.a + '-' + l.b, l])), agora = new Set(); ligacoes(s).forEach(([a, b]) => { if (!s.fim && b[0] !== String(s.cena)) return; const c = a + '-' + b; agora.add(c); if (!por.has(c)) por.set(c, { a, b, h: 0 }); });
    s.enlaces = [...por.values()].filter((l) => {
      const ha = agora.has(l.a + '-' + l.b); l.h += ((ha ? 1 : 0) - l.h) * Math.min(1, dt / (ha ? 0.8 : 1.4)); const a = onde(s, l.a), b = onde(s, l.b); if (!a || !b || (!ha && l.h < 0.02)) return false;
      l.L = Math.hypot(b.x - a.x, b.y - a.y) || 1; l.x = a.x; l.y = a.y; l.tx = (b.x - a.x) / l.L; l.ty = (b.y - a.y) / l.L; return true;
    });
  }
  // Fluxo comum: uma só corrente dá a volta nas duas coisas, vai por um lado e volta pelo outro. Todas giram no mesmo sentido, e três ligadas viram uma roda só.
  function noEnlace(s, x, y, u, v, meu) {
    let w = 0, a = 0, b = 0; for (let i = 0; i < s.enlaces.length; i++) {
      const l = s.enlaces[i]; if (meu && (l.a === meu || l.b === meu)) continue; const k = lim((x - l.x) * l.tx + (y - l.y) * l.ty, 0, l.L), rx = x - l.x - l.tx * k, ry = y - l.y - l.ty * k, d = Math.hypot(rx, ry) || 1; if (d > 150) continue;
      const f = l.h * (d < P.RAIA ? d / P.RAIA : Math.exp(-(((d - P.RAIA) / P.FAIXA) ** 2))); w += f; a -= ry / d * f; b += rx / d * f;
    }
    if (w < 0.01) return [u, v]; const q = Math.min(0.92, w), n = Math.max(1, w); return [u * (1 - q) + a / n * P.COMUM, v * (1 - q) + b / n * P.COMUM];
  }
  function noLeito(s, x, y, u, v) { // no meio do leito manda o desejo; para fora, a água volta aos poucos a ser só água
    let w = 0, a = 0, b = 0; for (let i = 0; i < s.leitos.length; i++) {
      const l = s.leitos[i], rx = x - l.x, ry = y - l.y, k = rx * l.tx + ry * l.ty, e = k < 0 ? -k : k > l.L ? k - l.L : 0, d = Math.abs(ry * l.tx - rx * l.ty) + e; if (d > 3 * P.MARGEM) continue;
      let f = l.h * Math.exp(-((d / P.MARGEM) ** 2)); if (l.pa) f *= lim(k / 45, 0, 1); if (l.pb) f *= lim((l.L - k) / 45, 0, 1); w += f; a += l.tx * f; b += l.ty * f; // junto dos corpos, cada um gira como sempre
    }
    if (w < 0.01) return [u, v]; const q = Math.min(1, w); return [u * (1 - q) + a / w * q * P.LEITO, v * (1 - q) + b / w * q * P.LEITO];
  }
  function campo(s, vivos, x, y, meu) { // meu: quem pergunta não é levado pelo próprio rastro
    const cx = s.fim ? 2500 : s.cena * 1000 + 500, gx = x - cx, gy = y - 320, gd = Math.hypot(gx, gy) || 1, h = s.fim ? 0 : s.sulco, [ca, cb, cc] = s.caos;
    let [u, v] = s.fim ? [0, 0] : sulca(s, x, y); u += -gy / gd * 14 * (1 - h); v += gx / gd * 14 * (1 - h);
    for (let i = 0; i < vivos.length; i++) { const p = vivos[i], dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1; if (d > 420) continue; const f = p.peso * p.gira * (26 + 190 * p.rap) * Math.exp(-d / 125) / d; u -= dy * f; v += dx * f; if (p.puxa) { const c = p.puxa * p.peso * 130 * Math.exp(-d / 130) / d; u -= dx * c; v -= dy * c; } }
    for (let i = 0; i < s.esteira.length; i++) { const r = s.esteira[i]; if (r.id === meu) continue; const dx = x - r.x, dy = y - r.y; if (dx > 110 || dx < -110 || dy > 110 || dy < -110) continue; const f = r.g * Math.max(0, 1 - (s.t - r.t) / P.DURA) * 4200 / (dx * dx + dy * dy + 500) * (1 - Math.max(Math.abs(dx), Math.abs(dy)) / 110); u -= dy * f; v += dx * f; } // o que o seu corpo revolveu
    const l = x - s.cena * 1000, mar = !s.fim && s.cena > 2 && l > P.MAR[0] && l < P.MAR[1], A = mar ? 60 : 20 * (1 - 0.6 * h);
    u += Math.sin(y * 0.019 + ca * 0.22 + s.t * (mar ? 1.2 : 0.2)) * A; v += Math.cos(x * 0.017 - cb * 0.16 + cc * 0.09) * A;
    const [ru, rv] = Rit.corrente(s, x, y), abre = Rit.dentro(s, { x, y }) ? 0.12 : 1 - 0.9 * Math.min(1, Math.hypot(ru, rv) / 60); // onde você abriu corrente, o resto cede; dentro do círculo, calmaria
    u = u * abre + ru; v = v * abre + rv; if (s.enlaces.length) [u, v] = noEnlace(s, x, y, u, v, meu); return s.leitos.length ? noLeito(s, x, y, u, v) : [u, v];
  }
  function agita(s, dt) { const [a, b, c] = s.caos, k = dt * 0.35, e = s.eu; s.caos = [a + k * 10 * (b - a) + (e.vx || 0) * 1e-5, b + k * (a * (28 - c) - b) + (e.vy || 0) * 1e-5, c + k * (a * b - 8 / 3 * c)]; }
  // Ninguém nada em linha reta nem fica parado: o corpo ondula, a corrente o leva, e ele deixa redemoinhos por onde passa.
  function nada(s, dt, dx, dy, vel, freio = 1) { // dx, dy: rumo unitário, ou zero; freio: quanto a corrente o leva
    const e = s.eu, quer = dx || dy, [u, v] = campo(s, corpos(s, true), e.x, e.y, 'eu'), m = Math.hypot(u, v) || 1, forte = Math.min(1, m / P.FORTE);
    e.ondula = (e.ondula || 0) + dt * (2.4 + Math.abs(s.caos[0]) * 0.09); const g = P.ONDULA * Math.sin(e.ondula) + s.caos[0] * 0.008, rx = dx * Math.cos(g) - dy * Math.sin(g), ry = dx * Math.sin(g) + dy * Math.cos(g), a = quer ? (rx * u + ry * v) / m : 0;
    const f = 1 + forte * (a > 0 ? P.FAVOR * a : P.CONTRA * a) - forte * P.LADO * (quer ? 1 - Math.abs(a) : 0), k = Math.min(1, dt / (quer ? P.NADA : P.ATRITO));
    e.vx = (e.vx || 0) + (rx * vel * f - (e.vx || 0)) * k; e.vy = (e.vy || 0) + (ry * vel * f - (e.vy || 0)) * k;
    const leva = P.LEVA * freio * Math.min(1, 220 / m); let x = e.vx + u * leva, y = e.vy + v * leva; const anda = Math.hypot(x, y);
    if (anda < P.MINIMO) { const h = s.t * 0.9 + s.caos[1] * 0.05; x += Math.cos(h) * (P.MINIMO - anda); y += Math.sin(h) * (P.MINIMO - anda); }
    e.x += x * dt; e.y += y * dt; e.favor = a * forte; rastro(s, dt, x, y);
    s.contra = lim(s.contra + (quer && a * forte < -0.2 ? dt / 1.5 : -dt), 0, 1); // o esforço contra a corrente vira corrente nova
  }
  function rastro(s, dt, x, y, de = s.eu, id = 'eu', raio = 14) { // redemoinhos alternados, como atrás de um peixe; tudo o que se move os deixa
    const m = Math.hypot(x, y), eu = id === 'eu', passo = eu ? 30 : 16; de.passada = (de.passada || 0) + dt * m; if (de.passada < passo || m < (eu ? 30 : 5)) return; de.passada = 0; de.lado = -(de.lado || 1);
    const novo = { id, x: de.x - x / m * raio - y / m * raio * 0.9 * de.lado, y: de.y - y / m * raio + x / m * raio * 0.9 * de.lado, g: de.lado * Math.min(1.3, eu ? m / 190 : 0.25 + m / 80), t: s.t }, vivos = s.esteira.filter((r) => s.t - r.t < P.DURA), meus = (r) => (r.id === 'eu') === eu;
    s.esteira = [...vivos.filter((r) => !meus(r)), ...[...vivos.filter(meus), novo].slice(-24)];
  }
  // As formas não têm vontade, mas interferem igual: cada uma é levada pelo que as outras, e você, revolvem, e revolve de volta.
  function correnteEm(s, p, l) { return campo(s, l.filter((c) => c.id !== p.id), p.x, p.y, p.id); }
  function cede(s, dt) {
    const l = corpos(s); s.gente.forEach((p) => {
      if (!p.visivel || p.cena !== s.cena) return; const [u, v] = correnteEm(s, p, l), k = 0.17 + 0.2 * p.rap; let x = (p.ox || 0) + (u * k - (p.ox || 0) * 0.9) * dt, y = (p.oy || 0) + (v * k - (p.oy || 0) * 0.9) * dt; const m = Math.hypot(x, y); if (m > P.CEDE) { x *= P.CEDE / m; y *= P.CEDE / m; }
      p.ox = x; p.oy = y; rastro(s, dt, (p.dx || 0) / dt, (p.dy || 0) / dt, p, p.id, 34);
    });
  }
  // Com o hábito feito, o corpo entra em órbita: contorna o que a corrente une, seja duas coisas, sejam três.
  function contorna(s, x, y) {
    const u = eixo(s), m = P.MEIA, S = [2500 - u.x * m, 320 - u.y * m], H = [2500 + u.x * m, 320 + u.y * m], N = [2500 + u.y * P.ALTURA, 320 - u.x * P.ALTURA];
    const lados = s.tres > 0.5 ? [[S, H], [H, N], [N, S]] : [[S, H]]; let melhor = null, dentro = lados.length > 1;
    lados.forEach(([a, b]) => { const lx = b[0] - a[0], ly = b[1] - a[1], k = lim(((x - a[0]) * lx + (y - a[1]) * ly) / (lx * lx + ly * ly), 0, 1), rx = x - a[0] - lx * k, ry = y - a[1] - ly * k, d = Math.hypot(rx, ry) || 1; if (lx * ry - ly * rx > 0) dentro = false; if (!melhor || d < melhor.d) melhor = { d, nx: rx / d, ny: ry / d }; });
    return dentro ? { d: -melhor.d, nx: -melhor.nx, ny: -melhor.ny } : melhor;
  }
  function orbita(s, dt) {
    const e = s.eu, { d, nx, ny } = contorna(s, e.x, e.y), volta = P.ORBITA + 10 * Math.sin(s.t * 1.1 + s.caos[0] * 0.05), r = lim((volta - d) * 1.6, -110, 110), k = Math.min(1, dt / 0.3), v = 165 * (0.92 + 0.12 * Math.sin(s.t * 0.7));
    e.vx = (e.vx || 0) + (-ny * v + nx * r - (e.vx || 0)) * k; e.vy = (e.vy || 0) + (nx * v + ny * r - (e.vy || 0)) * k; e.x += e.vx * dt; e.y += e.vy * dt; const m = Math.hypot(e.vx, e.vy) || 1; e.olhar = [e.vx / m, e.vy / m]; rastro(s, dt, e.vx, e.vy); s.contra = 0;
  }
  // O que se perde não some de uma vez: fica rondando a forma, sem se prender a nada, até morrer.
  function perde(s, onde, n, cor) { for (let i = 0; i < n; i++) s.perdidas.push({ id: onde.id || null, x: onde.x, y: onde.y, a: i * 6.283 / n + s.t * 3, r: 58 + (i % 3) * 9, t: 0, cor: cor || 'A' }); s.perdidas = s.perdidas.slice(-P.MAX); }
  function ronda(s, dt) {
    s.perdidas = s.perdidas.filter((c) => {
      const p = c.id === 'eu' ? s.eu : c.id && s.gente.find((q) => q.id === c.id), vivo = 1 - c.t / P.MORRE; c.t += dt; if (vivo <= 0) return false;
      const cx = p ? p.x : c.cx = c.cx || c.x, cy = p ? p.y : c.cy = c.cy || c.y, r = c.r + 13 * Math.sin(c.t * 2.3 + c.a); c.a += dt * (0.35 + 1.5 * vivo); c.x = cx + Math.cos(c.a) * r; c.y = cy + Math.sin(c.a) * r; c.vivo = vivo; return true;
    });
  }
  const api = { P, novo, leva, ligacoes, enlaca, eixo, sulca, corpos, campo, agita, nada, cede, correnteEm, rastro, orbita, contorna, perde, ronda };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Flu = api;
})(this);
