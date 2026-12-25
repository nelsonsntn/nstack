// CONTRATO DO MÓDULO: a casca do Tatame: guardar no aparelho, criar elementos, avisar, som e tela acesa.
// - el(tag, atributos, ...filhos): texto sempre por textContent; onX vira ouvinte; nunca innerHTML.
// - casa.estado é a única cópia viva; mudar(m) troca por um objeto novo e grava na hora em localStorage['tatame'].
// - Dados estragados ou de versão mais nova: nada é gravado por cima (casa.trava diz o motivo).
import { abrirDados, estadoNovo, dataLocal, pedacos } from './nucleo.js';

const CHAVE = 'tatame';
export const casa = { estado: estadoNovo(), trava: null };
export const hoje = () => dataLocal(new Date());

/* aparência: a escolha da pessoa liga ou desliga as regras do escuro, que no CSS seguem o aparelho */
const DO_APARELHO = '(prefers-color-scheme: dark)';
let regrasDoEscuro = null;
function aplicarTema() {
  regrasDoEscuro ??= [...document.styleSheets].flatMap((f) => [...f.cssRules]).filter((r) => r.media?.mediaText === DO_APARELHO);
  const { tema } = casa.estado; const quando = { claro: 'not all', escuro: 'all', aparelho: DO_APARELHO }[tema];
  regrasDoEscuro.forEach((r) => { r.media.mediaText = quando; });
  document.documentElement.style.colorScheme = { claro: 'light', escuro: 'dark', aparelho: '' }[tema];
  const [clara, escura] = document.querySelectorAll('meta[name=theme-color]');
  clara.media = { claro: 'all', escuro: 'not all', aparelho: '(prefers-color-scheme: light)' }[tema]; escura.media = quando;
}

export function carregar() {
  let texto = null;
  try { texto = localStorage.getItem(CHAVE); } catch { casa.trava = 'fechado'; return; }
  const r = abrirDados(texto);
  if (r.ok) { casa.estado = r.estado; casa.trava = null; } else casa.trava = r.motivo;
  aplicarTema();
}
export function mudar(mudanca) {
  casa.estado = { ...casa.estado, ...mudanca };
  aplicarTema();
  if (casa.trava && casa.trava !== 'fechado') return false;
  try { localStorage.setItem(CHAVE, JSON.stringify(casa.estado)); return true; } catch {
    avisar('Não consegui guardar neste aparelho. Libere espaço ou saia da janela anônima.', true); return false;
  }
}
/** Guarda o arquivo estragado com outro nome e recomeça. Nada é apagado. */
export function recomecar() {
  localStorage.setItem(`${CHAVE}-estragado-${Date.now()}`, localStorage.getItem(CHAVE));
  casa.trava = null; mudar(estadoNovo());
}

export function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos ?? {})) {
    if (typeof v === 'boolean' && k.startsWith('aria-')) { e.setAttribute(k, String(v)); continue; }
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'var') Object.entries(v).forEach(([n, x]) => e.style.setProperty(`--${n}`, x));
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat(3).filter((f) => f !== null && f !== undefined && f !== false));
  return e;
}
/** Desenho vetorial, com os mesmos cuidados de el(): só atributos, nunca texto como HTML. */
export function svg(tag, atributos = {}, ...filhos) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
  e.append(...filhos); return e;
}
/** Texto com os códigos trocados por ligações com o nome da técnica. */
export const rico = (texto) => pedacos(texto).map((p) => (typeof p === 'string' ? p
  : el('a', { class: p.rotulo === 'ver' ? 'codigo' : null, href: p.rota, 'aria-label': p.rotulo === 'ver' ? `ver ${p.nome}` : null }, p.rotulo)));

let relogioAviso;
export function avisar(texto, erro = false) {
  const a = document.getElementById('aviso');
  a.setAttribute('role', erro ? 'alert' : 'status');
  a.className = erro ? 'erro visivel' : 'visivel';
  a.textContent = texto;
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { a.className = ''; a.textContent = ''; }, erro ? 8000 : 3000);
}

/** Caixa de diálogo; Esc e o botão de fechar cancelam. acoes: [[rótulo, função, classe]] */
export function caixa(titulo, conteudo, acoes = [], fechar = 'Fechar', aoFechar = null) {
  const sair = () => { d.close(); d.remove(); };
  const desistir = () => { sair(); aoFechar?.(); };
  const d = el('dialog', { 'aria-label': titulo, oncancel: (e) => { e.preventDefault(); desistir(); }, onclick: (e) => { if (e.target === d) desistir(); } },
    el('div', { class: 'caixa' }, el('h2', {}, titulo), conteudo, el('div', { class: 'acoes' },
      acoes.map(([r, f, c]) => el('button', { type: 'button', class: c ?? 'cheio', onclick: () => { sair(); f(); } }, r)),
      el('button', { type: 'button', class: 'texto', onclick: desistir }, fechar))));
  document.body.append(d); d.showModal();
  return sair;
}

/* som, vibração e tela acesa: se o aparelho não tiver, o treino segue sem */
let audio = null;
export function ligarSom() {
  try { audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); audio.resume(); } catch { audio = null; }
}
export function tocar(tom = 660, dura = 0.12, vezes = 1) {
  navigator.vibrate?.(vezes > 1 ? [120, 80, 120] : 90);
  if (!audio || !casa.estado.som) return;
  for (let i = 0; i < vezes; i++) {
    const o = audio.createOscillator(); const g = audio.createGain(); const t = audio.currentTime + i * (dura + 0.09);
    o.frequency.value = tom; o.type = 'triangle';
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dura + 0.02);
  }
}
let acesa = null;
export async function telaAcesa(sim) {
  try { if (sim) acesa = await navigator.wakeLock?.request('screen'); else { await acesa?.release(); acesa = null; } } catch { acesa = null; }
}
