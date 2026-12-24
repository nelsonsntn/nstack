// CONTRATO DO MÓDULO: telas de começar e de gravar (marcas, nota, pauta, pausar, terminar).
// - telaNova(main, sozinho) -> void : formulário para começar
// - telaGravando(main) -> void : tela da gravação em curso
// - emCurso : {g, gravador} estado da gravação atual
// Começar (reunião ou "pensar em voz alta") e a tela da gravação: marcas, nota, pauta, pausar e terminar.
import { h, trocar, relogio, hojeIso, horaAgora, avisar, vibrar, NOME_TIPO } from './util.js';
import { criarGravador, tipoSuportado } from './gravador.js';
import { guardarGravacao, guardarPedaco, pedirGuardaDuravel } from './banco.js';

const CONSENTIMENTO = 'Antes de começar: esta reunião vai ser gravada para ajudar a fazer a ata. O áudio fica no celular e no computador '
  + 'de quem faz a ata, e pode ser apagado depois que a ata estiver pronta. Se alguém preferir que algum trecho não conste, '
  + 'é só dizer: marcamos como fora da ata.';
const MARCAS_REUNIAO = [['decisao', 'Decisão'], ['tarefa', 'Tarefa'], ['duvida', 'Dúvida'], ['importante', 'Importante']];
const MARCAS_SOZINHO = [['ideia', 'Ideia'], ['tarefa', 'Tarefa'], ['duvida', 'Dúvida'], ['importante', 'Importante']];
const NOME_MARCA = { decisao: 'Decisão', tarefa: 'Tarefa', duvida: 'Dúvida', importante: 'Importante', ideia: 'Ideia', nota: 'Nota',
  fora_inicio: 'Começou: fora da ata', fora_fim: 'Voltou à ata', ata_anterior_inicio: 'Começou: leitura da ata anterior',
  ata_anterior_fim: 'Terminou a leitura' };

/** A gravação em curso (só uma por vez). O app.js consulta para não sair da tela no meio. */
export const emCurso = { g: null, gravador: null };

const linhas = (texto) => texto.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 200);
const campo = (rotulo, controle, dica) => h('label', { class: 'campo' }, h('span', {}, rotulo), controle, dica ? h('small', {}, dica) : null);

export function telaNova(main, sozinho) {
  const tipo = h('select', {}, ['livre', 'professores', 'conselho', 'pais'].map((t) => h('option', { value: t }, NOME_TIPO[t])));
  const titulo = h('input', { type: 'text', maxlength: 120, placeholder: sozinho ? 'Se ficar vazio, o computador sugere um' : 'Ex.: Reunião de AC de Ciências' });
  const participantes = h('textarea', { rows: 3, placeholder: 'Um nome por linha (opcional)' });
  const pauta = h('textarea', { rows: 3, placeholder: 'Um item por linha (opcional)' });
  const leu = h('input', { type: 'checkbox' });
  const botao = h('button', { class: 'primario grande', onclick: () => comecar() }, 'Começar a gravar');

  async function comecar() {
    if (!sozinho && !titulo.value.trim()) { avisar('Dê um título à reunião.', 'erro'); titulo.focus(); return; }
    botao.disabled = true;
    const g = {
      id: `g${Date.now().toString(36)}`, tipo: sozinho ? 'pensamento' : tipo.value, titulo: titulo.value.trim(),
      data: hojeIso(), inicio: horaAgora(), participantes: sozinho ? [] : linhas(participantes.value),
      pauta: sozinho ? [] : linhas(pauta.value).map((item) => ({ item, comecou_em: null })), item_atual: -1,
      consentimento_lido: sozinho ? false : leu.checked, marcas: [], abertos: {}, estado: 'gravando', segundos: 0,
      pedacos: 0, mime: tipoSuportado(), criada: new Date().toISOString(),
    };
    try {
      await pedirGuardaDuravel();
      await guardarGravacao(g);
      await iniciar(g); // liga o microfone antes de trocar de tela
      location.hash = `#/gravando/${g.id}`;
    } catch (e) { avisar(e.message, 'erro'); botao.disabled = false; }
  }

  trocar(main,
    h('a', { class: 'voltar', href: '#/' }, '← Início'),
    h('h1', {}, sozinho ? 'Pensar em voz alta' : 'Gravar uma reunião'),
    sozinho
      ? h('section', { class: 'folha' }, campo('Sobre o quê? (opcional)', titulo),
        h('ul', { class: 'dicas' }, h('li', {}, 'Para uma tarefa, diga o que e quando: "preciso ligar para a escola amanhã às 15h".'),
          h('li', {}, 'Os botões Ideia e Tarefa marcam o minuto, para achar depois.')))
      : h('section', { class: 'folha' }, campo('Tipo', tipo), campo('Título', titulo), campo('Participantes', participantes),
        campo('Pauta', pauta, 'Durante a gravação, um toque em "Próximo item" marca onde cada item começou.'),
        h('div', { class: 'consentimento' }, h('strong', {}, 'Para ler em voz alta'), h('p', {}, CONSENTIMENTO),
          h('label', { class: 'marcar' }, leu, 'Li o aviso para todos'))),
    h('div', { class: 'acoes' }, botao),
    h('p', { class: 'nota' }, 'A tela fica acesa enquanto grava. Deixe o celular perto de quem fala, de tela para cima.'));
  return null;
}

/** Começa o gravador para a gravação g (já guardada). */
async function iniciar(g) {
  const gravador = criarGravador({
    aoPedaco: async (n, blob) => {
      await guardarPedaco(g.id, n, blob);
      g.pedacos = Math.max(g.pedacos, n + 1);
      g.segundos = gravador.segundos();
      await guardarGravacao(g);
    },
    aoNivel: (nivel) => { const b = document.querySelector('.nivel i'); if (b) b.style.width = `${Math.round(nivel * 100)}%`; },
    aoErro: (msg) => { avisar(msg, 'erro'); if (gravador.estado() === 'recording') { gravador.pausar(); g.estado = 'pausada'; guardarGravacao(g); desenhar(); } },
  });
  emCurso.g = g;
  emCurso.gravador = gravador;
  try {
    await gravador.comecar();
    g.mime = gravador.mime;
    await guardarGravacao(g);
  } catch (e) {
    emCurso.g = null; emCurso.gravador = null;
    g.estado = 'pronta';
    await guardarGravacao(g);
    throw e;
  }
  desenhar();
}

let desenhar = () => {};

export function telaGravando(main) {
  const { g, gravador } = emCurso;
  if (!g) { location.hash = '#/'; return null; }
  const sozinho = g.tipo === 'pensamento';
  const tempo = h('div', { class: 'tempo', 'aria-live': 'off' }, relogio(gravador.segundos()));
  const estadoEl = h('div', { class: 'estado-gravacao' });
  const ultimas = h('ul', { class: 'ultimas', 'aria-live': 'polite' });
  const nota = h('input', { type: 'text', maxlength: 1000, placeholder: 'Escrever uma nota…', enterkeyhint: 'done',
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); anotar(); } } });
  const pautaEl = h('div', { class: 'pauta-atual' });
  const pausar = h('button', { class: 'grande', onclick: () => alternarPausa() });
  const terminar = h('button', { class: 'perigo grande', onclick: () => fechar() }, sozinho ? 'Terminar' : 'Terminar a reunião');

  async function marcar(tipo, texto = '') {
    if (gravador.estado() === 'inactive') return;
    g.marcas = [...g.marcas, { tipo, em: Math.round(gravador.segundos() * 10) / 10, nota: texto }];
    vibrar();
    await guardarGravacao(g);
    desenhar();
  }
  async function alternar(chave, inicio, fim) {
    g.abertos = { ...g.abertos, [chave]: !g.abertos[chave] };
    await marcar(g.abertos[chave] ? inicio : fim);
  }
  async function anotar() {
    const t = nota.value.trim();
    if (!t) return;
    nota.value = '';
    await marcar('nota', t);
  }
  async function desfazer() {
    const i = g.marcas.map((m) => m.tipo).findLastIndex((t) => !/_(inicio|fim)$/.test(t));
    if (i < 0) return;
    g.marcas = g.marcas.filter((_, j) => j !== i);
    await guardarGravacao(g);
    desenhar();
  }
  async function proximoItem() {
    const alvo = g.item_atual + 1;
    if (alvo >= g.pauta.length) return;
    g.item_atual = alvo;
    g.pauta = g.pauta.map((p, i) => (i === alvo && p.comecou_em === null ? { ...p, comecou_em: Math.round(gravador.segundos() * 10) / 10 } : p));
    await guardarGravacao(g);
    desenhar();
  }
  async function alternarPausa() {
    if (gravador.estado() === 'recording') { gravador.pausar(); g.estado = 'pausada'; } else { gravador.continuar(); g.estado = 'gravando'; }
    g.segundos = gravador.segundos();
    await guardarGravacao(g);
    desenhar();
  }
  async function fechar() {
    if (!confirm(sozinho ? 'Terminar a gravação?' : 'Terminar a reunião? A gravação para aqui.')) return;
    terminar.disabled = true;
    const fim = Math.round(gravador.segundos() * 10) / 10;
    // o que ficou aberto (fora da ata, leitura) fecha no fim
    if (g.abertos.fora) g.marcas = [...g.marcas, { tipo: 'fora_fim', em: fim, nota: '' }];
    if (g.abertos.ata) g.marcas = [...g.marcas, { tipo: 'ata_anterior_fim', em: fim, nota: '' }];
    g.abertos = {};
    await gravador.terminar();
    g.segundos = gravador.segundos();
    g.estado = 'pronta';
    await guardarGravacao(g);
    emCurso.g = null; emCurso.gravador = null;
    location.hash = `#/g/${g.id}`;
  }

  const marcas = (sozinho ? MARCAS_SOZINHO : MARCAS_REUNIAO).map(([tipo, rotulo]) =>
    h('button', { class: `marca ${tipo}`, onclick: () => marcar(tipo) }, rotulo));
  const fora = h('button', { class: 'marca fora alternar', onclick: () => alternar('fora', 'fora_inicio', 'fora_fim') });
  const ata = sozinho ? null : h('button', { class: 'marca leitura alternar', onclick: () => alternar('ata', 'ata_anterior_inicio', 'ata_anterior_fim') });

  desenhar = () => {
    const gravando = gravador.estado() === 'recording';
    estadoEl.className = `estado-gravacao ${gravando ? 'ao-vivo' : ''}`;
    estadoEl.textContent = gravando ? 'Gravando' : 'Pausado';
    pausar.textContent = gravando ? 'Pausar' : 'Continuar';
    fora.textContent = g.abertos.fora ? (sozinho ? 'Voltar a anotar' : 'Voltar à ata') : (sozinho ? 'Não anotar' : 'Fora da ata');
    fora.setAttribute('aria-pressed', String(Boolean(g.abertos.fora)));
    if (ata) { ata.textContent = g.abertos.ata ? 'Terminou a leitura' : 'Lendo a ata anterior'; ata.setAttribute('aria-pressed', String(Boolean(g.abertos.ata))); }
    trocar(ultimas, g.marcas.slice(-3).reverse().map((m) => h('li', {}, h('span', { class: 'quando' }, relogio(m.em)),
      ` ${NOME_MARCA[m.tipo] || m.tipo}${m.nota ? `: ${m.nota}` : ''}`)));
    trocar(pautaEl, g.pauta.length ? [
      h('div', { class: 'nota' }, g.item_atual < 0 ? 'Pauta: ainda não começou' : `Item ${g.item_atual + 1} de ${g.pauta.length}`),
      h('strong', {}, g.item_atual < 0 ? g.pauta[0].item : g.pauta[g.item_atual].item),
      h('button', { class: 'discreto', disabled: g.item_atual >= g.pauta.length - 1, onclick: () => proximoItem() },
        g.item_atual < 0 ? 'Começar a pauta' : 'Próximo item →'),
    ] : []);
  };

  trocar(main,
    h('div', { class: 'gravando' },
      h('div', { class: 'topo-gravacao' }, estadoEl, h('div', { class: 'titulo-gravacao' }, g.titulo || NOME_TIPO[g.tipo])),
      tempo, h('div', { class: 'nivel', 'aria-hidden': 'true' }, h('i')),
      pautaEl,
      h('div', { class: 'marcas' }, marcas, fora, ata),
      h('div', { class: 'nota-rapida' }, nota, h('button', { onclick: () => anotar() }, 'Anotar')),
      ultimas,
      h('button', { class: 'discreto pequeno', onclick: () => desfazer() }, 'Desfazer a última marca'),
      h('div', { class: 'acoes fim' }, pausar, terminar)));
  desenhar();
  const relogioVivo = setInterval(() => {
    if (!document.body.contains(tempo)) { clearInterval(relogioVivo); return; }
    tempo.textContent = relogio(gravador.segundos());
  }, 500);
  return null;
}
