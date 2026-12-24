// CONTRATO DO MÓDULO: armazenamento local (IndexedDB) de gravações e pedaços de áudio.
// - guardarGravacao(g) / lerGravacao(id) -> Promise : grava / lê os dados de uma gravação
// - listarGravacoes() -> Promise<g[]> : todas, mais novas primeiro
// - guardarPedaco(gravacao, n, blob) -> Promise : guarda um pedaço de áudio
// - audioDe(g) -> Promise<Blob[]> : pedaços de áudio da gravação, em ordem
// - apagarGravacao(id) -> Promise : remove gravação e pedaços
// - pedirGuardaDuravel() -> Promise<boolean> : pede armazenamento persistente
// O que fica guardado no celular (IndexedDB): as gravações e os pedaços de áudio, salvos a cada poucos segundos
// para que nada se perca se o celular desligar ou o app fechar no meio.

const NOME = 'dito-e-feito';
let conexao = null;

function abrir() {
  if (conexao) return conexao;
  conexao = new Promise((resolve, reject) => {
    const pedido = indexedDB.open(NOME, 1);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      db.createObjectStore('gravacoes', { keyPath: 'id' });
      const pedacos = db.createObjectStore('pedacos', { keyPath: ['gravacao', 'n'] });
      pedacos.createIndex('porGravacao', 'gravacao');
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(new Error('O celular não deixou guardar dados. Confira o espaço livre.'));
  });
  return conexao;
}

function pedir(loja, modo, fazer) {
  return abrir().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(loja, modo);
    let resultado;
    const r = fazer(t.objectStore(loja));
    if (r) r.onsuccess = () => { resultado = r.result; };
    t.oncomplete = () => resolve(resultado);
    t.onerror = () => reject(t.error || new Error('Falha ao guardar no celular.'));
    t.onabort = () => reject(t.error || new Error('Falha ao guardar no celular (sem espaço?).'));
  }));
}

export const guardarGravacao = (g) => pedir('gravacoes', 'readwrite', (s) => s.put(g));
export const lerGravacao = (id) => pedir('gravacoes', 'readonly', (s) => s.get(id));
export async function listarGravacoes() {
  const todas = (await pedir('gravacoes', 'readonly', (s) => s.getAll())) || [];
  return todas.sort((a, b) => b.criada.localeCompare(a.criada));
}

export const guardarPedaco = (gravacao, n, blob) => pedir('pedacos', 'readwrite', (s) => s.put({ gravacao, n, blob }));

/** O áudio inteiro de uma gravação, juntando os pedaços na ordem. */
export async function audioDe(g) {
  const faixa = IDBKeyRange.bound([g.id, 0], [g.id, Number.MAX_SAFE_INTEGER]);
  const pedacos = (await pedir('pedacos', 'readonly', (s) => s.getAll(faixa))) || [];
  return new Blob(pedacos.sort((a, b) => a.n - b.n).map((p) => p.blob), { type: g.mime });
}

export async function apagarGravacao(id) {
  await pedir('pedacos', 'readwrite', (s) => s.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])));
  await pedir('gravacoes', 'readwrite', (s) => s.delete(id));
}

/** Pede ao navegador para não apagar os dados quando faltar espaço (o Chrome costuma aceitar em app instalado). */
export async function pedirGuardaDuravel() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; }
}
