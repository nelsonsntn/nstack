// CONTRATO DO MÓDULO: desenha "Como fazer" e o caminho do shadow. Usado no treino, em Hoje e no Mapa.
// - Tudo abre no lugar (details), sem sair da tela. O que está aberto continua aberto quando a tela é redesenhada.
import { el } from './base.js';
import { comoFazer, noDe, fichaDe, semCodigos } from './nucleo.js';
import { ROTEIROS } from './treinos.js';

const mostrando = new Set();
const dobra = (chave, titulo, filhos, classe = 'como') => el('details', { class: classe, open: mostrando.has(chave), ontoggle: (ev) => mostrando[ev.currentTarget.open ? 'add' : 'delete'](chave) }, el('summary', {}, titulo), filhos);
const corpoDe = (c) => [c.para && el('p', {}, c.para), el('ol', { class: 'passos' }, c.passos.map((x) => el('li', {}, x))), c.cuidado && el('p', { class: 'atencao' }, el('strong', {}, 'Atenção. '), c.cuidado)];

/** A frase que fica sempre à vista no cartão: o detalhe do passo ou, sem ele, para que serve. */
export const resumoDe = (p) => (p.d ? semCodigos(p.d) : comoFazer(p.n, p.f)?.para ?? '');
/** "Como fazer" de um passo do treino; com fs, uma dobra para cada técnica usada nele. */
export function explicarPasso(p) {
  const como = comoFazer(p.n, p.f);
  return el('div', { class: 'explica' }, como && dobra(`p:${p.n}`, 'Como fazer', corpoDe(p.d ? como : { ...como, para: '' })),
    (p.fs ?? []).map((id) => dobra(`f:${id}`, fichaDe.get(id).nome, corpoDe(comoFazer('', id)))));
}
const no = (texto, chave) => { const { nome, como } = noDe(texto); return el('li', {}, dobra(chave, nome, corpoDe(como), 'no')); };

/** O caminho desenhado: nós ligados por uma linha, e os desvios saindo do nó em que acontecem. */
export function desenharCaminho(id) {
  const r = ROTEIROS[id];
  return el('ol', { class: 'grafo', 'aria-label': `Caminho: ${r.nome}` }, r.caminho.map((x, i) => {
    const item = no(x, `${id}:${i}`);
    r.desvios.filter((d) => d.de === i).forEach((d, k) => item.append(el('div', { class: 'desvio' }, el('p', {}, `${d.quando}:`), el('ol', { class: 'grafo' }, d.passos.map((y, j) => no(y, `${id}:${i}:${k}:${j}`))))));
    return item;
  }), el('li', { class: 'volta' }, 'Volte ao começo e faça para o outro lado.'));
}
