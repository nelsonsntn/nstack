// CONTRATO DO MÓDULO: observabilidade de x'=A·x a partir de sombras y=C·x
// - observabilityMatrix(A, C) -> Mat : [C; CA; CA²; CA³] (empilhada)
// - observabilityRank(A, C) -> number : posto da matriz de observabilidade
// - isObservable(A, C) -> boolean : posto == 4 (w recuperável pelas sombras ao longo do tempo)

import { matMul, rank } from './linalg.js';

export function observabilityMatrix(A, C) {
  const rows = [];
  let CAk = C;
  for (let k = 0; k < 4; k++) {
    rows.push(...CAk);
    CAk = matMul(CAk, A);
  }
  return rows;
}

export const observabilityRank = (A, C) => rank(observabilityMatrix(A, C));
export const isObservable = (A, C) => observabilityRank(A, C) === 4;
