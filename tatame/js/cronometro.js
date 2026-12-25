// CONTRATO DO MÓDULO: a tela do treino em andamento (#/treino). Percorre as fases que o núcleo expandiu.
// - O tempo é medido pelo relógio (fim marcado), não por contagem de batidas: aba em segundo plano não atrasa.
// - Guarda em estado.andamento a fase atual, para retomar no mesmo dia.
// - Teclado: espaço = botão principal, setas = voltar e pular, Esc = sair.
import { casa, mudar, hoje, el, rico, avisar, tocar, ligarSom, telaAcesa, caixa } from './base.js';
import { montarSessao, daEtapa, etapaVizinha, itensDoDia, expandir, restricaoDe, jogoDe } from './nucleo.js';
import { ROTEIROS, ETAPAS } from './treinos.js';

let c = null; // {sessao, fases, i, restaMs, fimEm, pausado, ...}
let batida = null;
const sorteio = (min, max) => (min + Math.random() * (max - min)) * 1000;
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const emTreino = () => c !== null;

export function comecar(id, fase = 0) {
  ligarSom();
  const sessao = montarSessao(id, casa.estado, hoje());
  c = { sessao, fases: expandir(sessao.passos), i: 0, data: hoje() };
  c.i = Math.min(fase, c.fases.length - 1);
  location.hash = '#/treino';
}
/** Um jogo só, aberto pela ficha dele. */
export function comecarJogo(id) {
  ligarSom();
  const j = jogoDe(id);
  c = { sessao: { id: 'jogos', nome: j.nome }, avulso: true, i: 0, data: hoje(), fases: expandir([{ n: j.nome, jogo: id, seg: j.seg, s: 6, desc: 30, d: 'Troquem de papel a cada 3 rounds.' }]) };
  location.hash = '#/treino';
}

export function pararCronometro() {
  clearInterval(batida); batida = null; telaAcesa(false);
  document.removeEventListener('keydown', teclas); document.removeEventListener('visibilitychange', voltou);
}
const voltou = () => { if (document.visibilityState === 'visible') telaAcesa(true); };

export function telaTreino() {
  if (!c) { location.replace('#/hoje'); return el('div'); }
  const raiz = el('div', { class: 'treino', id: 'treino' });
  document.addEventListener('keydown', teclas); document.addEventListener('visibilitychange', voltou);
  telaAcesa(true);
  setTimeout(() => entrar(c.i, true));
  batida = setInterval(bater, 100);
  return raiz;
}

function entrar(i, preparo = false) {
  if (i >= c.fases.length) return terminar();
  const f = c.fases[Math.max(0, i)];
  Object.assign(c, { i: Math.max(0, i), pausado: false, meio: false, ultimo: null, sinaisFeitos: 0, proximoSinal: null, respira: null, forte: null });
  c.preparo = preparo && f.tipo === 'trabalho' && !f.passo.reps;
  c.totalMs = c.preparo ? 5000 : f.seg ? f.seg * 1000 : null;
  c.inicio = Date.now(); c.fimEm = c.totalMs ? c.inicio + c.totalMs : null;
  if (!c.preparo && f.tipo === 'trabalho') {
    if (f.passo.sinais) c.proximoSinal = Date.now() + sorteio(3, 15);
    if (restricaoDe(f)?.aleatorio) c.proximoSinal = Date.now() + sorteio(15, 40);
  }
  if (!c.avulso) mudar({ andamento: { sessao: c.sessao.id, data: c.data, fase: c.i } });
  desenhar();
}
const seguir = () => { if (c.preparo) { tocar(880, 0.35); entrar(c.i); } else entrar(c.i + 1); };

function bater() {
  if (!c || c.pausado) return;
  const f = c.fases[c.i]; const agora = Date.now(); const numero = document.getElementById('numero');
  if (c.fimEm) {
    const resta = c.fimEm - agora;
    if (resta <= 0) {
      const vai = c.fases[c.i + (c.preparo ? 0 : 1)];
      if (!c.preparo) tocar(vai?.tipo === 'trabalho' ? 880 : 520, 0.35, vai?.tipo === 'trabalho' ? 1 : 2);
      return seguir();
    }
    const s = Math.ceil(resta / 1000);
    if (s !== c.ultimo) {
      c.ultimo = s;
      if (numero) numero.textContent = mmss(resta);
      if (s <= 3) tocar(660, 0.08);
    }
    document.getElementById('treino')?.style.setProperty('--feito', String(1 - resta / c.totalMs));
    if (f.passo.modo === 'troca' && f.tipo === 'trabalho' && !c.preparo && !c.meio && resta <= c.totalMs / 2) { c.meio = true; tocar(780, 0.15, 2); dizer('Troque de lado'); }
  }
  if (c.preparo || f.tipo !== 'trabalho') return undefined;
  if (c.proximoSinal && agora >= c.proximoSinal) sinal(f, agora);
  if (f.passo.modo === 'resp') respirar(agora);
  if (restricaoDe(f)?.ritmo) {
    const forte = Math.floor((agora - c.inicio) / 1000) % 60 < 20;
    if (forte !== c.forte) { c.forte = forte; tocar(forte ? 980 : 520, 0.2, forte ? 2 : 1); dizer(forte ? 'Forte: 20 segundos' : 'Controle: 40 segundos'); }
  }
  return undefined;
}
function sinal(f, agora) {
  tocar(1040, 0.25);
  const t = document.getElementById('treino'); t?.classList.remove('piscar'); void t?.offsetWidth; t?.classList.add('piscar');
  if (!f.passo.sinais) { dizer('Troque para a alternativa'); c.proximoSinal = agora + sorteio(15, 40); return; }
  c.sinaisFeitos++;
  const n = document.getElementById('numero'); if (n) n.textContent = `${c.sinaisFeitos} de ${f.passo.sinais}`;
  if (c.sinaisFeitos >= f.passo.sinais) { c.proximoSinal = null; c.fimEm = agora + 4000; c.totalMs = 4000; c.ultimo = 99; } else c.proximoSinal = agora + sorteio(3, 15);
}
function respirar(agora) {
  const entra = ((agora - c.inicio) / 1000) % 10 < 4;
  if (entra === c.respira) return;
  c.respira = entra;
  document.getElementById('folego')?.setAttribute('class', entra ? 'folego entra' : 'folego sai');
  const t = document.getElementById('folego-texto'); if (t) t.textContent = entra ? 'Entra pelo nariz' : 'Sai devagar';
}
const dizer = (t) => { const d = document.getElementById('dito'); if (d) d.textContent = t; };

function pausar() {
  if (c.pausado) {
    const parado = Date.now() - c.pausado;
    c.inicio += parado; if (c.fimEm) c.fimEm += parado; if (c.proximoSinal) c.proximoSinal += parado;
    c.pausado = false;
  } else c.pausado = Date.now();
  desenhar();
}
function principal() { const f = c.fases[c.i]; if (!c.pausado && f.tipo === 'trabalho' && f.passo.reps) { tocar(520, 0.2); entrar(c.i + 1); } else pausar(); }
function sair() {
  const estava = c.pausado; if (!estava) pausar();
  caixa('Parar o treino?', el('p', {}, c.avulso ? 'Você pode recomeçar quando quiser.' : 'O ponto em que você está fica guardado até o fim do dia.'), [
    ['Parar por agora', () => { c = null; location.hash = '#/hoje'; }],
    ...(c.avulso ? [] : [['Terminar e guardar', terminar, 'vazado']]),
  ], 'Continuar treinando', () => { if (!estava) pausar(); });
}
function teclas(e) {
  if (!c || document.querySelector('dialog[open]')) return;
  if (e.key === ' ' && !e.target.closest?.('button, a, summary')) { e.preventDefault(); principal(); }
  else if (e.key === 'ArrowRight') entrar(c.i + 1);
  else if (e.key === 'ArrowLeft') entrar(c.i - 1);
  else if (e.key === 'Escape') { e.preventDefault(); sair(); } // sem isto o mesmo Esc fecha a caixa
}
function terminar() {
  const { sessao, data } = c; c = null;
  tocar(660, 0.2, 3); mudar({ andamento: null });
  location.hash = `#/anotar/${sessao.id}/${data}`;
}
function trocarEtapa(qual, para) {
  mudar({ etapas: { ...casa.estado.etapas, [qual]: para } });
  c.fases.forEach((f) => { if (f.passo.et === qual) Object.assign(f.passo, daEtapa(f.passo, para, itensDoDia(casa.estado, c.data))); });
  desenhar(); avisar(`Etapa ${para + 1} guardada.`);
}

function etapas(p) {
  if (p.limitada) return el('div', { class: 'etapa' }, el('p', {}, p.etapaTexto), el('p', { class: 'miudo' }, 'Adaptado ao que você tem hoje. A sua etapa continua guardada.'));
  const total = ETAPAS[p.et].length; const tem = itensDoDia(casa.estado, c.data);
  const [abaixo, acima] = [-1, 1].map((x) => etapaVizinha(p.et, p.etapa, x, tem)); const meta = ETAPAS[p.et][p.etapa].split('|')[1];
  return el('div', { class: 'etapa' }, el('p', {}, p.etapaTexto),
    el('div', {}, el('button', { type: 'button', class: 'mini', 'aria-label': 'Etapa mais fácil', disabled: abaixo === null, onclick: () => trocarEtapa(p.et, abaixo) }, '−'),
      el('span', {}, `Etapa ${p.etapa + 1} de ${total}`),
      el('button', { type: 'button', class: 'mini', 'aria-label': 'Etapa mais difícil', disabled: acima === null, onclick: () => trocarEtapa(p.et, acima) }, '+')),
    el('p', { class: 'miudo' }, `Pare quando a forma cair. Fez ${meta.replace('3 de', '3 séries de')}, limpas, em dois treinos seguidos: suba de etapa.`));
}
function roteiro(f) {
  const r = ROTEIROS[f.passo.roteiro]; const regra = restricaoDe(f);
  return el('div', { class: 'roteiro' }, regra && el('p', {}, el('strong', {}, `${regra.nome}. `), regra.d),
    el('ol', {}, r.caminho.map((x) => el('li', {}, x.replace(/ \([A-Z]{2,3}-\d\d.*?\)/, '')))), el('p', { class: 'miudo' }, `Alternativa: ${r.sinal.replace(/ \([A-Z]{2,3}-\d\d\)/g, '')}.`));
}
const jogo = (id) => { const j = jogoDe(id); return el('div', { class: 'roteiro' }, j.texto ? el('p', {}, j.texto.replace(/JOG-\d\d.*$/, '')) : [el('p', {}, `Começo: ${j.comeca}.`), el('ul', {}, el('li', {}, j.voce), el('li', {}, j.ele)), j.regra && el('p', { class: 'miudo' }, `${j.regra}.`)]); };

function desenhar() {
  const raiz = document.getElementById('treino'); if (!raiz || !c) return;
  const f = c.fases[c.i]; const p = f.passo; const descanso = f.tipo === 'descanso' && !c.preparo; const parado = Boolean(c.pausado);
  const depois = c.fases.slice(c.i + 1).find((x) => x.tipo === 'trabalho'); const rep = f.tipo === 'trabalho' && p.reps && !c.preparo;
  const numero = rep ? p.reps : !c.preparo && f.tipo === 'trabalho' && p.sinais && !c.fimEm ? `${c.sinaisFeitos} de ${p.sinais}` : mmss(c.fimEm - (c.pausado || Date.now()));
  raiz.className = `treino${descanso ? ' descansando' : ''}${parado ? ' parado' : ''}`;
  if (!c.fimEm) raiz.style.setProperty('--feito', '0');
  const foco = document.activeElement?.id;
  raiz.replaceChildren(
    el('header', {}, el('button', { type: 'button', class: 'texto', onclick: sair }, 'Sair'), el('p', {}, p.grupo ?? c.sessao.nome)),
    el('div', { class: 'fio', role: 'progressbar', 'aria-label': 'Andamento do treino', 'aria-valuemin': 0, 'aria-valuemax': c.fases.length, 'aria-valuenow': c.i + 1, var: { parte: `${((c.i + 1) / c.fases.length) * 100}%` } }),
    el('section', { class: 'centro' },
      el('p', { class: 'fase' }, c.preparo ? 'Prepare-se' : descanso ? 'Descanse' : f.series > 1 ? `Série ${f.serie} de ${f.series}` : ' '),
      el('h1', {}, descanso && depois ? `Depois: ${depois.passo.n}` : p.n),
      !descanso && p.d && el('p', { class: 'detalhe' }, rico(p.d)),
      p.modo === 'resp' && !c.preparo && !descanso && el('div', { class: 'folego-quadro' }, el('div', { id: 'folego', class: 'folego' }), el('p', { id: 'folego-texto' }, '')),
      el('p', { id: 'numero', class: `numero${rep && p.reps.length > 8 ? ' longo' : ''}`, role: 'timer' }, numero),
      el('p', { id: 'dito', class: 'dito', 'aria-live': 'polite' }, parado ? 'Pausado' : rep && /^(até )?\d+( a \d+)?$/.test(p.reps) ? 'repetições' : !c.preparo && !descanso && p.sinais ? 'Espere o sinal' : ''),
      !descanso && p.et && etapas(p), !descanso && p.modo === 'roteiro' && roteiro(f), !descanso && p.jogo && jogo(p.jogo)),
    el('footer', {}, el('button', { type: 'button', class: 'lado', onclick: () => entrar(c.i - 1), disabled: c.i === 0 }, 'Voltar'),
      el('button', { type: 'button', id: 'principal-treino', class: 'cheio', onclick: principal }, parado ? 'Continuar' : rep ? 'Feito' : 'Pausar'),
      el('button', { type: 'button', class: 'lado', onclick: () => entrar(c.i + 1) }, 'Pular')));
  c.respira = null;
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}
export const rotuloAndamento = (a) => (a && a.data === hoje() ? a : null);
