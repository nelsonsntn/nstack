// CONTRATO DO MÓDULO: lugares (núcleo puro)
// Os cinco lugares, o estado inicial e as perguntas simples que todas as regras fazem.
// - K                 constantes das fases 1 a 5 (cada lugar ocupa LARG x ALT, lado a lado)
// - criar(lugar, via) estado novo; via 'aberto' (quem desviou do hábito) ou 'liso' (quem ficou)
// - quem(s, nome)     a coisa daquele nome no lugar atual · ligado · daCorrente · corda · alcance · noMar · xLocal
// - avisa(s, tipo, id, extra)  evento deste passo (a tela e o som leem s.eventos)
(function (raiz) {
  'use strict';
  const no = typeof module !== 'undefined';
  const { achar } = no ? require('./base.js') : raiz.Base;
  const Ritornelo = no ? require('./ritornelo.js') : raiz.Ritornelo, Fluido = no ? require('./fluido.js') : raiz.Fluido;
  const K = {
    LARG: 1000, ALT: 640, LUGARES: 5, VEL: 190, TOQUE: 130, CORDA: 470, CORDA_CURTA: 330,
    MAO: 5, POR_COR: 3, CONTA: 0.08, TIQUE: 0.28, VEL_CONTA: 420, CABE: 5, PONTE_ALCANCE: 330,
    MEIA_TRILHA: 250, ENTREGAS: 6, FOLGA: 72, FOLGA_MAX: 104, ABERTA: 0.85, DESGASTE: 0.14, REFAZ: 0.08, VOLTAS_LISAS: 4, ONDA_CADA: 5.5, ONDA_VEL: 160,
    MAR: [300, 840], LENTO: 0.65, FOLEGO: { aberto: 1.6, liso: 1.9 }, COLAPSO: 1.5, VIAGEM: 5, ESPERAS: [10, 10, 12, 12, 16],
    FIRMA: 2.2, QUIETO: 0.7, TRAMA_CADA: 1.6, TRAMAS: 8,
  };
  // nome, x, y, lados, consistência inicial, tipo
  const LUGARES = [
    { eu: [500, 500], gente: [['a', 270, 320, 0, 1, 'fonte'], ['b', 730, 320, 4, 0.05, 'nucleo']] },
    { eu: [500, 540], gente: [['s', 500, 140, 0, 1, 'fonte'], ['b', 260, 400, 3, 0.8, 'corpo'], ['c', 740, 400, 5, 0.12, 'corpo']] },
    { eu: [500, 470], gente: [['s', 250, 320, 0, 1, 'fonte'], ['h', 750, 320, 6, 0.15, 'corpo'], ['n', 500, 50, 7, 0.1, 'nucleo']] },
    { eu: [230, 320], gente: [['s', 110, 320, 0, 1, 'fonte'], ['p', 460, 240, 0, 0.1, 'nucleo'], ['h', 920, 320, 6, 0.2, 'corpo']] },
    { eu: [230, 320], gente: [['s', 110, 170, 0, 1, 'fonte'], ['r', 110, 470, 0, 1, 'fonte'], ['p', 460, 200, 0, 0.1, 'nucleo'], ['q', 640, 440, 0, 0.1, 'nucleo'], ['h', 920, 320, 6, 0.2, 'corpo']] },
  ];

  function coisa([nome, x, y, lados, vida, tipo], cena, lugar, via) {
    const passou = cena < lugar && !(nome === 'n' && via === 'liso'); // o que ficou para trás já tomou forma
    return {
      id: cena + nome, nome, cena, x: x + cena * K.LARG, y, casa: { x: x + cena * K.LARG, y }, fase: x * 0.01, rap: 0.5, lados,
      vida: passou ? 0.95 : vida, tipo: passou && tipo === 'nucleo' ? 'corpo' : tipo, cor: cena === 4 && nome === 'r' ? 'B' : 'A',
      visivel: !(cena === 2 && nome === 'n' && cena >= lugar), recebeu: { A: 0, B: 0 }, primeira: null, parada: 0, tique: 0, vez: 0,
    };
  }
  function criar(lugar, via) {
    const [x, y] = LUGARES[lugar].eu;
    return {
      t: 0, cena: lugar, via: via || 'aberto', contas: [], eventos: [], ganhou: 0, segura: 0, passagem: 0, fim: false,
      gente: LUGARES.flatMap((l, cena) => l.gente.map((c) => coisa(c, cena, lugar, via))),
      eu: { x: x + lugar * K.LARG, y, elos: [], fila: [], tique: 0, ocioso: 0, olhar: [0, 1], andou: false, coesao: 1, colapso: 0, rap: 0.5, fase: 0 },
      tramas: [], fluiu: 0, junta: null, habito: lugar >= 3 ? 1 : 0, entregas: 0, levou: 0, sulco: 0, preso: false, forca: 1, liso: 0, onda: 0,
      margem: 'e', restos: [], molde: null, giro: 0, ...Ritornelo.novo(), ...Fluido.novo(),
    };
  }
  const chegada = (cena) => { const [x, y] = LUGARES[cena].eu; return [x + cena * K.LARG, y]; };

  const avisa = (s, tipo, id, extra) => s.eventos.push({ tipo, id, ...extra });
  const quem = (s, nome) => achar(s.gente, s.cena + nome);
  const ligado = (s, p) => s.eu.elos.includes(p.id);
  const daCorrente = (p) => p.tipo === 'fonte' || p.tipo === 'fonteDupla';
  const corda = (s) => (s.cena === 2 ? K.CORDA_CURTA : K.CORDA);
  const alcance = (s) => K.TOQUE + (s.cena === 2 ? 30 * s.habito : 0);
  const xLocal = (s) => s.eu.x - s.cena * K.LARG;
  const noMar = (s) => s.cena >= 3 && !s.fim && xLocal(s) > K.MAR[0] && xLocal(s) < K.MAR[1];

  const api = { K, criar, chegada, avisa, quem, ligado, daCorrente, corda, alcance, xLocal, noMar };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Lugares = api;
})(this);
