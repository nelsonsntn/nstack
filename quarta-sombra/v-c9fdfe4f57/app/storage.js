// CONTRATO DO MÓDULO: persistência em localStorage (tolera armazenamento indisponível ou cheio)
// - loadBest(store?) -> number : recorde salvo, ou 0 se ausente/inválido/indisponível
// - saveBest(score, store?) -> number : grava só se score > recorde; devolve o recorde vigente
// - loadFlag(name, fallback, store?) -> boolean ; saveFlag(name, value, store?) : preferência da tela (chave jogo4d.<name>)
//     store = objeto com getItem/setItem (padrão: window.localStorage); injetável para testes
//     as chaves mantêm o prefixo antigo `jogo4d.` de propósito: trocar perderia o recorde do jogador

const PREFIX = 'jogo4d.';
const KEY = `${PREFIX}best`;

const defaultStore = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // acesso bloqueado (modo privado/política): jogo segue sem persistir
  }
};

function write(store, key, value) {
  try {
    store?.setItem(key, value);
  } catch {
    // armazenamento cheio: o valor vale até fechar a página
  }
}

export function loadBest(store = defaultStore()) {
  if (!store) return 0;
  const n = Number(store.getItem(KEY));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function saveBest(score, store = defaultStore()) {
  const best = loadBest(store);
  if (score <= best) return best;
  write(store, KEY, String(score));
  return score;
}

export function loadFlag(name, fallback, store = defaultStore()) {
  const v = store?.getItem(PREFIX + name);
  return v === '1' ? true : v === '0' ? false : fallback;
}

export const saveFlag = (name, value, store = defaultStore()) => write(store, PREFIX + name, value ? '1' : '0');
