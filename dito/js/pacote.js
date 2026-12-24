// CONTRATO DO MÓDULO: monta o pacote .dito (zip sem compressão com celular.json e áudio).
// - montarPacote(gravacao, audio) -> Promise<Blob> : pacote pronto para enviar
// - montarZip(arquivos) -> Promise<Blob> : zip simples
// - extensaoDe(mime) -> string : extensão do áudio
// - nomeDoArquivo(g) -> string : nome do .dito
// - FORMATO : "dito-celular/1" (igual a nucleo/celular.js)
// O pacote .dito: um zip sem compressão (o áudio já vem comprimido) com celular.json e o áudio.
// O computador abre com nucleo/celular.js; os dois lados precisam combinar o FORMATO.

export const FORMATO = 'dito-celular/1';

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes, crc = 0) {
  let c = crc ^ 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** CRC de um Blob grande, aos pedaços, sem carregar tudo de uma vez. */
async function crcDoBlob(blob) {
  const PEDACO = 4 * 1024 * 1024;
  let crc = 0;
  for (let i = 0; i < blob.size; i += PEDACO) crc = crc32(new Uint8Array(await blob.slice(i, i + PEDACO).arrayBuffer()), crc);
  return crc;
}

/** @param {{nome: string, dados: Blob}[]} arquivos @returns {Promise<Blob>} */
export async function montarZip(arquivos) {
  const enc = new TextEncoder();
  const partes = [];
  const central = [];
  let offset = 0;
  for (const a of arquivos) {
    const nome = enc.encode(a.nome);
    const crc = await crcDoBlob(a.dados);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint32(14, crc, true); local.setUint32(18, a.dados.size, true); local.setUint32(22, a.dados.size, true);
    local.setUint16(26, nome.length, true);
    partes.push(local.buffer, nome, a.dados);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, a.dados.size, true); c.setUint32(24, a.dados.size, true);
    c.setUint16(28, nome.length, true); c.setUint32(42, offset, true);
    central.push(c.buffer, nome);
    offset += 30 + nome.length + a.dados.size;
  }
  const tamCentral = central.reduce((s, b) => s + b.byteLength, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamCentral, true); fim.setUint32(16, offset, true);
  return new Blob([...partes, ...central, fim.buffer], { type: 'application/zip' });
}

/** Extensão do áudio pelo tipo que o celular gravou (Android: webm; iPhone: mp4). */
export function extensaoDe(mime) {
  if (/webm/.test(mime)) return 'webm';
  if (/ogg/.test(mime)) return 'ogg';
  if (/mp4|aac|m4a/.test(mime)) return 'm4a';
  return 'webm';
}

/** A gravação (dados + marcas + áudio) vira o pacote .dito. */
export async function montarPacote(gravacao, audio) {
  const nomeAudio = `audio.${extensaoDe(gravacao.mime)}`;
  const g = gravacao;
  const meta = {
    formato: FORMATO, tipo: g.tipo, titulo: g.titulo, data: g.data, inicio: g.inicio,
    participantes: g.participantes.map((nome) => ({ nome })), consentimento_lido: g.consentimento_lido,
    pauta: g.pauta, marcas: g.marcas, audio: nomeAudio, duracao_s: Math.round(g.segundos),
  };
  return montarZip([{ nome: 'celular.json', dados: new Blob([JSON.stringify(meta)], { type: 'application/json' }) },
    { nome: nomeAudio, dados: audio }]);
}

export function nomeDoArquivo(g) {
  const limpo = (g.titulo || (g.tipo === 'pensamento' ? 'Em voz alta' : 'Reunião')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return `${g.data} ${limpo}.dito`;
}
