// CONTRATO DO MÓDULO: envio do pacote ao computador (Wi-Fi pareado ou arquivo .dito).
// - lerPonte() -> {endereco, chave}|null : pareamento guardado
// - esquecerPonte() -> void : apaga o pareamento
// - pareamentoDoEndereco() -> {endereco, chave}|null : lê o pareamento do endereço da página (QR)
// - testarComputador() -> Promise : confere se o computador responde
// - mandarPeloWifi(pacote) -> Promise : envia o pacote pela ponte
// - mandarComoArquivo(pacote, nome) -> Promise : compartilha ou baixa o .dito
// Mandar para o computador: pelo Wi-Fi de casa (pareado pelo QR code) ou como arquivo .dito (compartilhar ou baixar).

const CHAVE_PONTE = 'dito-ponte';
const ENDERECO = /^(\d{1,3}(\.\d{1,3}){3}):(\d{2,5})$/;
const CHAVE = /^[\w-]{20,64}$/;

export function lerPonte() {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE_PONTE) || 'null');
    return p && ENDERECO.test(p.endereco) && CHAVE.test(p.chave) ? p : null;
  } catch { return null; }
}
export const esquecerPonte = () => localStorage.removeItem(CHAVE_PONTE);

/** "#parear=192.168.0.7:8793/chave" (o QR code do computador) → guarda o pareamento. Devolve true se havia um. */
export function pareamentoDoEndereco() {
  const m = /^#parear=([\d.]+:\d+)\/([\w-]+)$/.exec(location.hash);
  if (!m || !ENDERECO.test(m[1]) || !CHAVE.test(m[2])) return false;
  localStorage.setItem(CHAVE_PONTE, JSON.stringify({ endereco: m[1], chave: m[2], desde: new Date().toISOString() }));
  history.replaceState(null, '', location.pathname); // a chave não fica no histórico nem na barra de endereço
  return true;
}

/**
 * Pedido ao computador na rede de casa. O app está num endereço https e o computador em http na rede local:
 * o Chrome só deixa com a licença de "rede local" (ele pergunta uma vez). Tenta os nomes novo e antigo da opção.
 */
async function pedirAoComputador(caminho, opcoes) {
  const p = lerPonte();
  if (!p) throw new Error('Este celular ainda não foi pareado com o computador.');
  const url = `http://${p.endereco}${caminho}`;
  const base = { ...opcoes, headers: { ...(opcoes.headers || {}), 'X-Dito-Chave': p.chave }, mode: 'cors', cache: 'no-store' };
  let ultimo;
  for (const espaco of ['local', 'private', null]) {
    try {
      return await fetch(url, espaco ? { ...base, targetAddressSpace: espaco } : base);
    } catch (e) { ultimo = e; }
  }
  throw new Error('Não achei o computador pelo Wi-Fi. Confira: os dois na mesma rede, o Dito e Feito aberto no computador '
    + 'e "Receber do celular" ligado em Ajustes. Ou use "Mandar como arquivo".', { cause: ultimo });
}

async function resposta(r) {
  let corpo = null;
  try { corpo = await r.json(); } catch { /* sem corpo */ }
  if (!r.ok || !corpo || !corpo.ok) throw new Error((corpo && corpo.erro) || `O computador respondeu com erro (${r.status}).`);
  return corpo.dados;
}

export async function testarComputador() {
  return resposta(await pedirAoComputador('/celular/ola', { method: 'GET' }));
}

export async function mandarPeloWifi(pacote) {
  return resposta(await pedirAoComputador('/celular/receber', { method: 'POST', body: pacote, headers: { 'Content-Type': 'application/zip' } }));
}

/** Compartilhar (WhatsApp, Drive, e-mail...) quando o celular deixa; senão, baixar para a pasta Downloads. */
export async function mandarComoArquivo(pacote, nome) {
  const arquivo = new File([pacote], nome, { type: 'application/zip' });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return 'compartilhado';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelado';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'baixado';
}
