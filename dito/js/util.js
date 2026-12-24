// CONTRATO DO MÓDULO: ajudantes das telas do celular.
// - h(tag, atributos, ...filhos) -> elemento ; trocar(el, ...filhos) -> void
// - relogio(s) -> string ; hojeIso() -> "AAAA-MM-DD" ; horaAgora() -> "HH:MM" ; dataCurta(iso) -> "dd/mm/aaaa"
// - avisar(texto, tipo) -> void : aviso na tela
// - vibrar(ms) -> void : vibra se suportado
// - NOME_TIPO : nomes dos tipos de reunião
// Ajudantes das telas do celular (o mesmo jeito da página do computador).

/** h('div', {class: 'x', onclick}, filhos...) cria o elemento; value e checked vão como propriedade. */
export function h(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === null || v === undefined || v === false || k === 'value') continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'disabled' || k === 'hidden') el[k] = Boolean(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  anexar(el, filhos);
  if ('value' in (atributos || {}) && atributos.value !== undefined && atributos.value !== null) el.value = atributos.value;
  return el;
}

function anexar(el, filhos) {
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

export function trocar(el, ...filhos) {
  el.replaceChildren();
  anexar(el, filhos);
}

export function relogio(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  const dois = (n) => String(n).padStart(2, '0');
  return hh ? `${hh}:${dois(mm)}:${dois(ss)}` : `${dois(mm)}:${dois(ss)}`;
}

export const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const horaAgora = () => new Date().toTimeString().slice(0, 5);
export const dataCurta = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');

let aviso = null;
export function avisar(texto, tipo = 'ok') {
  if (!aviso) { aviso = h('div', { class: 'aviso', role: 'status', 'aria-live': 'polite' }); document.body.append(aviso); }
  aviso.className = `aviso ${tipo} visivel`;
  aviso.textContent = texto;
  clearTimeout(aviso.tempo);
  aviso.tempo = setTimeout(() => aviso.classList.remove('visivel'), tipo === 'erro' ? 7000 : 3500);
}

export function vibrar(ms = 30) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* sem vibração */ } }

export const NOME_TIPO = { livre: 'Reunião livre', professores: 'Professores / AC', conselho: 'Conselho de classe', pais: 'Pais e responsáveis',
  pensamento: 'Em voz alta' };
