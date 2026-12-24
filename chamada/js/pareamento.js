// CONTRATO DO MÓDULO: ler o pareamento do computador a partir do texto do QR code ou do endereço (módulo ES, puro).
// - extrairPareamento(texto) -> {endereco, chave}|null : aceita o link inteiro (http://IP:8800/app/#parear=IP:8800/CHAVE ou o do
//     app publicado) ou só "#parear=IP:8800/CHAVE"; devolve null para qualquer outra coisa (nunca lança)
// - ENDERECO, CHAVE : as formas aceitas (IPv4:porta; 20 a 64 letras, números, _ e -)
// Só o texto depois de "#parear=" conta: um QR de outro lugar (site, Wi-Fi…) não pareia nada.
export const ENDERECO = /^(\d{1,3}(\.\d{1,3}){3}):(\d{2,5})$/;
export const CHAVE = /^[\w-]{20,64}$/;

export function extrairPareamento(texto) {
  const m = /#parear=([\d.]+:\d+)\/([\w-]+)\s*$/.exec(String(texto || '').trim());
  if (!m || !ENDERECO.test(m[1]) || !CHAVE.test(m[2])) return null;
  const [ip, porta] = m[1].split(':');
  if (ip.split('.').some((n) => Number(n) > 255) || Number(porta) > 65535) return null;
  return { endereco: m[1], chave: m[2] };
}
