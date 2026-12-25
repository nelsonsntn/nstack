// CONTRATO DO MÓDULO: as regras do Tatame, puras (sem DOM, relógio, rede nem armazenamento; o "hoje" sempre vem de fora).
// - Semana: planoDaSemana(diasDeTatame) → 7 sessões, domingo = 0 (Volume 1, 8.2). Bloco de 4 semanas: semanaDoBloco (8.8).
// - Foco: focoDaSemana(estado, hoje) → a posição em que mais se ficou preso em 14 dias; empate = a mais urgente (8.7).
// - montarSessao(id, estado, hoje) → passos prontos; expandir(passos) → fases que o cronômetro percorre.
// - Faixa: nunca sugere ficha acima da faixa da pessoa (liberada).
// - Dados: abrirDados(texto) → {ok, estado} ou {ok:false, motivo:'estragado'|'futuro'}; versão atual 1; juntar() une dois aparelhos.
import { SESSOES, ROTEIROS, RESTRICOES, ETAPAS, ETAPA_USA, EQUIPAMENTOS, OUTRAS, JOGOS, POSICOES, JOGO, fechoDe } from './treinos.js';
import { FICHAS, ESTUDOS } from './livros.js';
import { EXPLICACOES } from './explicacoes.js';

export const VERSAO_DADOS = 1;
export const FAIXAS = ['branca', 'azul', 'roxa', 'marrom', 'preta'];
export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const ITENS = Object.keys(EQUIPAMENTOS);
const JANELA_FOCO = 14;

export const fichaDe = new Map(FICHAS.map((f) => [f.id, f]));
export const estudoDe = new Map(ESTUDOS.map((e) => [e.id, e]));
export const posicaoDe = new Map(POSICOES.map((p) => [p.chave, p]));

/* datas em aaaa-mm-dd, sempre no fuso do aparelho */
export const dataLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const emDias = (data) => { const [a, m, d] = data.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, d) / 864e5); };
export const diasEntre = (a, b) => emDias(b) - emDias(a);
export const somarDias = (data, n) => new Date((emDias(data) + n) * 864e5).toISOString().slice(0, 10);
export const diaDaSemana = (data) => (emDias(data) + 4) % 7;
export const dataBr = (data) => data.split('-').reverse().join('/');

/* faixa */
export const nivel = (faixa) => FAIXAS.indexOf(faixa);
export const liberada = (ficha, faixa) => nivel(ficha.faixa) <= nivel(faixa);

/* dados */
export const TEMAS = ['claro', 'escuro', 'aparelho'];
export const estadoNovo = () => ({ versao: VERSAO_DADOS, pronto: false, faixa: 'branca', tatame: [2, 4], som: true, tema: 'aparelho', tem: ITENS, hojeTem: null, etapas: { flexao: 0, suporte: 0, remada: 0, barra: 0 }, estudadas: {}, meuJogo: { baixo: null, cima: null }, treinos: [], andamento: null });
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const itensValidos = (v) => ITENS.filter((i) => v.includes(i));
const treinoValido = (t) => t && typeof t.id === 'string' && DATA.test(t.data) && (t.sessao === 'tatame' || Object.hasOwn(SESSOES, t.sessao));

export function abrirDados(texto) {
  if (texto === null || texto === undefined) return { ok: true, estado: estadoNovo() };
  let d;
  try { d = JSON.parse(texto); } catch { return { ok: false, motivo: 'estragado' }; }
  if (!d || typeof d !== 'object' || Array.isArray(d) || !inteiro(d.versao, 1, 1e6)) return { ok: false, motivo: 'estragado' };
  if (d.versao > VERSAO_DADOS) return { ok: false, motivo: 'futuro' };
  const n = estadoNovo();
  const estado = {
    ...n, pronto: d.pronto === true, som: d.som !== false, tema: TEMAS.includes(d.tema) ? d.tema : n.tema,
    faixa: FAIXAS.includes(d.faixa) ? d.faixa : n.faixa,
    tatame: Array.isArray(d.tatame) ? [...new Set(d.tatame.filter((x) => inteiro(x, 0, 6)))].sort() : n.tatame,
    tem: Array.isArray(d.tem) ? itensValidos(d.tem) : n.tem,
    hojeTem: DATA.test(d.hojeTem?.data) && Array.isArray(d.hojeTem.itens) ? { data: d.hojeTem.data, itens: itensValidos(d.hojeTem.itens) } : null,
    etapas: Object.fromEntries(Object.keys(ETAPAS).map((k) => [k, inteiro(d.etapas?.[k], 0, ETAPAS[k].length - 1) ? d.etapas[k] : 0])),
    estudadas: Object.fromEntries(Object.entries(d.estudadas ?? {}).filter(([k, v]) => fichaDe.has(k) && DATA.test(v))),
    meuJogo: { baixo: jogoValido('baixo', d.meuJogo?.baixo), cima: jogoValido('cima', d.meuJogo?.cima) },
    treinos: (Array.isArray(d.treinos) ? d.treinos : []).filter(treinoValido).map((t) => ({
      id: t.id.slice(0, 40), data: t.data, sessao: t.sessao, esforco: inteiro(t.esforco, 1, 10) ? t.esforco : null,
      preso: (Array.isArray(t.preso) ? t.preso : []).filter((p) => posicaoDe.has(p)), nota: String(t.nota ?? '').slice(0, 500),
    })),
    andamento: d.andamento && Object.hasOwn(SESSOES, d.andamento.sessao) && DATA.test(d.andamento.data) && inteiro(d.andamento.fase, 0, 9999) ? { sessao: d.andamento.sessao, data: d.andamento.data, fase: d.andamento.fase } : null,
  };
  return { ok: true, estado };
}

const maisNovas = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, [a[k], b[k]].filter(Boolean).sort().at(-1)]));
/** Une a cópia trazida de outro aparelho ao que já está aqui, sem repetir treino nem perder nada. */
export function juntar(aqui, vindo) {
  const porId = new Map([...vindo.treinos, ...aqui.treinos].map((t) => [t.id, t]));
  const base = aqui.pronto ? aqui : vindo;
  return { ...base, pronto: true, andamento: aqui.andamento,
    estudadas: maisNovas(vindo.estudadas, aqui.estudadas),
    meuJogo: { baixo: aqui.meuJogo.baixo ?? vindo.meuJogo.baixo, cima: aqui.meuJogo.cima ?? vindo.meuJogo.cima },
    treinos: [...porId.values()].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id)) };
}

/* semana */
export function planoDaSemana(tatame) {
  const plano = Array(7).fill(null);
  if (!tatame.length) return ['descanso', 'forcaA', 'shadow', 'potencia', 'mobilidade40', 'forcaB', 'jogos'];
  tatame.forEach((d) => { plano[d] = 'tatame'; });
  const livres = [1, 2, 3, 4, 5, 6, 0].filter((d) => !plano[d]);
  if (livres.length) plano[livres.pop()] = 'descanso'; // domingo, se der; senão, o último dia livre
  const fila = { 1: ['forcaA'], 2: ['forcaA', 'forcaB'], 3: ['forcaA', 'potencia', 'forcaB'], 4: ['forcaA', 'potencia', 'forcaB', 'jogos'], 5: ['forcaA', 'potencia', 'mobilidade40', 'forcaB', 'jogos'] }[livres.length] ?? [];
  livres.forEach((d, i) => { plano[d] = fila[i]; });
  return plano;
}

/** Semana 1 a 4 do bloco (a 4 é leve). Do segundo bloco em diante, a semana 1 já usa o volume da 2. */
export function semanaDoBloco(estado, hoje) {
  const inicio = estado.treinos.map((t) => t.data).filter((d) => d <= hoje).sort()[0] ?? hoje;
  const semanas = Math.floor(diasEntre(somarDias(inicio, -((diaDaSemana(inicio) + 6) % 7)), hoje) / 7);
  const semana = (semanas % 4) + 1;
  return { semana, volume: semana === 1 && semanas >= 4 ? 2 : semana, leve: semana === 4 };
}
const SERIES = { forca: [2, 3, 3, 2], potencia: [3, 4, 4, 2] };

/** O corpo pediu menos? Esforço do último tatame 2 pontos acima da média dos anteriores (8.8). */
export function pedeSemanaLeve(estado, hoje) {
  const notas = estado.treinos.filter((t) => t.sessao === 'tatame' && t.esforco && diasEntre(t.data, hoje) <= 42).map((t) => t.esforco);
  if (notas.length < 4) return false;
  const antes = notas.slice(0, -1);
  return notas.at(-1) >= antes.reduce((a, b) => a + b, 0) / antes.length + 2;
}

/* foco (a dívida técnica) */
export function contarPreso(estado, hoje, dias) {
  const conta = new Map();
  for (const t of estado.treinos) {
    const idade = diasEntre(t.data, hoje);
    if (idade >= 0 && idade < dias) t.preso.forEach((p) => conta.set(p, (conta.get(p) ?? 0) + 1));
  }
  return [...conta].map(([chave, vezes]) => ({ posicao: posicaoDe.get(chave), vezes })).sort((a, b) => b.vezes - a.vezes || a.posicao.ordem - b.posicao.ordem);
}

export function focoDaSemana(estado, hoje) {
  const mais = contarPreso(estado, hoje, JANELA_FOCO)[0];
  if (!mais) return null;
  const { posicao, vezes } = mais;
  return { posicao, vezes, ficha: proximaFichaDe(posicao, estado), roteiro: posicao.roteiro || null, jogo: posicao.jogo };
}
/** A primeira ficha da posição que ainda não sabe, da faixa mais baixa para a mais alta; sabendo todas, a primeira. Nunca acima da faixa. */
export function proximaFichaDe(posicao, estado) {
  const fs = posicao.fichas.map((id) => fichaDe.get(id)).filter((f) => liberada(f, estado.faixa)).sort((a, b) => nivel(a.faixa) - nivel(b.faixa));
  return fs.find((f) => !estado.estudadas[f.id]) ?? fs[0] ?? null;
}

/* progresso: estado.estudadas guarda o que o atleta marcou como "já pratico" e a data em que marcou ou reviu. Não é grau. */
const EM_ORDEM = ['primeira aula', 'antes do 1º', 'até o 1º', '1º', '2º', '3º', '4º'];
const pesoDoGrau = (f) => { const i = EM_ORDEM.findIndex((g) => f.grau.includes(g)); return i < 0 ? 9 : i; };
export const fichasDaFaixa = (faixa) => FICHAS.filter((f) => f.faixa === faixa && f.grau).map((f, i) => [f, i]).sort((a, b) => pesoDoGrau(a[0]) - pesoDoGrau(b[0]) || a[1] - b[1]).map(([f]) => f);
const ateAFaixa = (faixa) => FAIXAS.slice(0, nivel(faixa) + 1);
/** Conta cada faixa até a atual. A próxima é a primeira lacuna, começando pela branca. */
export function progresso(estado) {
  const porFaixa = ateAFaixa(estado.faixa).map((faixa) => [faixa, fichasDaFaixa(faixa)]).filter(([, fs]) => fs.length);
  return { faixas: porFaixa.map(([faixa, fs]) => ({ faixa, feitas: fs.filter((f) => estado.estudadas[f.id]).length, total: fs.length })),
    proxima: porFaixa.flatMap(([, fs]) => fs).find((f) => !estado.estudadas[f.id]) ?? null };
}
export const REVER_APOS = 60; // dias
/** A técnica há mais tempo sem revisão, se passou de dois meses. Uma por dia: marcou ou reviu algo hoje, não pede outra. */
export function paraRever(estado, hoje) {
  if (Object.values(estado.estudadas).includes(hoje)) return null;
  const vencidas = ateAFaixa(estado.faixa).flatMap(fichasDaFaixa).filter((f) => estado.estudadas[f.id] && diasEntre(estado.estudadas[f.id], hoje) >= REVER_APOS);
  return vencidas.reduce((a, b) => (!a || estado.estudadas[b.id] < estado.estudadas[a.id] ? b : a), null);
}
const passoDeRever = (f) => ({ n: `Rever: ${f.nome}`, d: 'Devagar, dos dois lados, imaginando o oponente.', seg: 120, modo: 'troca', f: f.id, rever: f.id });
/** Tudo até a faixa, agrupado para marcar o que já pratica: base, cada posição, defesa pessoal. Cada ficha aparece uma vez. */
export function gruposParaMarcar(faixa) {
  const doTipo = (chave) => { const o = OUTRAS.find((x) => x.chave === chave); return [o.nome, FICHAS.filter((f) => o.tipos.includes(f.id.split('-')[0])).map((f) => f.id)]; };
  const posicoes = [...new Set(POSICOES.map((p) => p.nome))].map((nome) => [nome, POSICOES.filter((p) => p.nome === nome).flatMap((p) => p.fichas)]);
  const vistas = new Set();
  const reservadas = new Set(doTipo('defesa-pessoal')[1]);
  return [doTipo('base'), ...posicoes.map(([n, ids]) => [n, ids.filter((id) => !reservadas.has(id))]), doTipo('defesa-pessoal')].map(([nome, ids]) => ({ nome,
    fichas: ids.map((id) => fichaDe.get(id)).filter((f) => f.grau && liberada(f, faixa) && !vistas.has(f.id) && vistas.add(f.id)).sort((a, b) => nivel(a.faixa) - nivel(b.faixa)) })).filter((g) => g.fichas.length);
}

/* meu jogo: uma posição, um ataque, um plano B e uma volta, para cada lado. Só oferece o que a faixa permite. */
export const LADOS = ['baixo', 'cima'];
const BASE_MINIMA = 20; // técnicas marcadas antes de um faixa-branca escolher um jogo
export const faltaParaJogo = (estado) => (estado.faixa === 'branca' ? Math.max(0, BASE_MINIMA - fichasDaFaixa('branca').filter((f) => estado.estudadas[f.id]).length) : 0);
const pode = (id, faixa) => liberada(fichaDe.get(id), faixa);
const casaDoJogo = (lado, casa) => (Object.hasOwn(JOGO, lado) && Object.hasOwn(JOGO[lado].casas, casa) ? JOGO[lado].casas[casa] : null);
const ataqueDoJogo = (lado, casa, ataque) => { const c = casaDoJogo(lado, casa); return c && Object.hasOwn(c.ataques, ataque) ? c.ataques[ataque] : null; };
export function planosDoJogo(lado, casa, ataque, faixa) {
  return (ataqueDoJogo(lado, casa, ataque)?.planos ?? []).filter(([, id]) => pode(id, faixa)).map(([quando, id]) => ({ quando, id }));
}
export function ataquesDoJogo(lado, casa, faixa) {
  return Object.entries(casaDoJogo(lado, casa)?.ataques ?? {}).filter(([id, a]) => [id, ...a.inicio].every((x) => pode(x, faixa)) && planosDoJogo(lado, casa, id, faixa).length).map(([id]) => id);
}
export const casasDoJogo = (lado, faixa) => Object.entries(JOGO[lado].casas).filter(([casa]) => ataquesDoJogo(lado, casa, faixa).length).map(([chave, c]) => ({ chave, nome: c.nome }));
/** As voltas que não repetem o que já está no caminho. */
export function voltasDoJogo(lado, casa, ataque, plano, faixa) {
  const usadas = [ataque, plano, ...(ataqueDoJogo(lado, casa, ataque)?.inicio ?? [])];
  return JOGO[lado].voltas.filter(([, id, menos]) => menos !== casa && !usadas.includes(id) && pode(id, faixa)).map(([quando, id]) => ({ quando, id }));
}
/** As escolhas formam um jogo permitido para a faixa? */
export const jogoServe = (lado, j, faixa) => ataquesDoJogo(lado, j.casa, faixa).includes(j.ataque) && planosDoJogo(lado, j.casa, j.ataque, faixa).some((p) => p.id === j.plano) && voltasDoJogo(lado, j.casa, j.ataque, j.plano, faixa).some((v) => v.id === j.volta);
function jogoValido(lado, j) { // a faixa não apaga nada: quem baixa a faixa por engano não perde o jogo
  if (!j || typeof j !== 'object' || !jogoServe(lado, j, FAIXAS.at(-1))) return null;
  return { casa: j.casa, ataque: j.ataque, plano: j.plano, volta: j.volta };
}
const noDoJogo = (id) => `${fichaDe.get(id).nome} (${id})`;
/** O jogo no mesmo formato dos caminhos prontos. */
export function caminhoDoJogo(lado, j, faixa) {
  if (!j || !jogoServe(lado, j, faixa)) return null;
  const c = casaDoJogo(lado, j.casa); const a = c.ataques[j.ataque]; const fim = a.fim && pode(a.fim, faixa) && a.fim !== j.plano ? [a.fim] : [];
  const quando = (lista, id) => lista.find((x) => x.id === id).quando;
  return { nome: `${c.nome}: ${minuscula(fichaDe.get(j.ataque).nome)}`, caminho: [...a.inicio, j.ataque, ...fim].map(noDoJogo),
    desvios: [{ de: a.inicio.length, quando: quando(planosDoJogo(lado, j.casa, j.ataque, faixa), j.plano), passos: [noDoJogo(j.plano)] },
      { de: 0, quando: quando(voltasDoJogo(lado, j.casa, j.ataque, j.plano, faixa), j.volta), passos: [noDoJogo(j.volta)] }] };
}
export const meuCaminho = (estado, id) => { const lado = LADOS.find((l) => id === `meu-${l}`); return lado ? caminhoDoJogo(lado, estado.meuJogo[lado], estado.faixa) : null; };
/** Caminho pronto (R1…R6) ou o da pessoa (meu-baixo, meu-cima). */
export const caminhoDe = (id, estado) => (Object.hasOwn(ROTEIROS, id) ? ROTEIROS[id] : meuCaminho(estado, id));
/** Com um jogo por baixo e outro por cima, cada semana é de um. */
function meuDaVez(estado, hoje) {
  const meus = LADOS.map((l) => `meu-${l}`).filter((id) => meuCaminho(estado, id));
  return meus.length ? meus[semanaCorrida(hoje) % meus.length] : null;
}
const doRoteiro = (id) => ({ roteiro: id, ...(id.startsWith('meu-') ? { n: 'Meu jogo' } : {}) });
/** Os passos para treinar só o jogo: três rounds, cada um com a sua regra, e a respiração. */
export const treinoDoJogo = (lado) => [{ ...doRoteiro(`meu-${lado}`), modo: 'roteiro', seg: 300, s: 3, desc: 60, restricao: 0 }, ...fechoDe('shadow', 20)];

/** O treino do dia já foi feito? Em dia de tatame, soltar o corpo não conta: a aula ainda pode vir. */
const SOLTAR = ['mobilidade10', 'mobilidade40', 'recuperacao'];
/** Treinar só o próprio jogo é extra: não ocupa o lugar do treino do dia. */
export const contaNoDia = (t) => t.sessao !== 'meujogo';
export const diaFeito = (estado, dia, plano) => estado.treinos.some((t) => t.data === dia && contaNoDia(t) && !(plano === 'tatame' && SOLTAR.includes(t.sessao)));

/* sessão pronta */
const semanaCorrida = (hoje) => Math.floor(emDias(hoje) / 7);
const roteiroPronto = (estado, hoje) => focoDaSemana(estado, hoje)?.roteiro ?? Object.keys(ROTEIROS)[semanaCorrida(hoje) % 6];
/** Onde a pessoa trava vem primeiro; sem foco, o jogo dela; sem jogo, um caminho pronto. */
const roteiroDaVez = (estado, hoje) => focoDaSemana(estado, hoje)?.roteiro ?? meuDaVez(estado, hoje) ?? roteiroPronto(estado, hoje);
/** Divide as séries: primeiro o caminho do foco (ou um pronto), depois o jogo da pessoa. Com número ímpar, sobra para o primeiro. */
function dividirShadow(p, estado, hoje) {
  const dela = meuDaVez(estado, hoje);
  if (!dela) return [p];
  const metade = Math.floor(p.s / 2);
  return [{ ...p, s: p.s - metade, roteiro: roteiroPronto(estado, hoje) }, { ...p, s: metade, roteiro: dela }];
}

export function jogoDe(id) {
  if (JOGOS[id]) return { id, ...JOGOS[id] };
  const texto = ESTUDOS.flatMap((e) => e.secoes.filter((s) => s.t.startsWith('Jogo')).map((s) => [e, s.p])).find(([, p]) => p.startsWith(id));
  if (!texto) return null;
  const [, nome, resto] = texto[1].match(/^JOG-\d\d · ([^.]+)\. (.*)$/);
  return { id, nome, seg: Number(resto.match(/Rodadas de (\d)/)?.[1] ?? 2) * 60, texto: resto.replace(/ Rodadas? de \d minutos\..*$/, ''), estudo: texto[0].id };
}

export function jogosDoDia(estado, hoje) {
  const foco = focoDaSemana(estado, hoje);
  const daFaixa = estado.faixa === 'branca' ? ['JOG-01', 'JOG-04', 'JOG-09', 'JOG-02', 'JOG-06', 'JOG-07', 'JOG-08', 'JOG-10'] : ['JOG-11', 'JOG-12', 'JOG-13', 'JOG-14', 'JOG-15', 'JOG-16'];
  const semana = Math.floor(emDias(hoje) / 7);
  const giro = daFaixa.map((_, i) => daFaixa[(semana + i) % daFaixa.length]);
  return [...new Set([foco?.jogo, ...giro].filter(Boolean))].slice(0, 3).map(jogoDe);
}

const passoDoJogo = (j) => ({ n: j.nome, jogo: j.id, seg: j.seg, s: 6, desc: 30, d: 'Troquem de papel a cada 3 rodadas.' });

const etapaServe = (qual, e, tem) => !ETAPA_USA[qual][e] || tem.includes(ETAPA_USA[qual][e]);
/** A próxima etapa possível com o que se tem, para cima (1) ou para baixo (-1); null se não houver. */
export function etapaVizinha(qual, etapa, sentido, tem) {
  for (let e = etapa + sentido; e >= 0 && e < ETAPAS[qual].length; e += sentido) if (etapaServe(qual, e, tem)) return e;
  return null;
}
/** O que muda num exercício quando a etapa muda. O alvo vem da etapa: as faixas gerais do livro (6 a 10) não alcançam a meta de subir (3 de 15). */
export function daEtapa(p, etapa, tem = ITENS) {
  let e = etapa;
  while (e > 0 && !etapaServe(p.et, e, tem)) e--;
  const [etapaTexto, meta] = ETAPAS[p.et][e].split('|');
  return { etapa: e, etapaTexto, limitada: e !== etapa, ...(p.reps ? { reps: meta.replace(/^3 de /, 'até ') } : {}) };
}
/** Equipamento que vale nesta data: o marcado para o dia ou, sem ele, o de costume. */
export const itensDoDia = (estado, hoje) => (estado.hojeTem?.data === hoje ? estado.hojeTem.itens : estado.tem);
const daPraFazer = (p, tem) => (p.usa ?? []).every((u) => tem.includes(u));

const REPS_SEG = 35; // estimativa de uma série contada em repetições ou sinais, só para o "cerca de N minutos"
const minutosDe = (passos) => Math.max(5, Math.round(expandir(passos).reduce((t, f) => t + (f.seg ?? REPS_SEG), 0) / 300) * 5);

const COM_REVISAO = ['shadow', 'potencia'];
export function montarSessao(id, estado, hoje) {
  const base = SESSOES[id]; const tem = itensDoDia(estado, hoje);
  const { volume } = semanaDoBloco(estado, hoje);
  const maximo = SERIES[base.tipo]?.[volume - 1];
  const roteiro = roteiroDaVez(estado, hoje);
  const adaptada = base.passos.some((p) => !daPraFazer(p, tem));
  const escolhidos = base.passos.flatMap((p) => (daPraFazer(p, tem) ? [p] : p.troca ? [p.troca] : [])).flatMap((p) => (p.modo === 'roteiro' && (id === 'shadow' || (id === 'potencia' && focoDaSemana(estado, hoje)?.roteiro)) ? dividirShadow(p, estado, hoje) : [p]));
  const fecho = escolhidos.at(-1)?.modo === 'resp' ? [] : fechoDe(id, parseInt(base.min, 10));
  const rever = COM_REVISAO.includes(id) ? paraRever(estado, hoje) : null;
  let shadow = 0;
  const passos = [...escolhidos, ...(id === 'jogos' ? jogosDoDia(estado, hoje).map(passoDoJogo) : []), ...(rever ? [passoDeRever(rever)] : []), ...fecho].map((p) => ({
    ...p, ...(maximo && p.s > 1 && p.modo !== 'roteiro' ? { s: base.tipo === 'potencia' ? Math.min(maximo, p.s) : maximo } : {}),
    ...(p.modo === 'roteiro' ? { ...doRoteiro(p.roteiro ?? roteiro), restricao: p.livre ? -1 : shadow++ } : {}),
    ...(p.et ? daEtapa(p, estado.etapas[p.et], tem) : {}),
  }));
  return { id, ...base, passos, adaptada, semPuxar: passos.some((p) => p.puxar), ...(adaptada && base.subAdaptada ? { sub: base.subAdaptada, min: `Cerca de ${minutosDe(passos)}` } : {}) };
}

/** Passos → fases em fila: {tipo:'trabalho'|'descanso', passo, serie, series, seg?}. Sem descanso depois da última. */
export function expandir(passos) {
  const fases = [];
  passos.forEach((passo, i) => {
    const series = passo.s ?? 1;
    for (let serie = 1; serie <= series; serie++) {
      fases.push({ tipo: 'trabalho', passo, indice: i, serie, series, seg: passo.seg ?? null });
      const ultimaSerie = serie === series;
      if (passo.desc && !(ultimaSerie && passos[i + 1]?.fecho) && (!ultimaSerie || series > 1 || passo.descFim)) fases.push({ tipo: 'descanso', passo, indice: i, serie, series, seg: passo.desc });
    }
  });
  while (fases.at(-1)?.tipo === 'descanso') fases.pop();
  return fases;
}
export const restricaoDe = (fase) => (fase.passo.modo === 'roteiro' && fase.passo.restricao >= 0 ? RESTRICOES[(fase.serie - 1) % 3] : null);

/* busca: sem acento, por nome, nome em inglês ou código */
const simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const INDICE = FICHAS.map((f) => [f, simples(`${f.id} ${f.nome} ${f.ingles}`), simples(f.nome)]);
export function buscar(texto) {
  const q = simples(texto).trim().split(/\s+/).filter(Boolean);
  if (!q.length) return [];
  return INDICE.filter(([, t]) => q.every((p) => t.includes(p))).sort((a, b) => b[2].startsWith(q[0]) - a[2].startsWith(q[0])).map(([f]) => f).slice(0, 40);
}

/* textos: por dentro, as técnicas se citam por código; para quem lê, aparece sempre o nome */
const CODIGO = /\b([A-Z]{2,3}-\d{2})\b/;
function alvoDe(id) {
  const ficha = fichaDe.get(id.replace('DEF-', 'FIN-'));
  if (ficha) return { rota: `#/f/${ficha.id}`, nome: id.startsWith('DEF-') ? `Defesa de ${minuscula(ficha.nome)}` : ficha.nome };
  if (estudoDe.has(id)) return { rota: `#/c/${id}`, nome: estudoDe.get(id).nome };
  const jogo = jogoDe(id);
  return jogo ? { rota: `#/j/${id}`, nome: `Jogo “${jogo.nome}”` } : null;
}
const minuscula = (t) => (/^[A-ZÀ-Ý][a-zà-ÿ-]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
/** Texto → pedaços: 'texto' ou {id, rota, nome, rotulo}. "triângulo (FIN-05)" vira rótulo 'ver'; código solto vira o nome. */
export function pedacos(texto) {
  const partes = texto.split(CODIGO); const saida = [];
  for (let i = 0; i < partes.length; i++) {
    const alvo = i % 2 ? alvoDe(partes[i]) : null;
    if (!alvo) { if (partes[i]) saida.push(partes[i]); continue; }
    const antes = partes[i - 1]; const sozinho = /[^\s·.] \($/.test(antes) && partes[i + 1].startsWith(')');
    if (!sozinho) { // "Jogo (nome do jogo)": o nome já vai aparecer
      const [tudo, repete] = partes[i + 1].match(/^ \(([^)]*)\)/) ?? [];
      if (repete && simples(alvo.nome).includes(simples(repete))) partes[i + 1] = partes[i + 1].slice(tudo.length);
    }
    const meio = i > 1 && !antes ? false : /[^\s.:·“(→] *$/.test(antes) || /[a-zà-ÿ,] \($/.test(antes);
    saida.push({ id: partes[i], ...alvo, rotulo: sozinho ? 'ver' : meio ? minuscula(alvo.nome) : alvo.nome });
  }
  return saida;
}
/** O mesmo texto sem ligações, para a tela do treino, de onde não se sai. */
export const semCodigos = (texto) => pedacos(texto).map((p) => (typeof p === 'string' ? p : p.rotulo === 'ver' ? '\u0000' : p.rotulo)).join('').replace(/ \(\u0000\)/g, '');

/* como fazer: explicação própria do exercício ou, sem ela, a ficha da técnica */
const daFicha = (f) => {
  const s = (r) => f.secoes.find((x) => r.test(x.t)); const erro = s(/^Erros/)?.i?.[0]; const seg = s(/^Segurança/);
  return { para: semCodigos(s(/^Objetivo/)?.p || f.resumo), passos: s(/^Passo/).i.map(semCodigos), cuidado: semCodigos(seg?.p || seg?.i?.join(' ') || erro || ''), ficha: f };
};
export function comoFazer(nome, f) {
  if (EXPLICACOES[nome]) return EXPLICACOES[nome];
  return fichaDe.has(f) ? daFicha(fichaDe.get(f)) : null;
}
/** Nó do caminho: "Triângulo (FIN-05)" → {nome, como}. */
export function noDe(texto) {
  const f = texto.match(CODIGO)?.[1]; const nome = texto.replace(/ \([A-Z]{2,3}-\d\d\)/, '');
  return { nome, como: comoFazer(nome, f) };
}
