// CONTRATO DO MÓDULO: estimação do estado 4D inicial a partir de sombras 3D amostradas (mínimos quadrados)
// - estimateInitial({A, C, gamma, times, ys, sigma}) -> {observable, x0, cov0}
//     modelo: y_k = C·e^{-γ t_k}·e^{A t_k}·x0 + ruído(σ); times relativos ao início da observação
//     observable=false (x0=null, cov0=null) se o posto das amostras < 4 (w não identificável)
// - predictState(est, A, gamma, t) -> {x, cov} : estado estimado e covariância 4×4 em t (relativo ao início)
// - materializationProbability(x, wVar, eps) -> number : P(|w|<eps) sob w~N(x[3], wVar)

import { lstsq, matMul, matVec, rank, transpose, matScale } from './linalg.js';
import { decayRotation } from './rotation.js';

export function estimateInitial({ A, C, gamma = 0, times, ys, sigma = 1 }) {
  const H = [];
  const y = [];
  times.forEach((t, k) => {
    const M = matMul(C, decayRotation(A, gamma, t));
    H.push(...M);
    y.push(...ys[k]);
  });
  if (rank(H) < 4) return { observable: false, x0: null, cov0: null };
  const fit = lstsq(H, y);
  if (!fit) return { observable: false, x0: null, cov0: null };
  return { observable: true, x0: fit.x, cov0: matScale(fit.cov0, sigma * sigma) };
}

export function predictState(est, A, gamma, t) {
  const M = decayRotation(A, gamma, t);
  return { x: matVec(M, est.x0), cov: matMul(matMul(M, est.cov0), transpose(M)) };
}

const erf = (z) => {
  const s = Math.sign(z);
  const a = Math.abs(z);
  const u = 1 / (1 + 0.3275911 * a);
  const poly = u * (0.254829592 + u * (-0.284496736 + u * (1.421413741 + u * (-1.453152027 + u * 1.061405429))));
  return s * (1 - poly * Math.exp(-a * a));
};

export function materializationProbability(x, wVar, eps) {
  const sd = Math.sqrt(Math.max(wVar, 1e-18));
  const cdf = (v) => 0.5 * (1 + erf((v - x[3]) / (sd * Math.SQRT2)));
  return cdf(eps) - cdf(-eps);
}
