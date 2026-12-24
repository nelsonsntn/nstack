// CONTRATO DO MÓDULO: o que o celular guarda (localStorage) e o pareamento com o computador (módulo ES).
// - lerTurmas() -> {ano, turmas, baixadoEm}|null ; gravarTurmas(dados)
// - lerChamadas() -> chamada[] ; gravarChamadas(lista)
// - lerPonte() -> {endereco, chave}|null ; esquecerPonte() ; pareamentoDoEndereco() -> boolean ; parearComTexto(texto) -> boolean
//     pareamento: "#parear=192.168.0.7:8800/chave" (o QR do computador) é guardado e some da barra de endereço;
//     parearComTexto guarda o pareamento lido pela câmera (o texto do QR); a leitura do texto é de pareamento.js
// - lerEnvio() -> {em, resumo}|null ; gravarEnvio(resumo) : o último envio bem-sucedido
// Tudo fica só neste aparelho. As chamadas ficam guardadas até o professor apagá-las.
import { extrairPareamento, ENDERECO, CHAVE } from './pareamento.js';

const CHAVES = { turmas: 'chamada-turmas', chamadas: 'chamada-chamadas', ponte: 'chamada-ponte', envio: 'chamada-envio' };

const ler = (nome, padrao) => {
  try { const v = JSON.parse(localStorage.getItem(CHAVES[nome]) || 'null'); return v === null ? padrao : v; } catch { return padrao; }
};
const gravar = (nome, valor) => localStorage.setItem(CHAVES[nome], JSON.stringify(valor));

export const lerTurmas = () => { const t = ler('turmas', null); return t && Array.isArray(t.turmas) ? t : null; };
export const gravarTurmas = (dados) => gravar('turmas', { ano: dados.ano, turmas: dados.turmas, baixadoEm: new Date().toISOString() });

export const lerChamadas = () => { const l = ler('chamadas', []); return Array.isArray(l) ? l : []; };
export const gravarChamadas = (lista) => gravar('chamadas', lista);

export function lerPonte() {
  const p = ler('ponte', null);
  return p && ENDERECO.test(p.endereco) && CHAVE.test(p.chave) ? p : null;
}
export const esquecerPonte = () => localStorage.removeItem(CHAVES.ponte);

export function parearComTexto(texto) {
  const p = extrairPareamento(texto);
  if (!p) return false;
  gravar('ponte', { ...p, desde: new Date().toISOString() });
  return true;
}

export function pareamentoDoEndereco() {
  if (!parearComTexto(location.hash)) return false;
  history.replaceState(null, '', location.pathname); // a chave não fica no histórico nem na barra de endereço
  return true;
}

export const lerEnvio = () => ler('envio', null);
export const gravarEnvio = (resumo) => gravar('envio', { em: new Date().toISOString(), resumo });
