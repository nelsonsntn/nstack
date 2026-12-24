// Tela e teclado. O estado se lê na consistência (contorno firme ou desmanchando), na cor e no pulso. Cada repetição deposita uma camada:
// o hábito é o que se acumulou em volta de cada coisa, e em você. Nada ganha rosto.

(() => {
  const { K, criar, passo, abreFinal, eixo, quem, ligado, folga, naTrilha, noMar } = Sim, { F } = Final, DT = 1 / 60, COR = { A: '#5fb8e8', B: '#f0a13c' }, NOITE = '#14181f', OURO = '#e9c98a', CASCA = '#9aa3ad';
  const tela = document.getElementById('tela'), g = tela.getContext('2d'), lim = (n, a, b) => Math.max(a, Math.min(b, n));
  // #1 a #5 abrem cada lugar, por quem desviou; #6 abre o último, por quem ficou; #7 e #8 abrem o final aberto dos dois caminhos; #9, o despertar; #10, os outros
  const inicial = () => { const n = lim(Number(location.hash.slice(1)) || 1, 1, 10); return n > 8 ? [4, 'aberto', true, n] : n > 5 ? [4, n === 7 ? 'aberto' : 'liso', n > 6] : [n - 1, 'aberto']; };
  let s, corpo, faiscas, piscas, cauda, cacos, cam, fundo = 0, turb, guardado = null, mergulho = null, saiu = 0, sobra = 0, antes = 0, ritmo = 1 / 60, contempla = false;
  const dedal = matchMedia('(pointer: coarse)').matches; let leve = dedal ? 0.6 : 1;
  // Num aparelho em pé, o mundo se deita: a direita dele é o baixo da tela. Como não há nada escrito, não se nota.
  const deitado = () => innerHeight > innerWidth, vw = () => (deitado() ? innerHeight : innerWidth), vh = () => (deitado() ? innerWidth : innerHeight), nitidez = () => Math.min(devicePixelRatio || 1, dedal ? 2 : 3), vira = (x, y) => (deitado() ? [y, -x] : [x, y]);
  function comeca([lugar, via, final, tarde]) { turb = criaTurbilhao(); guardado = null; mergulho = null; saiu = 0; s = criar(lugar, via); if (final) abreFinal(s); if (tarde === 9) { s.livre = F.DESPERTA - 3; s.eu.andou = true; } if (tarde === 10) s = Outros.cria(s); corpo = {}; faiscas = []; piscas = []; cauda = []; cacos = []; cam = { x: lugar * K.LARG + 500, y: 320, larg: K.LARG }; }
  comeca(inicial());
  const teclas = new Set(), DIR = { ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowDown: [0, 1], KeyS: [0, 1], ArrowUp: [0, -1], KeyW: [0, -1] };
  // C: só olhar. O ser segue a corrente, nada se cobra, nada avança, e a vista passeia. C de novo, ou andar, devolve.
  function olha(sim) { contempla = sim; teclas.clear(); tela.style.cursor = sim ? 'none' : ''; }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Som.inicia(); if (DIR[e.code]) { if (contempla && !e.repeat) olha(false); if (!contempla) teclas.add(e.code); e.preventDefault(); }
    if (!e.repeat && e.code === 'KeyM') Som.alternaMudo();
    if (!e.repeat && e.code === 'KeyC') olha(!contempla);
    if (!e.repeat && e.code === 'KeyR') olha(false);
    if (!e.repeat && e.code === 'KeyR') comeca(s.outros ? [4, s.via, true, 10] : s.fim ? [0, 'aberto'] : [s.cena, s.via]);
  });
  addEventListener('keyup', (e) => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear());
  addEventListener('hashchange', () => comeca(inicial())); addEventListener('pointerdown', () => Som.inicia());
  addEventListener('pointerup', () => Som.inicia()); tela.addEventListener('contextmenu', (e) => e.preventDefault());
  const mao = Toque.cria(tela, { olhar: () => olha(!contempla), sair: () => olha(false), contemplando: () => contempla });
  function entrada() { // teclas; senão o dedo
    const d = daTecla(); if (d.dx || d.dy) return d; const p = !mergulho && mao.dedo(); if (contempla || !p) return { dx: 0, dy: 0 };
    const z = vistaZ(cam.larg), [x, y] = vira(p.x - innerWidth / 2, p.y - innerHeight / 2), dx = cam.x + x / z - s.eu.x, dy = cam.y + y / z - s.eu.y; return Math.hypot(dx, dy) > 16 ? { dx, dy } : { dx: 0, dy: 0 };
  }
  const daTecla = () => { let dx = 0, dy = 0; new Set([...teclas].map((t) => DIR[t].join())).forEach((d) => { const [x, y] = d.split(',').map(Number); dx += x; dy += y; }); [dx, dy] = vira(dx, dy); return { dx, dy }; };
  window.pulsos = { get estado() { return s; }, get mergulho() { return mergulho && mergulho.t / mergulho.dura; }, avanca(seg) { for (let t = 0; t < seg; t += DT) umPasso(); desenha(); } };

  const daFonte = (p) => p.tipo === 'fonte' || p.tipo === 'fonteDupla';
  const de = (p) => (corpo[p.id] = corpo[p.id] || { pulo: 0, vida: p.vida, nasce: p.visivel ? 1 : 0 });
  // Quantas camadas algo juntou.
  const doRitmo = (rap) => Math.max(0, 0.42 - rap) * 26; // no final, camadas são lentidão acumulada
  function camadas(cena, id) { // só no final, e nada se fecha em volta da '1b'
    if (!s.fim || id === '1b') return 0;
    return doRitmo(id === 'eu' ? s.eu.rap : s.gente.find((p) => p.id === id).rap);
  }
  function solta(x, y, n, forca, cor) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = forca * (0.4 + Math.random()); faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, cor }); } }
  function eventos() {
    s.eventos.forEach((e) => {
      Som.evento(e, s); const p = s.gente.find((q) => q.id === e.id), eu = s.eu;
      if (p && e.tipo === 'come') de(p).pulo = Math.max(de(p).pulo, 0.35);
      if (p && /nasce|festa/.test(e.tipo)) { de(p).pulo = 1.4; solta(p.x, p.y, 26, 170, COR.A); if (s.cena === 4) solta(p.x, p.y, 16, 170, COR.B); }
      if (p && e.tipo === 'muda') { solta(p.x, p.y, 30, 220, '#c9ced6'); de(p).pulo = 1; }
      if (e.tipo === 'mais') solta(eu.x, eu.y, 18, 130, eu.fluxos[eu.fluxos.length - 1].cor);
      if (e.tipo === 'laco') solta(eu.x, eu.y, 24, 200, OURO);
      if (e.tipo === 'fio') solta((eu.x + naTrilha(s).x) / 2, (eu.y + naTrilha(s).y) / 2, 7, 130, OURO);
      if (e.tipo === 'solta') solta(eu.x, eu.y, 34, 260, OURO);
      if (e.tipo === 'onda') solta(eu.x, eu.y, 8, 120, '#c9a6ff');
      if (e.tipo === 'colapso') cacos = Array.from({ length: 28 }, () => { const a = Math.random() * 6.283, d = Math.random() * 90; return { x: eu.x, y: eu.y, ax: eu.x + Math.cos(a) * d, ay: eu.y + Math.sin(a) * d }; });
    });
  }
  const POR_SEGUNDO = [3, 3, 9, 26, 26];
  function agitaCaos() {
    if (s.fim) { s.gente.forEach((p) => { if (p.rap > 0.6 && !s.outros && Math.random() < (p.rap - 0.55) * 5 * DT) piscas.push({ x: p.x + (Math.random() - 0.5) * 170, y: p.y + (Math.random() - 0.5) * 170, lados: Math.floor(3 + Math.random() * 5), r: 7 + Math.random() * 14, t: 0, dura: 0.3 + Math.random() * 0.6, giro: Math.random() * 6 }); }); piscas = piscas.filter((p) => (p.t += DT) < p.dura); return; } // formas que surgem e somem; uma corrente que passa por perto as sustenta um pouco
    const calma = s.cena === 2 ? 1 - 0.95 * s.habito * (0.4 + 0.6 * Math.min(1, s.liso / 4)) : s.cena >= 3 && s.via === 'liso' ? 0.7 : 1;
    if (Math.random() < POR_SEGUNDO[s.cena] * calma * DT) {
      const x0 = s.cena * K.LARG, mar = s.cena >= 3, n = s.cena === 0 && Math.random() < 0.7 ? quem(s, 'b') : s.cena === 2 && Math.random() < 0.4 && quem(s, 'n').visivel ? quem(s, 'n') : null;
      const x = n ? n.x + (Math.random() - 0.5) * 220 : mar ? x0 + K.MAR[0] + 20 + Math.random() * (K.MAR[1] - K.MAR[0] - 40) : x0 + Math.random() * 1000, y = n ? n.y + (Math.random() - 0.5) * 220 : Math.random() * 640;
      piscas.push({ x, y, lados: [0, 3, 4, 5, 6, 7][Math.floor(Math.random() * 6)], r: 8 + Math.random() * 20, t: 0, dura: 0.35 + Math.random() * 0.8, giro: Math.random() * 6 });
    }
    piscas = piscas.filter((p) => { const tocada = s.contas.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 45) || (s.eu.fila.length && Math.hypot(s.eu.x - p.x, s.eu.y - p.y) < 70); p.quente = tocada; p.t += DT * (tocada ? 0.25 : 1); return p.t < p.dura; });
  }
  let conta2 = 0;
  function seguem() { // os fios em volta de você mostram o que leva, na ordem
    const eu = s.eu; let i = 0; const velhos = cauda; // cada fio guarda o seu lugar: o de dentro é o que veio primeiro
    cauda = eu.fila.map((cor) => { while (i < velhos.length && velhos[i].cor !== cor) i++; return i < velhos.length ? velhos[i++] : { cor, x: eu.x, y: eu.y, r: 74, a: Math.random() * 6.283, t: 0 }; });
    cauda.forEach((c, j) => { const k = Math.min(1, DT * (16 - 1.6 * j)); c.x += (eu.x - c.x) * k; c.y += (eu.y - c.y) * k; c.r += (35 + j * 6.5 - c.r) * DT * 5; c.a += DT * (2.6 - 0.22 * j); c.t += DT; });
    const cs = corpo.correntes = corpo.correntes || []; s.contas.forEach((c) => { if (!cs.some((f) => f.c === c)) cs.push({ c, h: [[c.x, c.y]], q: Math.random() * 6 }); }); // o que passa de um a outro deixa um fio
    const voando = new Set(s.contas); conta2 = (conta2 + 1) % 2; if (conta2 === 0) corpo.correntes = cs.filter((f) => { const vai = voando.has(f.c); if (vai) f.h.push([f.c.x, f.c.y]); if (!vai || f.h.length > 15) f.h.shift(); return f.h.length > 1 || vai; });
  }
  // Mergulho: a vista entra no corpo de quem joga, e dentro dele está a mesma estrutura. No fim do último lugar, abre-se de dentro;
  // depois, quem fica quieto entra de novo, e de novo.
  const RAIO = 24, LFIM = F.X1 - F.X0, vistaZ = (larg) => Math.min(vw() / larg, vh() / (larg * 0.64));
  const escala = () => RAIO / (1.04 * Math.hypot(innerWidth, innerHeight) / 2 / vistaZ(LFIM)); // o corpo tem de cobrir a tela inteira
  const mundo = () => ({ s, corpo, faiscas, piscas, cauda, cacos, turb, fundo });
  const veste = (m) => { ({ s, corpo, faiscas, piscas, cauda, cacos, turb, fundo } = m); };
  function mergulha(fora, dura, dentro) { mergulho = { fora, dentro, de: { ...cam }, t: 0, dura }; Som.evento({ tipo: dentro ? 'emerge' : 'mergulha', id: 'eu' }, s); }
  function mergulhando() {
    const ultimo = !s.fim && s.cena === K.LUGARES - 1 && s.ganhou;
    if (ultimo && contempla) guardado = null;
    if (ultimo && !contempla && s.t - s.ganhou - s.adia > K.ESPERAS[4] - 0.1 && !guardado) guardado = structuredClone(s);
    if (s.fim && guardado) { // o lugar que se deixa fica por fora; o que se abre está dentro
      const fora = { ...mundo(), s: guardado, piscas: [], faiscas: [] }; guardado = null; turb = criaTurbilhao(); corpo = {}; faiscas = []; piscas = []; cauda = []; mergulha(fora, 9);
    }
    if (s.sai && !mergulho) { // a vista sai: o mundo inteiro cabia neste corpo, e ele não está só
      const dentro = mundo(); s = Outros.cria(s); turb = criaTurbilhao(); corpo = {}; faiscas = []; piscas = []; cauda = []; cam = { x: 2500, y: 320, larg: LFIM }; mergulha(null, 11, dentro); condensa();
    }
    if (s.fim && !s.outros && !s.sai && !(s.livre > F.DESPERTA) && !mergulho && s.reune >= F.ESPERA + F.REUNE && s.eu.ocioso > 12 && s.t - saiu > 14) mergulha(null, 10);
    if (!mergulho) return; mergulho.t += DT;
    const m = mergulho.fora || mergulho.dentro; if (m) { m.s.t += DT; m.s.giro += DT; m.s.eu.fase += DT * 3; m.s.gente.forEach((p) => { p.fase += DT * (0.25 + 6 * p.rap); }); m.turb.passo(m.s, DT); const aqui = mundo(); veste(m); condensa(); veste(aqui); }
    if (mergulho.t >= mergulho.dura) { mergulho = null; saiu = s.t; cam = { x: 2500, y: 320, larg: LFIM }; }
  }
  function umPasso() {
    s.contempla = contempla; passo(s, DT, entrada()); mergulhando(); eventos(); agitaCaos(); seguem(); turb.passo(s, DT, leve); condensa();
    s.gente.forEach((p) => { const c = de(p); c.vida += (p.vida - c.vida) * DT * 4; c.pulo = Math.max(0, c.pulo - DT); if (p.visivel) c.nasce = Math.min(1, c.nasce + DT); });
    faiscas = faiscas.filter((f) => { f.x += f.vx * DT; f.y += f.vy * DT; f.vx *= 0.97; f.vy *= 0.97; return (f.t += DT) < 1; });
    if (s.eu.colapso) cacos.forEach((c) => { const volta = s.eu.colapso < 0.7, ax = volta ? s.cena * K.LARG + (s.margem === 'e' ? 240 : 900) : c.ax, ay = volta ? s.eu.y : c.ay; c.x += (ax - c.x) * DT * 6; c.y += (ay - c.y) * DT * 6; });
    const quente = s.fim ? lim(0.75 - s.gente.reduce((n, p) => n + p.rap, 0) / s.gente.length * 1.3, 0, 1) : s.cena === 2 ? s.sulco * (1 - 0.45 * s.tres) : s.cena > 2 ? (s.via === 'liso' ? 0.7 : 0.35) : 0; fundo += (quente - fundo) * DT;
    if (!mergulho && contempla) { // a vista respira devagar e passeia em torno de você
      const cheia = s.fim ? LFIM : K.LARG, cx = s.fim ? 2500 : s.cena * K.LARG + 500, larg = cheia * (0.72 + 0.2 * Math.cos(s.t * 0.09)), sobraX = (cheia - larg) / 2, sobraY = sobraX * 0.64;
      const ax = cx + lim(s.eu.x - cx + Math.sin(s.t * 0.07) * 90, -sobraX, sobraX), ay = 320 + lim(s.eu.y - 320 + Math.sin(s.t * 0.11) * 60, -sobraY, sobraY); cam.x += (ax - cam.x) * DT * 0.35; cam.y += (ay - cam.y) * DT * 0.35; cam.larg += (larg - cam.larg) * DT * 0.3;
    } else if (!mergulho) { const ax = s.fim ? 2500 : janela() * K.LARG + 500, al = s.fim ? LFIM : K.LARG; cam.x += (ax - cam.x) * DT * 2.2; cam.y += (320 - cam.y) * DT * 2.2; cam.larg += (al - cam.larg) * DT * 1.4; }
  }

  const ruido = (i, q) => Math.sin(i * 12.9 + s.t * (5 + (i % 5)) + q) * Math.cos(i * 4.7 - s.t * (3 + (i % 3)));
  function contorno(x, y, r, lados, solto, giro, q) {
    const N = 40; g.beginPath();
    for (let i = 0; i < N; i++) {
      const a = i * 6.2832 / N; let R = r;
      if (lados) { const f = 6.2832 / lados, b = ((a % f) + f) % f - f / 2; R = r * (lados === 3 ? 0.68 : 0.92) * Math.cos(f / 2) / Math.cos(b) * (1 / Math.cos(f / 2)) ** 0.45; }
      R *= 1 + solto * 0.55 * ruido(i, q); const b = a - Math.PI / 2 + giro; g.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R);
    }
    g.closePath();
  }
  // v: consistência. Firme e cheio com 1; perto de 0, contorno solto, falho, soltando grãos.
  function massa(x, y, r, lados, v, cor, q, giro = 0) {
    if (derrete > 0) { // o cheio recolhe por baixo dos fios, que são feitos dele
      if (!base) { g.fillStyle = cor; base = { r, lados, giro, cor: /^#/.test(g.fillStyle) ? g.fillStyle : '#aeb6cc' }; }
      r *= 1 - 0.9 * suave(derrete, 0.2, 0.8); if (derrete > 0.8) return;
    }
    const solto = lim(1 - v, 0, 1); g.lineJoin = 'round'; contorno(x, y, r, lados, solto, giro, q);
    g.fillStyle = cor; g.globalAlpha = 0.12 + 0.88 * v ** 1.5; g.fill(); g.globalAlpha = 0.45 + 0.55 * v; g.strokeStyle = cor; g.lineWidth = 3; if (v < 0.5) g.setLineDash([5 + 30 * v, 12 - 14 * v]); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < solto * 12; i++) { const k = (s.t * (0.5 + (i % 4) * 0.13) + i * 0.37) % 1, a = i * 2.4 + q; g.globalAlpha = (1 - k) * solto; g.beginPath(); g.arc(x + Math.cos(a) * r * (0.9 + 1.1 * k), y + Math.sin(a) * r * (0.9 + 1.1 * k), 2.6, 0, 7); g.fillStyle = cor; g.fill(); }
    g.globalAlpha = 1;
  }
  function cometa(x, y, r, rap, fase, cor) { // a velocidade, igual em tudo: um risco que dá voltas, longo no rápido, quase um ponto no lento
    const a = fase * 1.1, l = 0.12 + 2.6 * rap; g.strokeStyle = cor; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.globalAlpha = (0.85 - i * 0.2) * (1 - suave(derrete, 0, 0.5)); g.lineWidth = 3.4 - i * 0.6; g.beginPath(); g.arc(x, y, r, a - l * (i + 1) / 4, a - l * i / 4); g.stroke(); } g.globalAlpha = 1;
  }
  function deposito(x, y, r, n, passo, q, fase) { // as de dentro já se fecharam; as de fora ainda têm abertura
    g.lineCap = 'round';
    for (let i = 0; i < Math.ceil(n); i++) {
      const idade = n - i, abre = Math.max(0, 2.6 - idade * 0.5), a = q + i * 2.4 + fase * 0.12, viva = Math.min(1, idade);
      g.globalAlpha = viva * (0.45 + 0.5 * Math.min(1, idade / 5)); g.strokeStyle = i % 3 === 2 ? OURO : CASCA; g.lineWidth = passo * 0.5; g.beginPath(); g.arc(x, y, r + (i + 1) * passo + (1 - viva) * 14, a, a + 6.2832 - abre); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // Nada corre em grãos: tudo o que passa é fio. O azul é cheio; o laranja, aberto no meio, para se distinguirem também sem a cor.
  function risca(cor, larg, alfa, traca) { g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = alfa; g.strokeStyle = COR[cor] || COR.A; g.lineWidth = larg; g.beginPath(); traca(); g.stroke(); if (cor === 'B' && larg > 3) { g.globalAlpha = alfa * 0.85; g.strokeStyle = '#3a2a18'; g.lineWidth = larg * 0.34; g.stroke(); } g.globalAlpha = 1; }
  function fita(cor, x, y, raio, a0, abre, larg, alfa = 1) { risca(cor, larg, alfa, () => { for (let i = 0; i <= 8; i++) { const a = a0 + abre * i / 8, r = raio + 1.6 * Math.sin(a * 3 + s.t * 2.2 + raio); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }); }
  function correntes() {
    (corpo.correntes || []).forEach((f) => { const n = f.h.length; if (n < 2) return;
      const p = f.h.map(([x, y], i) => { const [ax, ay] = f.h[Math.max(0, i - 1)], [bx, by] = f.h[Math.min(n - 1, i + 1)], m = Math.hypot(bx - ax, by - ay) || 1, o = 5 * Math.sin(i * 0.55 - s.t * 7 + f.q) * Math.sin(Math.PI * i / (n - 1)); return [x - (by - ay) / m * o, y + (bx - ax) / m * o]; });
      const traca = (de) => () => p.slice(de).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); risca(f.c.cor, 4.5, 0.45, traca(0)); risca(f.c.cor, 7, 0.9, traca(Math.floor(n * 0.45))); });
  }
  function orbita(x, y, r, cores, n, giro) { const cai = suave(derrete, 0.05, 0.6); if (cai >= 1) return; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n + giro; fita(cores[i % cores.length], x, y, (r + 13) * (1 - 0.75 * cai), a + cai * 2.5, 0.62, 5 - 2 * cai); } }
  function braco(x1, y1, x2, y2, tensao, cor) {
    const f = suave(flui((x1 + x2) / 2, (y1 + y2) / 2), 0.1, 0.9); if (f > 0) Condensado.fio(g, x1, y1, x2, y2, cor || '#f2f0e8', s.t, f); if (f >= 1) return; g.globalAlpha = 1 - f;
    g.strokeStyle = cor || '#f2f0e8'; g.lineWidth = 3.5 - 2 * tensao; g.lineCap = 'round'; if (tensao > 0.8) g.setLineDash([9, 6]);
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 30 * (1 - tensao) * Math.min(1, Math.hypot(x2 - x1, y2 - y1) / 200), x2, y2); g.stroke(); g.setLineDash([]); if (f > 0) g.globalAlpha = 1;
  }
  function abre(x, y, r, d, eu) { // duas bordas que se afastam para quem chega, e um fio que procura
    const k = lim((210 - d) / 80, 0, 1), a = Math.atan2(eu.y - y, eu.x - x), v = 0.25 + 0.6 * k; g.strokeStyle = OURO; g.lineCap = 'round'; g.globalAlpha = k; g.lineWidth = 3.5;
    [[a + v, a + v + 1], [a - v - 1, a - v]].forEach(([de0, ate0]) => { g.beginPath(); g.arc(x, y, r + 12, de0, ate0); g.stroke(); });
    g.globalAlpha = 0.6 * k; g.lineWidth = 1.5; g.setLineDash([2, 8]); g.beginPath(); g.moveTo(x, y); g.lineTo(eu.x, eu.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  // No fim da fase 5 o segredo se mostra: 0, formas; 1, só fluido. Começa na forma que se completou e se alastra pelo lugar.
  const { suave } = Condensado, revelando = () => s.cena === 4 && s.ganhou && !s.fim;
  function flui(x, y) { if (s.fim) return 1; if (!revelando()) return 0; const h = quem(s, 'h'); return lim((s.t - s.ganhou - 0.5 - Math.hypot(x - h.x, y - h.y) / 330) / 4.2, 0, 1); }
  let derrete = 0, base = null, semEu = false, soltou = false;
  const raioDe = (p) => (p.tipo === 'outro' ? 24 * (0.55 + 0.45 * p.pot) : p.raio ? p.raio * (0.92 + 0.1 * (p.peso || 1)) : daFonte(p) ? 36 : p.tipo === 'ponte' ? 30 : p.tipo === 'nucleo' ? 30 : 30 + 16 * p.vida);
  const tintas = (p) => (p.tintas ? p.tintas : p.puxa ? ['#2c3350', '#3d4468', '#232842', '#565a86'] : p.tipo === 'natureza' ? (p.rap < 0.4 ? ['#4f6b5e', '#6d8a72', '#3d5550', '#82977a'] : ['#3f7485', '#5b96a3', '#2f5a6e', '#7fb0b0']) : daFonte(p) ? ['#e6d2bf', '#d9c3b0', '#b99a82', '#f3e6d8', COR[p.cor], p.tipo === 'fonteDupla' ? COR.B : COR[p.cor]] : p.tipo === 'nucleo' || p.vida < 0.5 ? ['#7a5f86', '#9a7ba6', '#574a6e', '#b98fa0'] : [['#d8ccb2', '#f0e6cf', '#b8a888', '#c9a98a'], ['#cfc6b4', '#ece4d2', '#a99a86', '#a9b7b4'], ['#ddcda6', '#f3e8c8', '#bfa06a', '#c98f5a']][p.cena % 3]);
  function condensa() {
    if (!s.fim && !revelando()) return; const e = s.eu;
    s.gente.forEach((p) => { if (!p.visivel) return; const c = de(p), jeito = p.tipo + (p.vida < 0.5); if (c.jeito !== jeito && !(c.fios && !s.fim)) { const novas = tintas(p); c.fios = c.fios ? c.fios.map((f) => ({ ...f, c: novas[Math.floor(Math.random() * novas.length)] })) : Condensado.cria(novas); c.jeito = jeito; } Condensado.passo(c.fios, p, raioDe(p), e, DT, suave(flui(p.x, p.y), 0.05, 0.7)); });
    corpo.eu = corpo.eu || { fios: Condensado.cria(['#ffffff', '#f4f6fb', '#dfe5f2', '#ffffff', '#c7d3e6']) }; corpo.eu.fios.forEach((f) => { f.vx -= (e.vx || 0) * DT * 2.2 * f.r; f.vy -= (e.vy || 0) * DT * 2.2 * f.r; }); Condensado.passo(corpo.eu.fios, e, 24, e, DT, suave(flui(e.x, e.y), 0.05, 0.7)); // o corpo se alonga para trás do nado
  }
  function coisa(p) {
    const f = flui(p.x, p.y), c = corpo[p.id]; if (f < 1) { derrete = f; base = null; solida(p); derrete = 0; if (f > 0 && c) c.base = { ...(c.base || base), r: base ? base.r : 30 }; }
    if (f > 0 && p.visivel && c && c.fios) { const r = raioDe(p) * (1 + 0.04 * Math.sin(p.fase + p.x) + 0.12 * Math.sin(c.pulo * 9) * Math.min(1, c.pulo * 2)); Condensado.desenha(g, c.fios, p, r, daFonte(p) ? 0 : p.lados, p.x * 0.001, f, c.base); const d = Math.hypot(s.eu.x - p.x, s.eu.y - p.y) || 1; if (s.fim && !p.vontade && p.tipo !== 'natureza' && !ligado(s, p) && d < 150) abre(p.x, p.y, r, d, s.eu); }
  }
  function solida(p) {
    if (!p.visivel) return; const c = de(p), eu = s.eu, v = c.vida, k = 0.2 + 0.8 * c.nasce, bate = 1 + 0.05 * Math.sin(p.fase + p.x) + 0.14 * Math.sin(c.pulo * 9) * Math.min(1, c.pulo * 2);
    const cai = suave(derrete, 0.05, 0.6), fonte = s.gente.find((q) => q.cena === p.cena && q.tipo === 'fonte'), d = Math.hypot(eu.x - p.x, eu.y - p.y) || 1, q = p.x * 0.7;
    let r, { x, y } = p;
    if (p.tipo === 'fonte') { r = 36 * bate; massa(x, y, r, 0, 1, '#d9c3b0', q); orbita(x, y, r, [p.cor], 6, p.fase * 0.35); }
    else if (p.tipo === 'fonteDupla') { r = 30 * bate; massa(x, y, r, 0, 1, '#d9c3b0', q); orbita(x, y, r, ['A', 'B'], 6, p.fase * 0.35); }
    else if (p.tipo === 'ponte') { r = 26 * bate; ponte(p); massa(x, y, r, 4, p.vida, '#e8e2f5', q, p.fase * 0.3); }
    else if (p.tipo === 'nucleo') { // ainda não é nada: troca de forma sem parar, até algo o sustentar
      r = (22 + 26 * v) * k * bate; const n = Math.floor(s.t * (3.2 - 2.6 * v) + p.x); massa(x, y, r, [3, 0, 5, 4, 7, 6][n % 6], 0.12 + 0.6 * v, p.nome === 'n' ? '#c9a6ff' : '#aeb6cc', q + n, n);
      if (p.cena === 4) ['A', 'B'].forEach((cor, j) => { for (let i = 0; i < p.recebeu[cor]; i++) { const a = s.t * 1.5 + i * 3.14 + j * 1.57; fita(cor, x, y, r + 14, a, 0.95, 6); } });
    } else {
      const falta = 1 - v; if (fonte && !s.fim && v < 0.6 && p.cena < 3) { const f = Math.hypot(fonte.x - x, fonte.y - y); x += (fonte.x - x) / f * 16 * falta; y += (fonte.y - y) / f * 16 * falta; } // pende para de onde vem a corrente
      r = (30 + 18 * v) * bate; massa(x, y, r, p.lados, v, `hsl(${40 - 170 * (1 - v)} ${12 + 20 * v}% ${42 + 36 * v}%)`, q);
      if (p.cena === 4 && p.nome === 'h' && !s.fim && cai < 1) ['A', 'B'].forEach((cor, j) => { for (let i = 0; i < K.CABE; i++) { const a = -Math.PI / 2 + (j ? -1 : 1) * (0.3 + i * 0.6); fita(cor, x, y, 70 * (1 - 0.8 * cai), a + cai * 2 - 0.2, 0.4, 8 - 3 * cai, i < p.recebeu[cor] ? 1 : 0.22 * (1 - cai)); } }); g.globalAlpha = 1;
    }
    if (p.tipo !== 'nucleo' && !(p.cena === 2 && p.nome === 'n')) deposito(x, y, r + (daFonte(p) ? 18 : 4), camadas(p.cena, p.id), 5, p.x, p.fase); cometa(x, y, r + (daFonte(p) ? 20 : 7), p.rap, p.fase, '#dfe5f2');
    if (!ligado(s, p) && (s.fim ? d < 150 : s.cena === p.cena && !s.ganhou && d < 210)) abre(x, y, r + (daFonte(p) ? 8 : 0), d, eu);
  }
  function ponte(p) { // braços longos que se prendem sozinhos
    const em = (n) => s.gente.find((q) => q.id === '4' + n), h = em('h'), q = em('q'), pp = em('p');
    const alvos = p.nome === 'p' ? [em('s'), em('r'), q.tipo === 'ponte' ? q : null] : [h, ['ponte', 'fonteDupla'].includes(pp.tipo) ? pp : null];
    alvos.filter(Boolean).forEach((a) => braco(p.x, p.y, a.x, a.y, 0.4, '#e8e2f5'));
  }
  function caminhos() { // por onde a corrente vai sozinha
    if (s.cena !== 1 || s.ganhou) return; const f = quem(s, 's'), b = quem(s, 'b'); g.strokeStyle = COR.A; g.lineWidth = 1.5; g.globalAlpha = ligado(s, f) ? 0.08 : 0.4; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(b.x, b.y); g.stroke(); g.globalAlpha = 1;
  }
  const margemCor = () => `rgb(${28 + 30 * fundo} ${33 + 12 * fundo} ${43 - 5 * fundo})`;
  function mar(firme = 1) { // margens firmes, caos no meio
    if (s.cena < 3 && cam.x < 2600) return; const borda = (x, l) => { g.beginPath(); g.moveTo(l, -400); for (let y = -400; y <= 1040; y += 20) g.lineTo(x + Math.sin(y * 0.03 + s.t * 1.3) * 7 + Math.sin(y * 0.071 - s.t) * 5, y); g.lineTo(l, 1040); g.closePath(); g.fill(); };
    const sobe = s.fim ? 0 : 400;
    [3, 4].forEach((c) => { const x = c * K.LARG; g.save(); g.beginPath(); g.rect(x, -sobe, 1000, 640 + 2 * sobe); g.clip(); g.globalAlpha = firme; g.fillStyle = '#0d1016'; g.fillRect(x, -sobe, 1000, 640 + 2 * sobe); g.fillStyle = margemCor(); borda(x + K.MAR[0], x); borda(x + K.MAR[1], x + 1000); g.restore(); });
    if (!s.fim) { g.fillStyle = margemCor(); g.globalAlpha = firme * lim((cam.x - 2700) / 700, 0, 1); g.fillRect(2500, -sobe, 501, 640 + 2 * sobe); g.globalAlpha = firme; g.fillRect(4999, -sobe, 500, 640 + 2 * sobe); g.globalAlpha = 1; } // em tela comprida, a margem segue até a borda
    s.restos.forEach((r, i) => { g.fillStyle = margemCor(); g.globalAlpha = 0.55; g.beginPath(); g.arc(r.x, r.y, 60, 0, 7); g.fill(); g.globalAlpha = 1; massa(r.x, r.y, 9, 3 + (i % 4), 0.9, '#dfe5f2', i, i); });
  }
  function onda() { const n = s.gente.find((q) => q.id === '2n'); if (s.cena !== 2 || !n.visivel || s.ganhou || s.solto) return; const r = s.onda * K.ONDA_VEL; if (r > 620) return; g.strokeStyle = '#c9a6ff'; g.globalAlpha = 0.65 * (1 - r / 640); g.lineWidth = 4; g.setLineDash([26, 9, 5, 9]); g.beginPath(); g.arc(n.x, n.y, r, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  function eu() {
    const e = s.eu, r = 24; if (e.colapso) { g.fillStyle = '#fff'; cacos.forEach((c) => { g.beginPath(); g.arc(c.x, c.y, 4, 0, 7); g.fill(); }); return; }
    cauda.forEach((c) => fita(c.cor, c.x, c.y, c.r, c.a, 2.1, 5, Math.min(1, c.t * 3)));
    const m = Math.hypot(...e.olhar) || 1, anda = e.ocioso < 0.1 ? 4 : 0; // sob o fluido final, some
    const f = flui(e.x, e.y); if (f >= 1) { const R = r * (e.pot ? 0.55 + 0.45 * e.pot : 1); if (corpo.eu) Condensado.desenha(g, corpo.eu.fios, e, R, 0, 0); if (e.fluxos) companhia(e, R); if (!e.andou && s.t > 0.8 && !mergulho) setas(e.x, e.y + 78); return; }
    derrete = f; base = null;
    massa(e.x + e.olhar[0] / m * anda, e.y + e.olhar[1] / m * anda, r, 0, 0.15 + 0.85 * e.coesao, '#ffffff', 1); deposito(e.x, e.y, r - 2, camadas(s.cena, 'eu'), 3, 1, e.fase); cometa(e.x, e.y, r + 6, e.rap, e.fase, '#ffffff'); derrete = 0; if (f > 0 && corpo.eu) { corpo.eu.base = corpo.eu.base || { r, lados: 0, giro: 0, cor: '#ffffff' }; Condensado.desenha(g, corpo.eu.fios, e, r, 0, 0, f, corpo.eu.base); } encaixes(e); if (!e.andou && s.t > 0.8) setas(e.x, e.y + 78);
  }
  function companhia(e, R) { // o que nasceu de um choque fica com você: correntes que o acompanham, da cor de quem as abriu com você
    g.lineCap = 'round'; e.fluxos.forEach((f, i) => { const n = suave(s.t - f.nasceu, 0, 2.5), raio = R + (10 + i * 8) * n + 3 * Math.sin(s.t * 1.3 + i); g.strokeStyle = f.cor; [0, 2.3, 4.1].forEach((d, j) => { g.globalAlpha = n * (0.9 - j * 0.2); g.lineWidth = 5 - j; g.beginPath(); g.arc(e.x, e.y, raio, f.a + d, f.a + d + 1.1 + 0.4 * Math.sin(s.t * 0.8 + j)); g.stroke(); }); }); g.globalAlpha = 1;
  }
  function encaixes(e) { // na borda, no lado de quem está ligado
    e.elos.forEach((id) => { const p = s.gente.find((q) => q.id === id), a = Math.atan2(p.y - e.y, p.x - e.x); g.strokeStyle = '#3c7a5a'; g.lineWidth = 6; g.lineCap = 'butt'; g.beginPath(); g.arc(e.x, e.y, 21, a - 0.35, a + 0.35); g.stroke(); });
  }
  function dedinho() { // no aparelho, em vez das teclas: um toque que se afasta do ser, chamando
    const f = (s.t * 0.45) % 1, n = Math.sin(f * Math.PI), x = s.eu.x + 40 + 120 * suave(f, 0.15, 0.85), y = s.eu.y; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 2.5; g.globalAlpha = 0.28 * n; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.globalAlpha = 0.8 * n; g.beginPath(); g.arc(x, y, 17 + 12 * f, 0, 7); g.stroke(); g.globalAlpha = 1;
  }
  function setas(x, y) { if (contempla) return; if (dedal) return dedinho(); // único sinal de comando: as teclas de andar, até a primeira vez
    [[0, -1], [-1, 0], [0, 0], [1, 0]].forEach(([i, j], k) => {
      const cx = x + i * 36, cy = y + j * 36, acesa = Math.floor(s.t * 1.6) % 4 === k, a = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][k];
      g.strokeStyle = '#fff'; g.fillStyle = acesa ? '#ffffff' : NOITE; g.lineWidth = 2; g.beginPath(); g.roundRect(cx - 15, cy - 15, 30, 30, 6); g.fill(); g.stroke();
      g.fillStyle = acesa ? NOITE : '#fff'; g.beginPath(); [0, 2.4, -2.4].forEach((b) => g.lineTo(cx + Math.cos(a + b) * 8, cy + Math.sin(a + b) * 8)); g.fill();
    });
  }
  function lacos() {
    if (s.fim) s.lacos.forEach(([a, b]) => { const p = s.gente.find((q) => q.id === a), q = s.gente.find((z) => z.id === b); braco(p.x, p.y, q.x, q.y, 0.1, OURO); });
    if (s.outros) return;
    const par = (c, a, b) => { const p = s.gente.find((q) => q.id === c + a), q = s.gente.find((z) => z.id === c + b); if (p.vontade || q.vontade) return; braco(p.x, p.y, q.x, q.y, 0.45); };
    if (s.cena > 0 || s.ganhou) par(0, 'a', 'b'); if (s.cena > 1 || (s.cena === 1 && s.ganhou)) { par(1, 's', 'b'); par(1, 'b', 'c'); par(1, 's', 'c'); }
    if (s.via === 'aberto' && (s.fim || s.cena > 2)) { par(2, 's', 'h'); par(2, 'h', 'n'); par(2, 'n', 's'); }
  }
  function perdidas() { // o que se soltou e ainda insiste: um fiapo que ronda, afina e some
    s.perdidas.forEach((c) => { const v = c.vivo || 0; const r = c.r + 13 * Math.sin(c.t * 2.3 + c.a), cx = c.x - Math.cos(c.a) * r, cy = c.y - Math.sin(c.a) * r; fita(c.cor, cx, cy, r, c.a - 0.12 - 0.3 * v, 0.12 + 0.3 * v, 1 + 2 * v, 0.6 * v); }); g.globalAlpha = 1;
  }
  const corFundo = () => `rgb(${20 + 34 * fundo} ${24 + 14 * fundo} ${31 - 3 * fundo})`;
  function desenha() {
    const dpr = nitidez(), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr); if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    let c = cam, k = 0; const ro = escala(), vivo = mundo(), dentro = (mergulho && mergulho.dentro) || vivo, fora = (mergulho && mergulho.fora) || vivo;
    if (mergulho) { // o zoom é regular ao olho: cada segundo multiplica igual
      const e = fora.s.eu, f = lim(mergulho.t / mergulho.dura, 0, 1), p = f * f * (3 - 2 * f), q = mergulho.dentro ? 1 - p : p, a = mergulho.de, fim = LFIM * ro, larg = a.larg * (fim / a.larg) ** q, resta = (larg - fim) / (a.larg - fim);
      c = { x: e.x + (a.x - e.x) * resta, y: e.y + (a.y - e.y) * resta, larg }; k = q;
    }
    const z = vistaZ(c.larg) * dpr; if (mergulho) veste(fora);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = corFundo(); g.fillRect(0, 0, w, h); if (deitado()) g.setTransform(0, z, -z, 0, w / 2 + c.y * z, h / 2 - c.x * z); else g.setTransform(z, 0, 0, z, w / 2 - c.x * z, h / 2 - c.y * z);
    const e = s.eu, fios = corpo.eu && corpo.eu.fios; tam = RAIO * z / dpr, some = suave(tam, 34, 330); semEu = !!(mergulho && fios); soltou = semEu && some > 0; pinta(); semEu = soltou = false; if (!mergulho || !fios) return veste(vivo); veste(dentro);
    // o corpo se abre: os próprios fios se afastam do centro, e entre eles já se vê o interior
    if (some > 0) {
      g.save(); g.beginPath(); g.arc(e.x, e.y, RAIO, 0, 7); g.clip(); const fundo0 = g.createRadialGradient(e.x, e.y, RAIO * 0.45, e.x, e.y, RAIO), cor = corFundo(), veu = 1 - suave(k, 0.72, 0.95);
      if (veu < 1) { g.globalAlpha = 1 - veu; g.fillStyle = cor; g.fillRect(e.x - RAIO, e.y - RAIO, 2 * RAIO, 2 * RAIO); } g.globalAlpha = some; fundo0.addColorStop(0, cor); fundo0.addColorStop(1, cor.replace(')', ' / 0)')); g.fillStyle = fundo0; g.fillRect(e.x - RAIO, e.y - RAIO, 2 * RAIO, 2 * RAIO);
      g.translate(e.x, e.y); g.scale(ro, ro); g.translate(-2500, -320); pinta();
      if (veu > 0) { const v = g.createRadialGradient(2500, 320, 430, 2500, 320, 720); v.addColorStop(0, cor.replace(')', ' / 0)')); v.addColorStop(1, cor); g.globalAlpha = veu; g.fillStyle = v; g.fillRect(1300, -900, 2400, 2440); } // de longe, o interior é redondo; de perto, abre-se inteiro
      g.restore();
    }
    veste(vivo); Condensado.desenha(g, fios, e, RAIO, 0, 0, 1, null, some, 1 - suave(k, 0.8, 0.98));
  }
  // Numa tela comprida sobraria mundo dos lados: ali corre só o fluido. Os outros lugares se mostram na travessia, um de cada vez.
  const transparente = (c) => c.replace(')', ' / 0)');
  const janela = () => { const k = s.passagem / K.VIAGEM; return s.cena - k * k * (3 - 2 * k); };
  function escondeVizinhos(firme) {
    const pos = janela(), x0 = pos * K.LARG, x1 = x0 + K.LARG, meia = vw() / vistaZ(cam.larg) / 2; if (cam.x - meia >= x0 && cam.x + meia <= x1) return;
    const cor = corFundo(), mg = margemCor(), macio = 30 + 220 * Math.sin(Math.PI * s.passagem / K.VIAGEM), lados = [[x0 + 8, -1], [x1 - 8, 1]]; g.save();
    lados.forEach(([x, d]) => { [[cor, 1], [mg, firme * lim(pos - 2, 0, 1)]].forEach(([c, a]) => { if (a <= 0) return; const v = g.createLinearGradient(x, 0, x + d * macio, 0); v.addColorStop(0, transparente(c)); v.addColorStop(1, c); g.globalAlpha = a; g.fillStyle = v; g.fillRect(d < 0 ? x - 1500 : x, -900, 1500, 2440); }); });
    g.beginPath(); g.rect(x0 - 1500, -900, 1500, 2440); g.rect(x1, -900, 1500, 2440); g.clip(); turb.desenha(g); g.restore(); g.globalAlpha = 1;
  }
  function pinta() {
    const some = !s.fim && revelando() ? suave(s.t - s.ganhou, 1.5, 8) : 0;
    if (!s.fim && some < 1) mar(1 - 0.85 * some); // as margens também eram só corrente
    turb.desenha(g); piscas.forEach((p) => { const f = Math.sin(p.t / p.dura * Math.PI); g.globalAlpha = f * (p.quente ? 0.9 : 0.4); g.strokeStyle = p.quente ? COR.A : '#8a94b0'; g.lineWidth = 2; contorno(p.x, p.y, p.r * (0.6 + 0.5 * f), p.lados, 0.35, p.giro, p.giro); g.stroke(); }); g.globalAlpha = 1;
    caminhos(); onda(); lacos();
    if (!soltou) s.eu.elos.forEach((id) => { const p = s.gente.find((q) => q.id === id), d = Math.hypot(p.x - s.eu.x, p.y - s.eu.y); if (noMar(s) && p.tipo !== 'nucleo') { g.globalAlpha = 0.25; g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(s.eu.x, s.eu.y); g.stroke(); g.globalAlpha = 1; } braco(p.x, p.y, s.eu.x, s.eu.y, Math.min(1, d / (s.fim ? F.CORDA : Sim.corda(s))), p.tipo === 'nucleo' ? '#aeb6cc' : s.par > 0 ? OURO : null); });
    s.gente.forEach(coisa); perdidas(); correntes(); if (!s.fim) escondeVizinhos(some < 1 ? 1 - 0.85 * some : 0); if (!semEu) eu();
    faiscas.forEach((f) => { g.globalAlpha = 1 - f.t; g.strokeStyle = f.cor; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x - f.vx * 0.09, f.y - f.vy * 0.09); g.stroke(); }); g.globalAlpha = 1;
  }
  function quadro(agora) {
    const gasto = (agora - antes) / 1000; if (gasto < 0.2) ritmo += (gasto - ritmo) * 0.03; leve = lim(leve + (ritmo > 0.023 ? -0.003 : ritmo < 0.0185 ? 0.0005 : 0), 0.35, 1); // alivia a pintura se a tela engasga
    sobra = Math.min(0.1, sobra + (agora - antes) / 1000); antes = agora;
    while (sobra >= DT) { umPasso(); Som.ambiente(s, DT); sobra -= DT; }
    desenha(); requestAnimationFrame(quadro);
  }
  requestAnimationFrame((t) => { antes = t; quadro(t); });
})();
