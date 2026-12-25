// CONTRATO DO MÓDULO: o Mapa: busca, posições, ficha de técnica, estudo de caminho e jogo. Só mostra; as regras são do núcleo.
import { casa, mudar, hoje, el, rico, avisar, caixa } from './base.js';
import { REVER_APOS, diasEntre, fichaDe, estudoDe, posicaoDe, jogoDe, liberada, buscar, focoDaSemana, FAIXAS, LADOS, casasDoJogo, ataquesDoJogo, planosDoJogo, voltasDoJogo, caminhoDoJogo, meuCaminho, faltaParaJogo } from './nucleo.js';
import { POSICOES, OUTRAS, PRIORIDADE, ROTEIROS } from './treinos.js';
import { FICHAS } from './livros.js';
import { comecarJogo, comecarMeuJogo } from './cronometro.js';
import { desenharCaminho, tracado } from './explicar.js';

export const LADO = { baixo: 'Por baixo', cima: 'Por cima', defesa: 'Defender', ataque: 'Atacar' };
export const nomePosicao = (p) => (p.lado === 'baixo' || p.lado === 'cima' ? `${p.nome} ${LADO[p.lado].toLowerCase()}` : `${p.nome}: ${LADO[p.lado].toLowerCase()}`);
export const grupos = () => [...new Set(POSICOES.map((p) => p.nome))].map((n) => [n, POSICOES.filter((p) => p.nome === n)]);
export const voltar = (rota, nome) => el('a', { class: 'voltar', href: rota }, `‹ ${nome}`);

export const itemFicha = (f) => el('li', {}, el('a', { class: 'linha', href: `#/f/${f.id}` },
  el('span', { class: `ponta ${f.faixa}`, title: f.grau ? `Faixa ${f.faixa}` : null }), el('span', { class: 'nome' }, f.nome),
  casa.estado.estudadas[f.id] ? el('span', { class: 'feita' }, '✓ já pratico') : !liberada(f, casa.estado.faixa) ? el('span', { class: 'miudo' }, f.faixa) : null));

function lista(ids) {
  const fs = ids.map((id) => fichaDe.get(id)); const minhas = fs.filter((f) => liberada(f, casa.estado.faixa)); const outras = fs.filter((f) => !liberada(f, casa.estado.faixa));
  return [minhas.length ? el('ul', { class: 'lista' }, minhas.map(itemFicha)) : el('p', { class: 'miudo' }, 'Nada na sua faixa ainda. Converse com o professor.'),
    outras.length ? el('details', { class: 'dobra' }, el('summary', {}, `Das próximas faixas (${outras.length})`), el('ul', { class: 'lista' }, outras.map(itemFicha))) : null];
}

let procura = '';
export function telaMapa() {
  const foco = focoDaSemana(casa.estado, hoje())?.posicao.chave;
  const resultado = el('div', { 'aria-live': 'polite' });
  const meus = LADOS.map((l) => `meu-${l}`).filter((id) => meuCaminho(casa.estado, id));
  const mapa = el('div', {},
    el('ul', { class: 'lista solta' }, el('li', {}, el('a', { class: 'linha', href: '#/m' }, el('span', { class: 'nome' }, 'Meu jogo', el('small', {}, meus.map((id) => meuCaminho(casa.estado, id).nome).join(' · ') || 'Escolha o seu caminho e treine até ficar seu')), meus[0] && tracado(meus[0])))),
    el('div', { class: 'mapa' }, grupos().map(([nome, ps]) => el('section', { class: 'andar' }, el('h2', {}, nome),
      el('div', {}, ps.map((p) => el('a', { href: `#/p/${p.chave}`, class: p.chave === foco ? 'foco' : null, 'aria-label': nomePosicao(p) }, LADO[p.lado], p.chave === foco && el('small', {}, 'foco'))))))),
    el('ul', { class: 'lista solta' }, el('li', {}, el('a', { class: 'linha', href: '#/r' }, el('span', { class: 'nome' }, 'Caminhos do shadow', el('small', {}, 'O desenho de cada caminho, para treinar sozinho')))), OUTRAS.map((o) => el('li', {}, el('a', { class: 'linha', href: `#/o/${o.chave}` }, el('span', { class: 'nome' }, o.nome, el('small', {}, o.d)))))));
  const procurar = () => {
    const achou = buscar(procura); mapa.hidden = procura.trim() !== '';
    resultado.replaceChildren(...(procura.trim() ? [achou.length ? el('ul', { class: 'lista' }, achou.map(itemFicha)) : el('p', { class: 'vazio' }, `Nada com “${procura.trim()}”. Tente outro nome, em português ou inglês.`)] : []));
  };
  const campo = el('input', { type: 'search', id: 'busca', placeholder: 'Triângulo, kimura, single leg', autocomplete: 'off', oninput: (e) => { procura = e.target.value; procurar(); } });
  campo.value = procura; procurar();
  return el('div', {}, el('h1', {}, 'Onde você está?'), el('label', { class: 'busca', for: 'busca' }, 'Buscar técnica', campo), resultado, mapa);
}

export function telaPosicao(chave) {
  const p = posicaoDe.get(chave); if (!p) return null;
  const r = ROTEIROS[p.roteiro]; const j = jogoDe(p.jogo);
  return el('article', {}, voltar('#/mapa', 'Mapa'), el('h1', {}, nomePosicao(p)), PRIORIDADE[chave] && el('p', { class: 'lide' }, PRIORIDADE[chave]),
    p.estudos.length > 0 && [el('h2', {}, 'Ele faz isso, eu faço aquilo'), el('ul', { class: 'lista' }, p.estudos.map((id) => estudoDe.get(id)).map((e) => el('li', {}, el('a', { class: 'linha', href: `#/c/${e.id}` }, el('span', { class: 'nome' }, e.nome, el('small', {}, e.resumo))))))],
    el('h2', {}, 'Técnicas'), lista(p.fichas),
    el('h2', {}, 'Treinar daqui'), el('ul', { class: 'lista' }, el('li', {}, el('a', { class: 'linha', href: `#/j/${j.id}` }, el('span', { class: 'nome' }, j.nome, el('small', {}, 'Jogo com parceiro')))),
      r && el('li', {}, el('a', { class: 'linha', href: `#/r/${p.roteiro}` }, el('span', { class: 'nome' }, `${r.nome}`, el('small', {}, 'Caminho para o shadow, sozinho'))))));
}
/** Os caminhos do shadow: sem id, a lista; com id, o caminho desenhado. */
export function telaCaminhos(id) {
  if (!id) return el('div', {}, el('div', { class: 'topo caminhos' }, voltar('#/mapa', 'Mapa'), el('h1', {}, 'Caminhos do shadow'), tracado('R3')), el('p', {}, 'Cada caminho é uma luta curta para repetir sozinho, da posição ruim até a boa.'),
    el('ul', { class: 'lista' }, Object.entries(ROTEIROS).map(([r, x]) => el('li', {}, el('a', { class: 'linha', href: `#/r/${r}` }, el('span', { class: 'nome' }, x.nome, el('small', {}, `${x.caminho.length} passos`)), tracado(r))))));
  if (!Object.hasOwn(ROTEIROS, id)) return null;
  return el('article', {}, el('div', { class: 'topo caminhos' }, voltar('#/r', 'Caminhos do shadow'), el('h1', {}, ROTEIROS[id].nome), tracado(id)), el('p', {}, 'Toque num passo para ver como fazer. O tracejado mostra para onde ir quando algo falha.'), desenharCaminho(id));
}

/* meu jogo: #/m (os dois lados), #/m/baixo (o jogo), #/m/baixo/montar/… (uma pergunta por tela; o Voltar do aparelho desfaz a última resposta) */
const TITULO_LADO = { baixo: 'Meu jogo por baixo', cima: 'Meu jogo por cima' };
export function telaMeuJogo(lado, montar, ...escolhas) {
  const falta = faltaParaJogo(casa.estado);
  if (falta) return el('div', {}, voltar('#/mapa', 'Mapa'), el('h1', {}, 'Meu jogo'), el('p', { class: 'lide' }, 'Primeiro, a base. O jogo aparece no meio dela.'),
    el('p', {}, `Quando você marcar mais ${falta} ${falta === 1 ? 'técnica' : 'técnicas'} da faixa branca em “Já pratico”, dá para montar o seu aqui.`), el('div', { class: 'fim' }, el('a', { class: 'botao cheio', href: '#/saber' }, 'Marcar o que já pratico')));
  if (!lado) return telaDosLados();
  if (!LADOS.includes(lado)) return null;
  if (montar === 'montar') return telaMontar(lado, escolhas);
  return montar ? null : telaDoLado(lado);
}
function telaDosLados() {
  return el('div', {}, voltar('#/mapa', 'Mapa'), el('h1', {}, 'Meu jogo'), el('p', {}, 'Uma posição, um ataque, um plano B e uma volta. Pequeno, para repetir muito. O resto do jiu-jitsu continua em “Para estudar”.'),
    el('ul', { class: 'lista' }, LADOS.map((l) => { const r = meuCaminho(casa.estado, `meu-${l}`);
      return el('li', {}, el('a', { class: 'linha', href: r ? `#/m/${l}` : `#/m/${l}/montar` }, el('span', { class: 'nome' }, LADO[l], el('small', {}, r ? r.nome : 'Montar')), r && tracado(`meu-${l}`))); })));
}
function telaDoLado(lado) {
  const id = `meu-${lado}`; const r = meuCaminho(casa.estado, id);
  if (!r) return telaMontar(lado, []);
  const desfazer = () => caixa('Desfazer este jogo?', el('p', {}, 'O caminho sai do treino. As técnicas marcadas continuam marcadas.'), [['Desfazer', () => { if (mudar({ meuJogo: { ...casa.estado.meuJogo, [lado]: null } })) location.hash = '#/m'; }]], 'Manter');
  return el('article', {}, el('div', { class: 'topo caminhos' }, voltar('#/m', 'Meu jogo'), el('h1', {}, r.nome), tracado(id)), el('p', {}, 'Toque num passo para ver como fazer. O tracejado é o plano B e a volta.'), desenharCaminho(id),
    el('div', { class: 'fim' }, el('button', { type: 'button', class: 'cheio', onclick: () => comecarMeuJogo(lado) }, 'Treinar: 3 rounds de 5 min'), el('a', { class: 'botao vazado', href: `#/m/${lado}/montar` }, 'Mudar'), el('button', { type: 'button', class: 'texto', onclick: desfazer }, 'Desfazer')),
    el('p', { class: 'miudo' }, 'Ele também entra sozinho nos treinos com shadow. Se você ficou preso em alguma posição, ela vem primeiro. Treinar por aqui é extra: não conta como o treino do dia.'));
}
function telaMontar(lado, escolhas) {
  const [casaDele, ataque, plano, volta] = escolhas; const { faixa, estudadas } = casa.estado; const base = `#/m/${lado}/montar`;
  const nome = (id) => fichaDe.get(id).nome; const aqui = [base, ...escolhas].join('/');
  const tras = escolhas.length ? voltar([base, ...escolhas.slice(0, -1)].join('/'), 'Pergunta anterior') : voltar('#/m', 'Meu jogo');
  const opcao = (id, titulo, sub) => el('li', {}, el('a', { class: 'linha', href: `${aqui}/${id}` }, el('span', { class: 'nome' }, titulo, sub && el('small', {}, sub)), estudadas[id] && el('span', { class: 'feita' }, '✓ já pratico')));
  const pergunta = (n, titulo, sub, corpoDela) => el('div', {}, tras, el('p', { class: 'miudo' }, `${TITULO_LADO[lado]}, pergunta ${n} de 4`), el('h1', {}, titulo), sub && el('p', {}, sub), corpoDela);
  const respostas = (xs) => el('ul', { class: 'lista' }, [...xs].sort((a, b) => Boolean(estudadas[b.id]) - Boolean(estudadas[a.id])).map((x) => opcao(x.id, nome(x.id), x.quando)));
  if (!casaDele) return pergunta(1, 'Onde você gosta de lutar?', null, el('ul', { class: 'lista' }, casasDoJogo(lado, faixa).map((c) => opcao(c.chave, c.nome))));
  const ataques = ataquesDoJogo(lado, casaDele, faixa); if (!ataques.length) return null;
  if (!ataque) {
    const minhas = ataques.filter((id) => estudadas[id]); const outras = ataques.filter((id) => !estudadas[id]); const linhas = (ids) => el('ul', { class: 'lista' }, ids.map((id) => opcao(id, nome(id))));
    return pergunta(2, 'Qual é o seu ataque principal?', 'Aquele que você mais tenta no rola.', minhas.length ? [linhas(minhas), outras.length > 0 && el('details', { class: 'dobra' }, el('summary', {}, `Outros da sua faixa (${outras.length})`), linhas(outras))] : linhas(outras));
  }
  const planos = planosDoJogo(lado, casaDele, ataque, faixa); if (!ataques.includes(ataque)) return null;
  if (!plano) return pergunta(3, 'E se ele defender?', `Você tenta: ${nome(ataque)}. Escolha a reação que você mais encontra.`, respostas(planos));
  const voltas = voltasDoJogo(lado, casaDele, ataque, plano, faixa); if (!planos.some((p) => p.id === plano)) return null;
  if (!volta) return pergunta(4, 'E se der errado?', 'Escolha a volta: o que você faz para retomar o seu jogo.', respostas(voltas));
  const jogo = { casa: casaDele, ataque, plano, volta }; const r = escolhas.length === 4 ? caminhoDoJogo(lado, jogo, faixa) : null; if (!r) return null;
  const guardar = () => { if (mudar({ meuJogo: { ...casa.estado.meuJogo, [lado]: jogo } })) { avisar('Este é o seu jogo.'); location.hash = `#/m/${lado}`; } };
  return el('article', {}, el('div', { class: 'topo caminhos' }, tras, el('h1', {}, r.nome), tracado('novo', r)), el('p', {}, 'Ficou assim. Toque num passo para ver como fazer.'), desenharCaminho('novo', r),
    el('div', { class: 'fim' }, el('button', { type: 'button', class: 'cheio', onclick: guardar }, 'Este é o meu jogo')));
}
export function telaOutra(chave) {
  const o = OUTRAS.find((x) => x.chave === chave); if (!o) return null;
  return el('article', {}, voltar('#/mapa', 'Mapa'), el('h1', {}, o.nome), el('p', { class: 'lide' }, o.d), lista(FICHAS.filter((f) => o.tipos.includes(f.id.split('-')[0])).map((f) => f.id)));
}

const texto = (t) => { // separa a deixa dele da sua resposta, e o erro da correção
  const m = t.match(/^(Ele [^:]{4,130}|[^:]{0,40}\bele [^:]{4,110}): (.+)$/s) ?? t.match(/^(.+?) (Correção: .+)$/s);
  if (!m) return rico(t);
  return m[2].startsWith('Correção') ? [el('span', { class: 'deixa' }, rico(m[1])), el('span', {}, rico(m[2].replace('Correção: ', '→ ')))] : [el('strong', { class: 'deixa' }, rico(m[1])), el('span', {}, rico(m[2][0].toUpperCase() + m[2].slice(1)))];
};
const corpo = (s) => [s.p && el('p', {}, rico(s.p)), s.i && el(s.n ? 'ol' : 'ul', { class: s.n ? 'passos' : 'pontos' }, s.i.map((x) => el('li', {}, texto(x))))];
const TITULO = { 'Detalhes que fazem funcionar': 'O que faz funcionar', 'Reação do oponente e resposta': 'Se ele reage', 'Reação provável e resposta': 'Se ele reage', 'Defesa e contra-ataque': 'Como se defender', Cadeias: 'Para onde ir', 'Usado em': 'Onde aparece' };
const rotulo = (t) => { const [, nome, lado] = t.match(/^([^(]+?)(?: \((.*)\))?$/) ?? [null, t]; return [TITULO[nome] ?? nome, lado && !/^(DEF-|quem)/.test(lado) ? lado : null]; };
const ABERTAS = /^(Se ele|Detalhes|Erros|Mais fácil)/;

export function telaFicha(id) {
  const f = fichaDe.get(id); if (!f) return null;
  const s = (r) => f.secoes.find((x) => r.test(x.t)); const seg = f.secoes.filter((x) => /^(Segurança|Regra)/.test(x.t)); const passo = s(/^Passo/); const obj = s(/^Objetivo/);
  const regra = [f.aviso, f.campos['Regra por faixa'], f.campos.Regra].filter(Boolean).join(' ').replace(/\[[^\]]*\];? ?/g, '').trim(); const acima = !liberada(f, casa.estado.faixa);
  const casaDe = POSICOES.find((p) => p.fichas.includes(id)); const outra = OUTRAS.find((o) => o.tipos.includes(id.split('-')[0]));
  const marcar = el('button', { type: 'button', onclick: () => {
    const { [id]: tinha, ...resto } = casa.estado.estudadas;
    if (mudar({ estudadas: tinha ? resto : { ...resto, [id]: hoje() } })) avisar(tinha ? 'Desmarcada. Voltou para a fila de estudo.' : 'Marcada. Volta para rever daqui a dois meses.');
    pintar();
  } });
  const pintar = () => { const sim = Boolean(casa.estado.estudadas[id]); marcar.className = sim ? 'vazado' : 'cheio'; marcar.textContent = sim ? '✓ Já pratico' : 'Já pratico'; marcar.setAttribute('aria-pressed', sim); };
  pintar();
  const marcada = casa.estado.estudadas[id];
  const revi = marcada && f.grau && diasEntre(marcada, hoje()) >= REVER_APOS && el('button', { type: 'button', class: 'cheio', onclick: (ev) => { if (mudar({ estudadas: { ...casa.estado.estudadas, [id]: hoje() } })) { avisar('Revista. Volta daqui a dois meses.'); ev.currentTarget.remove(); } } }, 'Revi hoje');
  return el('article', { class: 'ficha' }, casaDe ? voltar(`#/p/${casaDe.chave}`, nomePosicao(casaDe)) : voltar(`#/o/${outra.chave}`, outra.nome),
    el('h1', {}, f.nome), el('p', { class: 'miudo' }, f.grau && el('span', { class: `ponta ${f.faixa}` }), [f.grau, f.ingles].filter(Boolean).join(' · ')),
    acima && el('p', { class: 'cuidado' }, `Esta técnica é da faixa ${f.faixa}. Leia à vontade, mas treine só com o seu professor.`),
    regra && el('p', { class: 'cuidado' }, el('strong', {}, 'Regra. '), rico(regra[0].toUpperCase() + regra.slice(1))),
    (obj?.p || f.resumo) && el('p', { class: 'lide' }, rico(obj?.p || f.resumo)),
    f.campos['Precisa de'] && el('p', {}, `Precisa de: ${f.campos['Precisa de'].toLowerCase()}. Tempo: ${f.campos.Tempo}.`),
    seg.map((x) => el('div', { class: 'cuidado' }, el('strong', {}, x.t.startsWith('Regra') ? 'Regra' : 'Segurança'), corpo(x))),
    passo && el('section', {}, el('h2', {}, 'Passo a passo'), rotulo(passo.t)[1] && el('p', { class: 'miudo' }, rico(rotulo(passo.t)[1])), corpo(passo)),
    f.secoes.filter((x) => x !== passo && x !== obj && !seg.includes(x)).map((x) => el('details', { class: 'dobra', open: ABERTAS.test(x.t) }, el('summary', {}, rotulo(x.t)[0]), corpo(x))),
    (f.de || f.para) && el('p', { class: 'miudo trajeto' }, f.de && ['Vem de: ', rico(f.de), '. '], f.para && ['Leva a: ', rico(f.para), '.']),
    el('div', { class: 'fim' }, revi, marcar));
}

export function telaEstudo(id) {
  const e = estudoDe.get(id); if (!e) return null;
  const s = (r) => e.secoes.find((x) => r.test(x.t)); const p = POSICOES.find((x) => x.estudos.includes(id));
  const faixa = casa.estado.faixa; const conselho = s(/^Por faixa/)?.i?.find((x) => { const c = x.toLowerCase().split(':')[0]; return c.includes(faixa) || (c.includes('em diante') && FAIXAS.indexOf(faixa) >= FAIXAS.findIndex((n) => c.includes(n))); });
  const seg = s(/^Segurança/); const ramo = s(/^O ramo/); const j = s(/^Jogo/)?.p.match(/^JOG-\d\d/)?.[0];
  return el('article', { class: 'ficha' }, voltar(`#/p/${p.chave}`, nomePosicao(p)), el('h1', {}, e.nome), el('p', { class: 'lide' }, e.resumo),
    seg && el('div', { class: 'cuidado' }, el('strong', {}, 'Segurança'), corpo(seg)),
    conselho && el('p', { class: 'destaque' }, el('strong', {}, 'Na sua faixa. '), rico(conselho.replace(/^[^:]+: /, '').replace(/^./, (x) => x.toUpperCase()))),
    el('h2', {}, 'Você começa aqui'), corpo(s(/^Ponto/)), el('h2', {}, 'O caminho'), el('div', { class: 'caminho' }, corpo(s(/^Caminho/))),
    s(/^Desvios/) && [el('h2', {}, 'Se ele muda'), corpo(s(/^Desvios/))], ramo && el('div', { class: 'cuidado' }, el('strong', {}, 'Só marrom e preta, sem kimono'), corpo(ramo)),
    el('h2', {}, 'Onde costuma quebrar'), corpo(s(/^Erro/)), j && el('div', { class: 'fim' }, el('a', { class: 'botao cheio', href: `#/j/${j}` }, 'Treinar este caminho')));
}

export function telaJogo(id) {
  const j = jogoDe(id); if (!j) return null; const p = POSICOES.find((x) => x.jogo === id || x.estudos.includes(j.estudo));
  return el('article', { class: 'ficha' }, p ? voltar(`#/p/${p.chave}`, nomePosicao(p)) : voltar('#/mapa', 'Mapa'), el('h1', {}, j.nome), el('p', { class: 'miudo' }, 'Jogo com parceiro'),
    j.texto ? el('p', { class: 'lide' }, rico(j.texto)) : [el('p', { class: 'lide' }, `Começo: ${j.comeca[0].toLowerCase()}${j.comeca.slice(1)}.`), el('h2', {}, 'Quem vence'), el('ul', { class: 'pontos' }, el('li', {}, j.voce), j.ele !== 'O mesmo' && el('li', {}, j.ele)), j.regra && el('p', {}, `${j.regra}.`)],
    el('p', {}, 'Combinem o ritmo antes. A cada 3 rounds, troquem de papel. Finalização, quando vale, entra devagar.'),
    el('div', { class: 'fim' }, el('button', { type: 'button', class: 'cheio', onclick: () => comecarJogo(id) }, `Começar: 6 rounds de ${j.seg >= 60 && j.seg % 60 === 0 ? `${j.seg / 60} min` : `${j.seg} s`}`)));
}
