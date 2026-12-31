// CONTRATO DO MÓDULO: Geometria da folha de respostas (A4, mm): desenho e leitura usam as mesmas funções puras. Exporta CG_Layout / module.exports.
// - montar(nQuestoes, nAlternativas, modelo?) -> {nQuestoes, nAlternativas, raio, colunas, questoes} : posição de cada bolha (modelo 2: bolinha menor)
// - codificar(nQuestoes, nAlternativas) -> number[7] : bits do código do rodapé
// - decodificar(bits) -> {nQuestoes, nAlternativas} | null : inverso de codificar
// - posicoesCodigo() -> {x, y}[] : centros dos bits do código
// - letrasDe(nAlternativas) -> string[] : letras das alternativas
// - recorteDoNome(modelo) -> {x, y, largura, altura} : campo do nome e a faixa abaixo, onde muitos escrevem
// - iniciais(nQuestoes, nAlternativas) -> {cabecalho, linhas} | null : quadro das 3 iniciais (modelo 2); null se não couber
// - referencias(nQuestoes, nAlternativas) -> {x, y}[] : quadrados em volta do gabarito (folha modelo 2)
// - constantes: PAGINA, ANCORAS, ANCORA_LADO, MARCA_ORIENTACAO, CODIGO, NOME, ESCUDO, MAX_QUESTOES, BOLHA_RAIO, BOLHA_PASSO, LETRAS
/* Geometria da folha de respostas, em milímetros (A4 210 × 297).
   Funções puras: usadas tanto para desenhar a folha quanto para lê-la. */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.CG_Layout = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PAGINA = { largura: 210, altura: 297 };
  const ANCORA_LADO = 7;
  // Centros das quatro âncoras, na ordem: sup. esq., sup. dir., inf. dir., inf. esq.
  const ANCORAS = [
    { x: 12, y: 12 },
    { x: 198, y: 12 },
    { x: 198, y: 285 },
    { x: 12, y: 285 },
  ];
  // Quadradinho que marca o canto superior esquerdo (descobre se a folha está girada).
  const MARCA_ORIENTACAO = { x: 23, y: 12, lado: 3 };
  // Código no rodapé: 6 bits para o nº de questões + 1 bit para 4 alternativas.
  const CODIGO = { x0: 60, passo: 9, y: 285, lado: 3.5, bits: 7 };
  const NOME = { x: 18, y: 30, largura: 174, altura: 18 };
  // Escudos opcionais no cabeçalho (quadrado de 12 mm), alinhados com a caixa do nome.
  // Ficam longe das âncoras e da marca de orientação, para a leitura não se confundir.
  const ESCUDO = { lado: 12, y: 16.5, xEsquerda: 18, xDireita: 180 };

  const MAX_QUESTOES = 60;
  const POR_COLUNA = 20;
  const BOLHA_RAIO = 2.75;
  const BOLHA_RAIO_2 = 2.25; // folha modelo 2: os alunos acharam a bolinha grande
  const BOLHA_PASSO = 8;
  const LINHA_PASSO = 9;
  const COLUNA_LARGURA = 60;
  const GRADE_TOPO = 84;
  const LETRAS = 'ABCDE';
  // Folha modelo 2: quadrados em volta do gabarito, menores que as âncoras (o leitor não os confunde),
  // e um quadradinho a mais no rodapé que diz que eles existem.
  const REFERENCIA_LADO = 3.5;
  const MARCA_MODELO = { x: 123, y: 285, lado: 3.5 };
  // Quadro das iniciais. Termina em y = 269, longe o bastante dos cantos para uma bolinha pintada não virar âncora.
  const INICIAIS = { topo: 248.5, linha: 6, x0: 35, passo: 5.9, ultimaLinhaMax: 236 };
  const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // Modelo 2: Turma e Data sobem, o rótulo sai do quadro e há uma linha onde escrever.
  const NOME_2 = { x: 18, y: 39.5, largura: 174, altura: 20, linha: 54.5, turmaY: 33.5, rotuloY: 38.3 };
  const FAIXA_ABAIXO_DO_NOME = 10;

  function validar(nQuestoes, nAlternativas) {
    if (!Number.isInteger(nQuestoes) || nQuestoes < 1 || nQuestoes > MAX_QUESTOES) {
      throw new Error('O número de questões deve ficar entre 1 e ' + MAX_QUESTOES + '.');
    }
    if (nAlternativas !== 4 && nAlternativas !== 5) {
      throw new Error('A folha aceita 4 ou 5 alternativas.');
    }
  }

  function letrasDe(nAlternativas) {
    return LETRAS.slice(0, nAlternativas).split('');
  }

  /** Posição de cada bolha: { nQuestoes, nAlternativas, colunas, questoes: [{ numero, x, y, bolhas }] } */
  function montar(nQuestoes, nAlternativas, modelo) {
    validar(nQuestoes, nAlternativas);
    const nColunas = Math.ceil(nQuestoes / POR_COLUNA);
    const porColuna = Math.ceil(nQuestoes / nColunas);
    const xInicio = (PAGINA.largura - nColunas * COLUNA_LARGURA) / 2;
    const letras = letrasDe(nAlternativas);
    const colunas = [];
    for (let c = 0; c < nColunas; c++) {
      const xCol = xInicio + c * COLUNA_LARGURA;
      colunas.push({
        x: xCol,
        cabecalho: letras.map((letra, j) => ({ letra, x: xCol + 16 + j * BOLHA_PASSO, y: GRADE_TOPO })),
      });
    }
    const questoes = [];
    for (let i = 0; i < nQuestoes; i++) {
      const xCol = colunas[Math.floor(i / porColuna)].x;
      const y = GRADE_TOPO + 8 + (i % porColuna) * LINHA_PASSO;
      questoes.push({
        numero: i + 1,
        x: xCol + 8,
        y,
        bolhas: letras.map((letra, j) => ({ letra, x: xCol + 16 + j * BOLHA_PASSO, y })),
      });
    }
    return { nQuestoes, nAlternativas, raio: modelo === 2 ? BOLHA_RAIO_2 : BOLHA_RAIO, colunas, questoes };
  }

  /** Três alturas (letras, meio, abaixo da última linha) à esquerda de cada coluna e à direita da última. */
  function referencias(nQuestoes, nAlternativas) {
    const { colunas, questoes } = montar(nQuestoes, nAlternativas);
    const base = Math.max(...questoes.map((q) => q.y)) + 8;
    const xs = colunas.map((c) => c.x - 2.25).concat(colunas[colunas.length - 1].x + COLUNA_LARGURA - 2.25);
    const ys = [GRADE_TOPO, (GRADE_TOPO + base) / 2, base];
    return ys.flatMap((y) => xs.map((x) => ({ x, y })));
  }

  /** Quadro deitado abaixo do gabarito: uma linha de A a Z para cada uma das três primeiras iniciais. */
  function iniciais(nQuestoes, nAlternativas) {
    const { questoes } = montar(nQuestoes, nAlternativas);
    // Só cabe quando o gabarito (com o quadrado de referência de baixo) termina antes do quadro.
    if (Math.max(...questoes.map((q) => q.y)) > INICIAIS.ultimaLinhaMax) return null;
    const x = (j) => INICIAIS.x0 + j * INICIAIS.passo;
    const letras = ALFABETO.split('');
    return {
      cabecalho: letras.map((letra, j) => ({ letra, x: x(j), y: INICIAIS.topo })),
      linhas: [1, 2, 3].map((ordem) => {
        const y = INICIAIS.topo + ordem * INICIAIS.linha;
        return { ordem, y, bolhas: letras.map((letra, j) => ({ letra, x: x(j), y })) };
      }),
    };
  }

  function recorteDoNome(modelo) {
    const n = modelo === 2 ? NOME_2 : NOME;
    return { x: n.x, y: n.y, largura: n.largura, altura: n.altura + FAIXA_ABAIXO_DO_NOME };
  }

  function codificar(nQuestoes, nAlternativas) {
    validar(nQuestoes, nAlternativas);
    const bits = [];
    for (let i = 0; i < 6; i++) bits.push((nQuestoes >> i) & 1);
    bits.push(nAlternativas === 4 ? 1 : 0);
    return bits;
  }

  function decodificar(bits) {
    let n = 0;
    for (let i = 0; i < 6; i++) if (bits[i]) n |= 1 << i;
    if (n < 1 || n > MAX_QUESTOES) return null;
    return { nQuestoes: n, nAlternativas: bits[6] ? 4 : 5 };
  }

  function posicoesCodigo() {
    const out = [];
    for (let i = 0; i < CODIGO.bits; i++) out.push({ x: CODIGO.x0 + i * CODIGO.passo, y: CODIGO.y });
    return out;
  }

  return {
    PAGINA, ANCORAS, ANCORA_LADO, MARCA_ORIENTACAO, CODIGO, NOME, ESCUDO,
    MAX_QUESTOES, BOLHA_RAIO, BOLHA_RAIO_2, BOLHA_PASSO, LETRAS,
    REFERENCIA_LADO, MARCA_MODELO,
    NOME_2, montar, referencias, iniciais, recorteDoNome, codificar, decodificar, posicoesCodigo, letrasDe,
  };
});
