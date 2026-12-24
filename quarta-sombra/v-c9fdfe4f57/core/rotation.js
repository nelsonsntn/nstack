// CONTRATO DO MÓDULO: rotações em SO(4) via exponencial de matriz antissimétrica 4×4 (forma fechada)
// - skewFromRates([w12,w13,w14,w23,w24,w34]) -> Mat4 : A antissimétrica, A[i][j]=w_ij, A[j][i]=-w_ij
// - frequencies(A) -> [w1, w2] : frequências de rotação dupla (w1 >= w2 >= 0), autovalores de A são ±i·w
// - expmSkew(A, t) -> Mat4 : e^{A t} ∈ SO(4); trata caso geral, simples (w2=0), isoclínico (w1=w2) e nulo
// - decayRotation(A, gamma, t) -> Mat4 : e^{(A - gamma·I) t} = e^{-gamma t}·e^{A t} (espiral para dentro)
// - evolve(A, gamma, x0, t) -> Vec4 : estado em t de x'=(A-gamma·I)x partindo de x0

import { identity, matAdd, matMul, matScale, matVec } from './linalg.js';

const EPS = 1e-9;
const ISO_TOL = 1e-7;

export function skewFromRates([w12, w13, w14, w23, w24, w34]) {
  return [
    [0, w12, w13, w14],
    [-w12, 0, w23, w24],
    [-w13, -w23, 0, w34],
    [-w14, -w24, -w34, 0],
  ];
}

// Decomposição autodual/anti-autodual: u=(a12+a34, a13-a24, a14+a23), v=(a12-a34, a13+a24, a14-a23).
// w1=(|u|+|v|)/2, w2=||u|-|v||/2; isoclínico <=> min(|u|,|v|)=0 (sem cancelamento numérico).
function selfDualNorms(A) {
  const u = [A[0][1] + A[2][3], A[0][2] - A[1][3], A[0][3] + A[1][2]];
  const v = [A[0][1] - A[2][3], A[0][2] + A[1][3], A[0][3] - A[1][2]];
  return [Math.hypot(...u), Math.hypot(...v)];
}

export function frequencies(A) {
  const [nu, nv] = selfDualNorms(A);
  return [(nu + nv) / 2, Math.abs(nu - nv) / 2];
}

const blend = (I, A, w, t) => matAdd(matScale(I, Math.cos(w * t)), matScale(A, w < EPS ? t : Math.sin(w * t) / w));

export function expmSkew(A, t) {
  const I = identity(4);
  const [w1, w2] = frequencies(A);
  if (w1 < EPS) return I;
  if (Math.min(...selfDualNorms(A)) < ISO_TOL * (1 + w1)) return blend(I, A, w1, t);
  const A2 = matMul(A, A);
  const P1 = matScale(matAdd(A2, matScale(I, w2 * w2)), 1 / (w2 * w2 - w1 * w1));
  const P2 = matScale(matAdd(A2, matScale(I, w1 * w1)), 1 / (w1 * w1 - w2 * w2));
  return matAdd(matMul(P1, blend(I, A, w1, t)), matMul(P2, blend(I, A, w2, t)));
}

export const decayRotation = (A, gamma, t) => matScale(expmSkew(A, t), Math.exp(-gamma * t));

export const evolve = (A, gamma, x0, t) => matVec(decayRotation(A, gamma, t), x0);
