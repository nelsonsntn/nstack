// CONTRATO DO MÓDULO: pontuação da partida (pura)
// - computeScore(state) -> number : abates*10 + vida da Terra (arredondada)*5 + 500 se vitória
// - SCORE_WEIGHTS : pesos usados (abate, vida, bônus de vitória)

export const SCORE_WEIGHTS = { kill: 10, earthHp: 5, winBonus: 500 };

export const computeScore = (state) =>
  state.kills * SCORE_WEIGHTS.kill + Math.round(state.earthHp) * SCORE_WEIGHTS.earthHp + (state.status === 'won' ? SCORE_WEIGHTS.winBonus : 0);
