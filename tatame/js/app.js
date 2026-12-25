// CONTRATO DO MÓDULO: liga as telas aos endereços (#/hoje, #/mapa, #/caderno…), o menu e o uso sem internet.
import { casa, carregar, recomecar, el } from './base.js';
import { telaHoje, telaAnotar, telaCaderno, telaSaber, telaInicio } from './dia.js';
import { telaMapa, telaPosicao, telaOutra, telaFicha, telaEstudo, telaJogo, telaCaminhos, telaMeuJogo } from './mapa.js';
import { telaTreino, pararCronometro } from './cronometro.js';

const ROTAS = { hoje: telaHoje, mapa: telaMapa, caderno: telaCaderno, saber: telaSaber, anotar: telaAnotar, treino: telaTreino, p: telaPosicao, o: telaOutra, f: telaFicha, c: telaEstudo, j: telaJogo, r: telaCaminhos, m: telaMeuJogo };
const MENU = [['hoje', 'Hoje', ['hoje', 'anotar']], ['mapa', 'Mapa', ['mapa', 'p', 'o', 'f', 'c', 'j', 'r', 'm']], ['caderno', 'Caderno', ['caderno', 'saber']]];
const rolagem = new Map(); let ultima = null;

function telaTrava() {
  const t = { futuro: ['Atualize o Tatame', 'Seus registros foram feitos numa versão mais nova. Não mexi em nada.'], fechado: ['Sem lugar para guardar', 'Este navegador não deixa guardar dados. Saia da janela anônima e abra de novo.'],
    estragado: ['Não consegui ler seus registros', 'Não apaguei nada. Você pode recomeçar: o arquivo antigo fica guardado neste aparelho com outro nome.'] }[casa.trava];
  return el('div', { class: 'inicio' }, el('h1', {}, t[0]), el('p', { class: 'lide' }, t[1]), casa.trava === 'estragado' && el('button', { type: 'button', class: 'cheio', onclick: () => { recomecar(); mostrar(); } }, 'Recomeçar'));
}
function mostrar() {
  pararCronometro(); document.querySelectorAll('dialog').forEach((d) => d.remove());
  const [nome = 'hoje', ...partes] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const principal = document.getElementById('principal'); const menu = document.getElementById('menu');
  if (ultima) rolagem.set(ultima, scrollY);
  const inicio = casa.trava || !casa.estado.pronto;
  const tela = casa.trava ? telaTrava() : inicio ? telaInicio() : Object.hasOwn(ROTAS, nome) ? ROTAS[nome](...partes) : null;
  document.body.className = inicio || nome === 'treino' ? 'inteira' : '';
  menu.replaceChildren(...MENU.map(([rota, rotulo, donas]) => el('a', { href: `#/${rota}`, 'aria-current': donas.includes(nome) ? 'page' : null }, rotulo)));
  principal.replaceChildren(tela ?? el('div', {}, el('h1', {}, 'Página não encontrada'), el('a', { class: 'botao cheio', href: '#/hoje' }, 'Ir para Hoje')));
  if (ultima !== null) principal.focus({ preventScroll: true });
  const mesma = ultima === location.hash; ultima = location.hash;
  scrollTo(0, mesma || ['mapa', 'caderno', 'saber'].includes(nome) || ['p', 'o'].includes(nome) ? rolagem.get(location.hash) ?? 0 : 0);
}
carregar();
addEventListener('hashchange', mostrar);
addEventListener('storage', () => { carregar(); if (casa.trava || !/^#\/(treino|anotar)/.test(location.hash)) mostrar(); });
let diaAberto = new Date().toDateString();
document.addEventListener('visibilitychange', () => { const d = new Date().toDateString(); if (document.visibilityState === 'visible' && d !== diaAberto) { diaAberto = d; if (!location.hash.startsWith('#/treino')) mostrar(); } });
mostrar();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { /* sem ele, só não abre offline */ });
