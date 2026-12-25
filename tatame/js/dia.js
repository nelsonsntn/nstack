// CONTRATO DO MÓDULO: as telas Hoje, Anotar, Caderno e a primeira abertura.
// - Hoje mostra um treino só; o resto (15 minutos, trocar) é discreto. Anotar leva menos de um minuto e define o foco da semana.
import { casa, mudar, hoje, el, rico, avisar, caixa } from './base.js';
import { TEMAS, contaNoDia, paraRever, gruposParaMarcar, diaFeito, planoDaSemana, semanaDoBloco, pedeSemanaLeve, focoDaSemana, contarPreso, progresso, montarSessao, itensDoDia, ITENS, abrirDados, juntar, diaDaSemana, diasEntre, somarDias, dataBr, FAIXAS, DIAS, posicaoDe } from './nucleo.js';
import { SESSOES, EQUIPAMENTOS } from './treinos.js';
import { comecar, rotuloAndamento } from './cronometro.js';
import { explicarPasso, desenharCaminho, resumoDe } from './explicar.js';
import { grupos, LADO, nomePosicao, itemFicha } from './mapa.js';

const MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const diaPorExtenso = (d) => `${DIAS[diaDaSemana(d)]}${[0, 6].includes(diaDaSemana(d)) ? '' : '-feira'}, ${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;
const nomeSessao = (id) => (id === 'tatame' ? 'Tatame' : SESSOES[id].nome);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);

/** Uma barra por faixa com lacuna, e sempre a atual. Tocar abre a lista do que já pratica. */
export function faixaVisual() {
  const { faixas } = progresso(casa.estado); const ultima = faixas.at(-1).faixa;
  const visiveis = faixas.filter((x) => x.feitas < x.total || x.faixa === ultima);
  return el('a', { class: 'progresso', href: '#/saber' }, visiveis.map(({ faixa, feitas, total }) => el('span', { class: 'parcela' },
    el('span', { class: 'trilho', 'aria-hidden': 'true', var: { parte: `${Math.max(14, (feitas / total) * 100)}%` } }, el('span', { class: `faixa ${faixa}` })),
    el('span', { class: 'miudo' }, `${maiuscula(faixa)}: já pratico ${feitas} de ${total}`))), el('span', { class: 'marcar' }, 'Marcar o que já pratico'));
}

const abertos = new Set(); // grupos abertos, para voltar de "Ver" ao mesmo lugar
/** Lista de marcar: só nomes, por posição. Cada toque grava na hora. */
export function telaSaber() {
  const conta = (g) => `${g.fichas.filter((f) => casa.estado.estudadas[f.id]).length} de ${g.fichas.length}`;
  const grupo = (g) => {
    const total = el('span', { class: 'miudo' }, conta(g));
    const item = (f) => el('li', { class: 'saber' }, el('button', { type: 'button', class: 'linha', 'aria-pressed': Boolean(casa.estado.estudadas[f.id]), onclick: (ev) => {
      const { [f.id]: tinha, ...resto } = casa.estado.estudadas;
      mudar({ estudadas: tinha ? resto : { ...resto, [f.id]: hoje() } }); ev.currentTarget.setAttribute('aria-pressed', String(!tinha)); total.textContent = conta(g);
    } }, el('span', { class: `ponta ${f.faixa}`, title: `Faixa ${f.faixa}` }), el('span', { class: 'nome' }, f.nome)), el('a', { class: 'ver', href: `#/f/${f.id}`, 'aria-label': `Ver ${f.nome}` }, 'Ver'));
    return el('details', { class: 'dobra', open: abertos.has(g.nome), ontoggle: (ev) => abertos[ev.currentTarget.open ? 'add' : 'delete'](g.nome) }, el('summary', {}, el('span', { class: 'nome' }, g.nome), total), el('ul', { class: 'lista' }, g.fichas.map(item)));
  };
  return el('div', {}, el('a', { class: 'voltar', href: '#/caderno' }, '‹ Caderno'), el('h1', {}, 'O que eu já pratico'),
    el('p', {}, 'Praticar não é dominar: é conhecer o caminho e tentar no rola, com alguém do seu nível. Sempre há o que aperfeiçoar. Na dúvida, deixe sem marcar.'),
    el('p', { class: 'miudo' }, 'Não precisa ser de uma vez. O que ficar sem marcar entra na fila de estudo, da branca para cima. O que marcar volta para rever depois de dois meses, uma técnica por vez.'),
    gruposParaMarcar(casa.estado.faixa).map(grupo));
}

const emLista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}` : xs[0]);
const oQueTenho = (itens) => (itens.length === ITENS.length ? 'tudo' : itens.length ? emLista(itens.map((i) => EQUIPAMENTOS[i].toLowerCase())) : 'só o chão');
/** Botões de marcar; aoMudar recebe a lista nova, na ordem de ITENS. */
function marcarItens(inicial, aoMudar) {
  let itens = inicial;
  return el('div', { class: 'itens', role: 'group', 'aria-label': 'Equipamentos' }, ITENS.map((i) => el('button', { type: 'button', 'aria-pressed': itens.includes(i), onclick: (ev) => {
    const tinha = itens.includes(i); itens = ITENS.filter((x) => (x === i ? !tinha : itens.includes(x)));
    ev.currentTarget.setAttribute('aria-pressed', String(!tinha)); aoMudar(itens);
  } }, EQUIPAMENTOS[i])));
}
function escolherItens(depois) {
  let itens = itensDoDia(casa.estado, hoje());
  const guardar = (lista) => { mudar({ hojeTem: { data: hoje(), itens: lista } }); dispatchEvent(new Event('hashchange')); depois?.(); };
  caixa('O que você tem hoje?', el('div', {}, marcarItens(itens, (x) => { itens = x; }), el('p', { class: 'miudo' }, 'Vale só para hoje. O de costume fica em Caderno, Ajustes.')), [['Pronto', () => guardar(itens)], ['Não tenho nada', () => guardar([]), 'vazado']], 'Cancelar');
}
const botaoItens = (antes, depois) => el('button', { type: 'button', class: 'texto tenho', onclick: () => { antes?.(); escolherItens(depois); } }, `Hoje tenho: ${oQueTenho(itensDoDia(casa.estado, hoje()))}`);

function escolherTreino() {
  const bloco = (titulo, ids) => [el('h3', {}, titulo), el('ul', { class: 'lista' }, ids.map((id) => { const s = montarSessao(id, casa.estado, hoje()); return el('li', {}, el('button', { type: 'button', class: 'linha', onclick: () => { fechar(); comecar(id); } }, el('span', { class: 'nome' }, s.nome, el('small', {}, s.sub)), el('span', { class: 'miudo' }, `${s.min.replace('Cerca de ', '')} min`))); }))];
  const fechar = caixa('Escolha o treino', el('div', {}, botaoItens(() => fechar(), escolherTreino), bloco('Em casa', ['forcaA', 'forcaB', 'potencia', 'shadow', 'wrestling', 'locomocao', 'curto']), bloco('Com parceiro', ['jogos', 'rola']), bloco('Soltar o corpo', ['mobilidade10', 'mobilidade40', 'recuperacao']), bloco('Leve, para qualquer pessoa', ['leveA', 'leveB', 'leveC'])));
}
const verPassos = (id) => {
  const vistos = new Map(); montarSessao(id, casa.estado, hoje()).passos.forEach((p) => { if (!vistos.has(p.n)) vistos.set(p.n, p); });
  return el('details', {}, el('summary', {}, 'Ver os exercícios'), el('ul', {}, [...vistos.values()].map((p) => el('li', {}, el('div', { class: 'item' }, p.n, el('span', {}, p.s > 1 ? `${p.s} × ` : '', p.reps ?? (p.sinais ? `${p.sinais} sinais` : p.seg >= 60 ? `${Math.round(p.seg / 60)} min` : `${p.seg} s`))), !p.jogo && [el('p', { class: 'miudo' }, resumoDe(p)), explicarPasso(p)], p.modo === 'roteiro' && desenharCaminho(p.roteiro)))));
};
const metrica = (ficha) => ficha?.secoes.find((s) => s.t.startsWith('Como treinar'))?.i?.find((x) => x.startsWith('Métrica'))?.replace(/^Métrica: /, '').split(/;|\. /)[0].replace(/\.$/, '');

function cartao(id) {
  const e = casa.estado; const dia = hoje(); const feitos = e.treinos.filter((t) => t.data === dia); const meio = rotuloAndamento(e.andamento);
  const b = (r, f, c = 'cheio') => el('button', { type: 'button', class: c, onclick: f }, r);
  const monta = (titulo, sub, acao, outras, extra, tempo) => el('section', { class: 'cartao' }, el('div', { class: 'topo' }, el('p', { class: 'data' }, el('span', {}, maiuscula(diaPorExtenso(dia))), tempo && el('span', {}, tempo)), el('h1', {}, titulo), el('p', {}, sub)), el('div', { class: `cinta faixa ${e.faixa}`, 'aria-hidden': 'true' }), acao, extra, el('div', { class: 'outras' }, outras));
  const trocar = b('Trocar treino', escolherTreino, 'texto');
  if (meio) return monta(nomeSessao(meio.sessao), 'Você parou no meio. O ponto está guardado.', b('Continuar', () => comecar(meio.sessao, meio.fase)), [b('Deixar para lá', () => { mudar({ andamento: null }); dispatchEvent(new Event('hashchange')); }, 'texto')]);
  if (diaFeito(e, dia, id)) return monta('Feito por hoje', emLista([...new Set(feitos.map((t) => nomeSessao(t.sessao)))]), null, [id === 'tatame' && !feitos.some((t) => t.sessao === 'tatame') && el('a', { class: 'botao texto', href: `#/anotar/tatame/${dia}` }, 'Fui à aula também'), b('Mobilidade de 10 min', () => comecar('mobilidade10'), 'texto'), b('Fazer outro treino', escolherTreino, 'texto')]);
  if (id === 'tatame') { const m = metrica(focoDaSemana(e, dia)?.ficha); return monta('Tatame', m ? `No rola, conte: ${m[0].toLowerCase()}${m.slice(1)}.` : 'Dia de aula. Depois, conte aqui onde ficou preso.', el('a', { class: 'botao cheio', href: `#/anotar/tatame/${dia}` }, 'Anotar o treino'), [b('Mobilidade de 10 min', () => comecar('mobilidade10'), 'texto'), trocar]); }
  if (id === 'descanso') return monta('Descanso', 'O corpo melhora no descanso, não no treino.', null, [b('Caminhar e respirar', () => comecar('recuperacao'), 'texto'), trocar]);
  const s = montarSessao(id, e, dia); const { leve } = semanaDoBloco(e, dia);
  return monta(s.nome, `${s.sub}.`, b('Começar', () => comecar(id)), [id === 'jogos' && b('Estou sem parceiro', () => comecar('shadow'), 'texto'), b('Só tenho 15 minutos', () => comecar('curto'), 'texto'), trocar],
    [s.precisa && el('p', { class: 'precisa' }, `Precisa de: ${s.precisa[0].toLowerCase()}${s.precisa.slice(1)}.`), leve && ['forca', 'potencia'].includes(s.tipo) && el('p', { class: 'precisa' }, 'Semana leve: menos séries, de propósito.'), s.adaptada && el('p', { class: 'precisa' }, s.semPuxar ? 'Adaptei ao que você tem. No chão, nada substitui de verdade a puxada.' : 'Adaptei ao que você tem.'), botaoItens(), verPassos(id)], `${s.min} min`);
}

export function telaHoje() {
  const e = casa.estado; const dia = hoje(); const plano = planoDaSemana(e.tatame); const d = diaDaSemana(dia); const segunda = somarDias(dia, -((d + 6) % 7)); const foco = focoDaSemana(e, dia); const { proxima } = progresso(e); const rever = paraRever(e, dia);
  return el('div', { class: 'hoje' }, cartao(plano[d]),
    el('ol', { class: 'semana', 'aria-label': 'Sua semana' }, [1, 2, 3, 4, 5, 6, 0].map((n, i) => { const data = somarDias(segunda, i); const fez = e.treinos.some((t) => t.data === data && contaNoDia(t));
      return el('li', { class: `${n === d ? 'agora' : ''}${plano[n] === 'tatame' ? ' tatame' : ''}`, 'aria-current': n === d ? 'date' : null }, el('span', { 'aria-hidden': 'true' }, DIAS[n].slice(0, 3)), el('b', {}, fez ? '✓' : plano[n] === 'descanso' ? '·' : plano[n] === 'tatame' ? '■' : '○'), el('small', {}, plano[n] === 'tatame' ? 'Tatame' : plano[n] === 'descanso' ? 'Folga' : SESSOES[plano[n]].curto), fez && el('span', { class: 'so-leitor' }, 'feito')); })),
    pedeSemanaLeve(e, dia) && el('p', { class: 'cuidado' }, 'O último tatame pesou bem mais que o normal. Faça uma semana leve: metade das séries, ou só mobilidade.'),
    el('section', { class: 'estudo' }, foco ? [el('h2', {}, `Foco: ${nomePosicao(foco.posicao).toLowerCase()}`), el('p', {}, foco.vezes === 1 ? 'Foi onde você ficou preso no último registro. ' : `Você ficou preso ali ${foco.vezes} vezes em duas semanas. `, 'A sombra e os jogos já apontam para lá.'), el('ul', { class: 'lista' }, foco.ficha && itemFicha(foco.ficha), el('li', {}, el('a', { class: 'linha', href: `#/p/${foco.posicao.chave}` }, el('span', { class: 'nome' }, 'Ver as saídas no mapa'))))]
      : proxima && [el('h2', {}, 'Para estudar'), el('ul', { class: 'lista' }, itemFicha(proxima))],
      rever && [el('h2', {}, 'Para rever'), el('ul', { class: 'lista' }, itemFicha(rever)), el('p', { class: 'miudo' }, `Faz ${Math.floor(diasEntre(e.estudadas[rever.id], dia) / 30)} meses. Abra, relembre e tente no próximo treino.`)]),
    faixaVisual());
}

let rascunho = null;
export function telaAnotar(sessao, data) {
  if (sessao !== 'tatame' && !Object.hasOwn(SESSOES, sessao)) return null;
  const chave = `${sessao}/${data}`; if (rascunho?.chave !== chave) rascunho = { chave, preso: [], esforco: null, nota: '', data: /^\d{4}-\d\d-\d\d$/.test(data) ? data : hoje() };
  const luta = ['tatame', 'jogos', 'rola'].includes(sessao);
  const alternar = (p) => (ev) => { const tem = rascunho.preso.includes(p.chave); rascunho.preso = tem ? rascunho.preso.filter((x) => x !== p.chave) : [...rascunho.preso, p.chave]; ev.currentTarget.setAttribute('aria-pressed', !tem); };
  const notas = el('div', { class: 'notas', role: 'group', 'aria-label': 'Esforço de 1 a 10' }, Array.from({ length: 10 }, (_, i) => el('button', { type: 'button', 'aria-pressed': rascunho.esforco === i + 1, onclick: (ev) => { rascunho.esforco = i + 1; [...notas.children].forEach((x) => x.setAttribute('aria-pressed', x === ev.currentTarget)); } }, String(i + 1))));
  const nota = el('textarea', { id: 'nota', rows: 3, maxlength: 500, oninput: (ev) => { rascunho.nota = ev.target.value; } }); nota.value = rascunho.nota;
  const quando = el('input', { type: 'date', id: 'quando', max: hoje(), onchange: (ev) => { if (ev.target.value && ev.target.value <= hoje()) rascunho.data = ev.target.value; } }); quando.value = rascunho.data;
  const guardar = () => {
    const r = rascunho; if (!r) return; rascunho = null;
    const treino = { id: `${r.data}-${Date.now().toString(36)}`, data: r.data, sessao, esforco: r.esforco, preso: r.preso, nota: r.nota.trim() };
    if (mudar({ treinos: [...casa.estado.treinos, treino].sort((a, b) => a.data.localeCompare(b.data)) })) avisar(r.preso.length ? 'Guardado. O foco da semana já mudou no Hoje.' : 'Guardado.');
    location.hash = '#/hoje';
  };
  return el('div', { class: 'anotar' }, el('div', { class: `laco ${casa.estado.faixa}`, 'aria-hidden': 'true' }, el('span', { class: 'volta' }), el('span', { class: 'cabo', var: { giro: '38deg' } }), el('span', { class: 'cabo', var: { giro: '-32deg' } }), el('span', { class: 'miolo' })), el('h1', {}, sessao === 'tatame' ? 'Como foi o tatame?' : 'Treino feito'),
    luta && el('section', {}, el('h2', {}, 'Onde você ficou preso?'), el('p', { class: 'miudo' }, 'Marque quantas quiser, ou nenhuma.'),
      el('div', { class: 'mapa' }, grupos().map(([nome, ps]) => el('div', { class: 'andar' }, el('h3', {}, nome), el('div', {}, ps.map((p) => el('button', { type: 'button', 'aria-pressed': rascunho.preso.includes(p.chave), 'aria-label': nomePosicao(p), onclick: alternar(p) }, LADO[p.lado]))))))),
    el('section', {}, el('h2', {}, luta ? 'Esforço na última rodada' : 'Quanto pesou?'), notas, el('p', { class: 'miudo' }, '1 é passeio, 10 é tudo o que você tinha.')),
    el('section', {}, el('label', { for: 'nota' }, el('h2', {}, 'Uma coisa que funcionou, ou uma dúvida')), nota),
    el('p', { class: 'quando' }, el('label', { for: 'quando' }, 'Dia '), quando), el('div', { class: 'fim' }, el('button', { type: 'button', class: 'cheio', onclick: guardar }, 'Guardar'), el('a', { class: 'botao texto', href: '#/hoje' }, sessao === 'tatame' ? 'Agora não' : 'Não guardar')));
}

const escolhaFaixa = (depois) => { const g = el('div', { class: 'faixas', role: 'group', 'aria-label': 'Sua faixa' }, FAIXAS.map((f) => el('button', { type: 'button', 'aria-pressed': casa.estado.faixa === f, onclick: (ev) => { mudar({ faixa: f }); [...g.children].forEach((x) => x.setAttribute('aria-pressed', x === ev.currentTarget)); depois?.(); } }, el('span', { class: `faixa ${f}` }), maiuscula(f)))); return g; };
const escolhaDias = () => el('div', { class: 'dias', role: 'group', 'aria-label': 'Dias de tatame' }, [1, 2, 3, 4, 5, 6, 0].map((n) => el('button', { type: 'button', 'aria-label': DIAS[n], 'aria-pressed': casa.estado.tatame.includes(n), onclick: (ev) => { const t = casa.estado.tatame; const tem = t.includes(n); mudar({ tatame: tem ? t.filter((x) => x !== n) : [...t, n].sort() }); ev.currentTarget.setAttribute('aria-pressed', !tem); } }, DIAS[n].slice(0, 3))));
const NOME_TEMA = { claro: 'Claro', escuro: 'Escuro', aparelho: 'Como o aparelho' };
const escolhaTema = () => { const g = el('div', { class: 'temas', role: 'group', 'aria-label': 'Aparência' }, TEMAS.map((t) => el('button', { type: 'button', 'aria-pressed': casa.estado.tema === t, onclick: (ev) => { mudar({ tema: t }); [...g.children].forEach((x) => x.setAttribute('aria-pressed', x === ev.currentTarget)); } }, NOME_TEMA[t]))); return g; };

export function telaInicio() {
  return el('div', { class: 'inicio' }, el('h1', {}, 'Tatame'), el('p', { class: 'lide' }, 'O treino de hoje, o mapa das posições e um caderno. Nada sai deste aparelho.'),
    el('h2', {}, 'Sua faixa'), escolhaFaixa(), el('h2', {}, 'Dias de tatame'), escolhaDias(),
    el('p', { class: 'miudo' }, 'O aplicativo não substitui a aula. Onde ele e o seu professor divergirem, vale o professor. Dor aguda numa articulação é sinal para parar.'),
    el('div', { class: 'fim' }, el('button', { type: 'button', class: 'cheio', onclick: () => { mudar({ pronto: true }); location.hash = '#/hoje'; dispatchEvent(new Event('hashchange')); } }, 'Entrar'), el('button', { type: 'button', class: 'texto', onclick: trazer }, 'Já uso em outro aparelho')));
}

function guardarCopia() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(casa.estado, null, 1)], { type: 'application/json' }));
  const a = el('a', { href: url, download: `tatame-${hoje()}.json` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  avisar('Cópia guardada em Downloads. Abra-a no outro aparelho.');
}
function trazer() {
  const campo = el('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    const arquivo = campo.files[0]; if (!arquivo) return;
    if (arquivo.size > 2e6) { avisar('Esse arquivo é grande demais para ser uma cópia do Tatame.', true); return; }
    const r = abrirDados(await arquivo.text());
    if (!r.ok) { avisar(r.motivo === 'futuro' ? 'Esta cópia é de uma versão mais nova do Tatame. Atualize o aplicativo.' : 'Esse arquivo não é uma cópia do Tatame.', true); return; }
    const antes = casa.estado.treinos.length;
    if (!mudar(juntar(casa.estado, r.estado))) return;
    const novos = casa.estado.treinos.length - antes; avisar(novos === 0 ? 'Pronto. Nenhum treino novo nessa cópia.' : novos === 1 ? 'Pronto. 1 treino a mais neste aparelho.' : `Pronto. ${novos} treinos a mais neste aparelho.`);
    location.hash = '#/caderno'; dispatchEvent(new Event('hashchange'));
  } }); campo.click();
}

export function telaCaderno() {
  const e = casa.estado; const preso = contarPreso(e, hoje(), 30); const maior = preso[0]?.vezes ?? 1; const treinos = [...e.treinos].reverse(); const mes = e.treinos.filter((t) => { const i = diasEntre(t.data, hoje()); return i >= 0 && i < 30; }).length;
  const apagar = (t) => caixa('Apagar este registro?', el('p', {}, `${nomeSessao(t.sessao)}, ${dataBr(t.data)}. Não dá para desfazer.`), [['Apagar o registro', () => { mudar({ treinos: casa.estado.treinos.filter((x) => x.id !== t.id) }); avisar('Registro apagado.'); dispatchEvent(new Event('hashchange')); }]], 'Manter');
  const linha = (t) => el('li', {}, el('details', { class: 'registro' }, el('summary', {}, el('span', { class: 'nome' }, nomeSessao(t.sessao), el('small', {}, t.preso.map((p) => nomePosicao(posicaoDe.get(p))).join(', ') || (t.esforco ? `Esforço ${t.esforco}` : ''))), el('span', { class: 'miudo' }, dataBr(t.data).slice(0, 5))), t.esforco && el('p', {}, `Esforço ${t.esforco} de 10.`), t.nota && el('p', {}, rico(t.nota)), el('button', { type: 'button', class: 'texto', onclick: () => apagar(t) }, 'Apagar')));
  return el('div', {}, el('h1', {}, 'Caderno'), faixaVisual(),
    el('a', { class: 'botao vazado', href: `#/anotar/tatame/${hoje()}` }, 'Anotar um treino'),
    el('h2', {}, 'Onde você mais fica preso'), preso.length ? el('ul', { class: 'barras' }, preso.slice(0, 6).map(({ posicao, vezes }) => el('li', {}, el('a', { href: `#/p/${posicao.chave}` }, nomePosicao(posicao)), el('span', { class: 'barra', var: { parte: `${(vezes / maior) * 100}%` } }), el('b', {}, String(vezes))))) : el('p', { class: 'vazio' }, 'Depois de cada tatame, marque onde ficou preso. O que mais se repete vira o foco da semana.'),
    el('h2', {}, 'Treinos'), treinos.length ? [el('p', { class: 'miudo' }, `${mes} nos últimos 30 dias`), el('ul', { class: 'lista' }, treinos.slice(0, 20).map(linha)), treinos.length > 20 && el('details', { class: 'dobra' }, el('summary', {}, `Mais antigos (${treinos.length - 20})`), el('ul', { class: 'lista' }, treinos.slice(20, 300).map(linha)))] : el('p', { class: 'vazio' }, 'Nenhum treino guardado ainda.'),
    el('details', { class: 'dobra ajustes' }, el('summary', {}, 'Ajustes'), el('h3', {}, 'Aparência'), escolhaTema(), el('h3', {}, 'Sua faixa'), escolhaFaixa(), el('h3', {}, 'Dias de tatame'), escolhaDias(),
      el('h3', {}, 'O que você costuma ter'), marcarItens(e.tem, (tem) => mudar({ tem })),
      el('h3', {}, 'Som do cronômetro'), el('label', { class: 'chave' }, el('input', { type: 'checkbox', checked: e.som, onchange: (ev) => mudar({ som: ev.target.checked }) }), 'Tocar os sinais'),
      el('h3', {}, 'Levar para outro aparelho'), el('p', { class: 'miudo' }, 'Guarde uma cópia aqui e traga-a lá. Os treinos dos dois se juntam, sem repetir.'), el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'vazado', onclick: guardarCopia }, 'Guardar uma cópia'), el('button', { type: 'button', class: 'vazado', onclick: trazer }, 'Trazer uma cópia'))));
}
