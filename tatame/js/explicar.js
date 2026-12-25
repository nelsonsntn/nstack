// CONTRATO DO MÓDULO: desenha "Como fazer" e o caminho do shadow. Usado no treino, em Hoje e no Mapa.
// - Tudo abre no lugar (details), sem sair da tela. O que está aberto continua aberto quando a tela é redesenhada.
import { casa, el, svg } from './base.js';
import { comoFazer, noDe, fichaDe, semCodigos, caminhoDe } from './nucleo.js';

const mostrando = new Set();
const dobra = (chave, titulo, filhos, classe = 'como') => el('details', { class: classe, open: mostrando.has(chave), ontoggle: (ev) => mostrando[ev.currentTarget.open ? 'add' : 'delete'](chave) }, el('summary', {}, titulo), filhos);
const corpoDe = (c) => [c.para && el('p', {}, c.para), el('ol', { class: 'passos' }, c.passos.map((x) => el('li', {}, x))), c.cuidado && el('p', { class: 'atencao' }, el('strong', {}, 'Atenção. '), c.cuidado)];

/** A frase que fica sempre à vista no cartão: o detalhe do passo ou, sem ele, para que serve. */
export const resumoDe = (p) => (p.d ? semCodigos(p.d) : comoFazer(p.n, p.f)?.para ?? '');
/** "Como fazer" de um passo; com fs, uma dobra para cada técnica usada nele. aberto: no treino, os passos já ficam à vista. */
export function explicarPasso(p, aberto = false) {
  const como = comoFazer(p.n, p.f);
  const corpo = como && corpoDe(p.d ? como : { ...como, para: '' });
  return el('div', { class: 'explica' }, como && (aberto ? el('div', { class: 'como' }, corpo) : dobra(`p:${p.n}`, 'Como fazer', corpo)),
    (p.fs ?? []).map((id) => dobra(`f:${id}`, fichaDe.get(id).nome, corpoDe(comoFazer('', id)))));
}
const no = (texto, chave) => { const { nome, como } = noDe(texto); return el('li', {}, dobra(chave, nome, corpoDe(como), 'no')); };

/** O caminho desenhado: nós ligados por uma linha, e os desvios saindo do nó em que acontecem. */
export function desenharCaminho(id, r = caminhoDe(id, casa.estado)) {
  if (!r) return null; // o jogo pode ter sido desfeito em outra aba
  return el('ol', { class: 'grafo', 'aria-label': `Caminho: ${r.nome}` }, r.caminho.map((x, i) => {
    const item = no(x, `${id}:${i}`);
    r.desvios.filter((d) => d.de === i).forEach((d, k) => item.append(el('div', { class: 'desvio' }, el('p', {}, `${d.quando}:`), el('ol', { class: 'grafo' }, d.passos.map((y, j) => no(y, `${id}:${i}:${k}:${j}`))))));
    return item;
  }), el('li', { class: 'volta' }, 'Volte ao começo e faça para o outro lado.'));
}

/** O mesmo caminho em miniatura, como enfeite: linha cheia é o caminho; tracejada, cada desvio. */
export function tracado(id, r = caminhoDe(id, casa.estado)) {
  const ultimo = r.caminho.length - 1; const ALTURAS = [46, 30, 52, 34, 50, 28, 44];
  const largura = Math.min(296, ...r.desvios.filter((d) => d.de).map((d) => ((296 - 34 * d.passos.length) * ultimo) / d.de)); // o desvio do último passo cabe no quadro
  const ponto = (i) => [12 + (largura * i) / ultimo, ALTURAS[i % ALTURAS.length]];
  const linha = (pontos, classe) => svg('polyline', { points: pontos.map((p) => p.join(',')).join(' '), class: classe });
  const bola = ([cx, cy], raio, classe) => svg('circle', { cx, cy, r: raio, class: classe });
  const ramos = r.desvios.map((d, k) => { const [x, y] = ponto(d.de); return [[x, y], ...d.passos.map((_, j) => [x + 34 * (j + 1), k % 2 ? 9 + 4 * j : 78 - 5 * j])]; });
  const nos = r.caminho.map((_, i) => ponto(i));
  return svg('svg', { viewBox: '0 0 320 88', class: 'tracado', 'aria-hidden': 'true' }, ...ramos.map((p) => linha(p, 'desvia')), linha(nos, 'reta'), ...ramos.flatMap((p) => p.slice(1).map((q) => bola(q, 5, 'vaga'))), ...nos.map((p) => bola(p, 7.5, 'cheia')));
}
