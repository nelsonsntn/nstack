// CONTRATO DO MÓDULO: ponto de entrada do app do celular; roteia telas (início, gravação, parear). Não exporta nada.
// - rota() -> Promise<void> : abre a tela do endereço (#/...)
// - recuperarInterrompidas() -> Promise<void> : fecha gravações cortadas no meio
// Dito e Feito no celular: grava e marca; o computador transcreve, resume e faz a ata.
import { h, trocar, relogio, dataCurta, avisar, NOME_TIPO } from './util.js';
import { listarGravacoes, lerGravacao, guardarGravacao, audioDe, apagarGravacao } from './banco.js';
import { montarPacote, nomeDoArquivo } from './pacote.js';
import { lerPonte, esquecerPonte, pareamentoDoEndereco, testarComputador, mandarPeloWifi, mandarComoArquivo } from './envio.js';
import { telaNova, telaGravando, emCurso } from './gravar.js';

const main = document.querySelector('main');
let pedidoInstalar = null;
let testarAoAbrir = false; // logo depois de ler o QR code

function selo(g) {
  if (g.estado === 'enviada') return h('span', { class: 'selo ok' }, 'no computador');
  if (g.arquivo_em) return h('span', { class: 'selo' }, 'arquivo criado');
  return h('span', { class: 'selo pendente' }, 'só no celular');
}

async function telaInicio() {
  const ponte = lerPonte();
  const lista = await listarGravacoes();
  let usado = '';
  try { const e = await navigator.storage.estimate(); usado = `${Math.round((e.usage || 0) / 1e6)} MB usados no celular`; } catch { /* sem estimativa */ }
  trocar(main,
    h('h1', {}, 'Dito e Feito'),
    h('p', { class: 'sub' }, 'O celular grava e marca. O computador transcreve, resume e faz a ata.'),
    h('div', { class: 'portas' },
      h('a', { class: 'porta gravar', href: '#/nova/reuniao' }, h('strong', {}, 'Gravar uma reunião'), h('span', {}, 'Com pauta, marcas e notas.')),
      h('a', { class: 'porta sozinho', href: '#/nova/sozinho' }, h('strong', {}, 'Pensar em voz alta'), h('span', {}, 'Só você: ideias, tarefas, lembretes.'))),
    h('h2', {}, 'No celular'),
    lista.length
      ? h('ul', { class: 'lista' }, lista.map((g) => h('li', {}, h('a', { href: `#/g/${g.id}` },
        h('span', { class: 'titulo' }, g.titulo || NOME_TIPO[g.tipo]),
        h('span', { class: 'detalhe' }, `${dataCurta(g.data)} · ${relogio(g.segundos)} · ${g.marcas.length} marca${g.marcas.length === 1 ? '' : 's'}`),
        selo(g)))))
      : h('p', { class: 'nota' }, 'Nenhuma gravação ainda.'),
    h('div', { class: 'rodape' },
      h('a', { href: '#/parear' }, ponte ? `Computador pareado (${ponte.endereco.split(':')[0]})` : 'Parear com o computador'),
      usado ? h('span', { class: 'nota' }, usado) : null,
      pedidoInstalar ? h('button', { class: 'discreto', onclick: async () => { pedidoInstalar.prompt(); pedidoInstalar = null; } }, 'Instalar o app') : null));
}

async function telaGravacao(id) {
  const g = await lerGravacao(id);
  if (!g) { trocar(main, h('a', { class: 'voltar', href: '#/' }, '← Início'), h('p', { class: 'alerta' }, 'Esta gravação não existe mais.')); return; }
  const ponte = lerPonte();
  const situacao = h('p', { class: 'nota', 'aria-live': 'polite' });
  const tocador = h('div');

  async function pacote() {
    situacao.textContent = 'Preparando o pacote…';
    return montarPacote(g, await audioDe(g));
  }
  async function peloWifi(e) {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const p = await pacote();
      situacao.textContent = `Mandando ${(p.size / 1e6).toFixed(1)} MB pelo Wi-Fi…`;
      await mandarPeloWifi(p);
      await guardarGravacao({ ...g, estado: 'enviada', enviada_em: new Date().toISOString() });
      avisar('Chegou no computador. Ele já começou a transcrever.');
      telaGravacao(id);
    } catch (erro) { situacao.textContent = ''; avisar(erro.message, 'erro'); b.disabled = false; }
  }
  async function comoArquivo(e) {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const como = await mandarComoArquivo(await pacote(), nomeDoArquivo(g));
      situacao.textContent = como === 'baixado' ? 'O arquivo .dito foi para a pasta Downloads. No computador, arraste em "Inserir o áudio".'
        : como === 'compartilhado' ? 'Arquivo compartilhado. No computador, arraste o .dito em "Inserir o áudio".' : '';
      if (como !== 'cancelado') await guardarGravacao({ ...g, arquivo_em: new Date().toISOString() });
    } catch (erro) { situacao.textContent = ''; avisar(erro.message, 'erro'); }
    b.disabled = false;
  }
  async function ouvir() {
    const url = URL.createObjectURL(await audioDe(g));
    trocar(tocador, h('audio', { controls: true, src: url, preload: 'metadata' }));
  }
  async function apagar() {
    const aviso = g.estado === 'enviada' ? 'Apagar do celular? No computador ela continua.' : 'Esta gravação ainda não foi para o computador. Apagar mesmo assim? Não tem volta.';
    if (!confirm(aviso)) return;
    await apagarGravacao(g.id);
    location.hash = '#/';
  }

  trocar(main,
    h('a', { class: 'voltar', href: '#/' }, '← Início'),
    h('h1', {}, g.titulo || NOME_TIPO[g.tipo]),
    h('p', { class: 'sub' }, `${NOME_TIPO[g.tipo]} · ${dataCurta(g.data)} ${g.inicio} · ${relogio(g.segundos)} · ${g.marcas.length} marcas`),
    g.interrompida ? h('p', { class: 'alerta' }, 'A gravação foi interrompida (o app fechou no meio). O que foi gravado até ali está guardado.') : null,
    selo(g),
    h('section', { class: 'folha' },
      h('h2', {}, 'Mandar para o computador'),
      ponte ? h('button', { class: 'primario grande', onclick: peloWifi }, 'Mandar pelo Wi-Fi')
        : h('p', { class: 'nota' }, 'Para mandar pelo Wi-Fi, ', h('a', { href: '#/parear' }, 'pareie com o computador'), '.'),
      h('button', { class: 'grande', onclick: comoArquivo }, 'Mandar como arquivo'),
      situacao),
    h('div', { class: 'acoes' }, h('button', { class: 'discreto', onclick: ouvir }, 'Ouvir'), h('button', { class: 'discreto perigo', onclick: apagar }, 'Apagar do celular')),
    tocador);
}

function telaParear() {
  const ponte = lerPonte();
  const agora = testarAoAbrir;
  testarAoAbrir = false;
  const situacao = h('p', { 'aria-live': 'polite' });
  const testar = h('button', { class: 'primario', onclick: async () => {
    testar.disabled = true;
    situacao.textContent = 'Procurando o computador…';
    try { await testarComputador(); situacao.textContent = 'O computador respondeu. Pode mandar pelo Wi-Fi.'; }
    catch (e) { situacao.textContent = e.message; }
    testar.disabled = false;
  } }, 'Testar a ligação');
  trocar(main,
    h('a', { class: 'voltar', href: '#/' }, '← Início'),
    h('h1', {}, 'Parear com o computador'),
    h('section', { class: 'folha' },
      ponte ? [h('p', {}, `Pareado com o computador ${ponte.endereco.split(':')[0]}.`), h('div', { class: 'acoes' }, testar,
        h('button', { class: 'discreto', onclick: () => { if (confirm('Esquecer este computador?')) { esquecerPonte(); telaParear(); } } }, 'Esquecer')), situacao]
        : h('p', {}, 'Ainda não há computador pareado.'),
      h('h2', {}, 'Como parear'),
      h('ol', { class: 'dicas' },
        h('li', {}, 'No computador, abra o Dito e Feito e vá em Ajustes → Celular.'),
        h('li', {}, 'Ligue "Receber do celular pelo Wi-Fi". Aparece um QR code.'),
        h('li', {}, 'Aponte a câmera deste celular para o QR code e abra o endereço.')),
      h('p', { class: 'nota' }, 'Os dois precisam estar na mesma rede Wi-Fi. Na primeira vez, o celular pode perguntar se o app pode procurar aparelhos na rede local: responda que sim. '
        + 'Sem Wi-Fi, use "Mandar como arquivo" e leve o .dito como quiser.')));
  if (agora && ponte) testar.click();
}

/** Gravação que estava em curso quando o app fechou: fica guardada como pronta, marcada como interrompida. */
async function recuperarInterrompidas() {
  for (const g of await listarGravacoes()) {
    if (!['gravando', 'pausada'].includes(g.estado) || (emCurso.g && emCurso.g.id === g.id)) continue;
    const fim = g.segundos;
    const marcas = [...g.marcas, ...(g.abertos.fora ? [{ tipo: 'fora_fim', em: fim, nota: '' }] : []),
      ...(g.abertos.ata ? [{ tipo: 'ata_anterior_fim', em: fim, nota: '' }] : [])];
    await guardarGravacao({ ...g, marcas, abertos: {}, estado: 'pronta', interrompida: true });
  }
}

async function rota() {
  if (pareamentoDoEndereco()) {
    avisar('Celular pareado com o computador.');
    testarAoAbrir = true;
    location.hash = '#/parear';
    return;
  }
  const r = location.hash.replace(/^#/, '') || '/';
  if (emCurso.g && !r.startsWith('/gravando/')) { location.hash = `#/gravando/${emCurso.g.id}`; return; }
  try {
    if (r === '/nova/reuniao') return telaNova(main, false);
    if (r === '/nova/sozinho') return telaNova(main, true);
    if (r.startsWith('/gravando/')) return telaGravando(main);
    if (r.startsWith('/g/')) return await telaGravacao(decodeURIComponent(r.slice(3)));
    if (r === '/parear') return telaParear();
    return await telaInicio();
  } catch (e) { trocar(main, h('p', { class: 'alerta erro' }, e.message)); }
  finally { window.scrollTo(0, 0); }
}

window.addEventListener('hashchange', rota);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; if (!location.hash || location.hash === '#/') rota(); });
window.addEventListener('beforeunload', (e) => { if (emCurso.g) { e.preventDefault(); e.returnValue = ''; } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
recuperarInterrompidas().finally(rota);
