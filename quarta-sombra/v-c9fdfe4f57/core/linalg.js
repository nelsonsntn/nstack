// CONTRATO DO MÓDULO: álgebra linear densa pura (matrizes = arrays de linhas, imutáveis por convenção)
// - identity(n) -> Mat : matriz identidade n×n
// - zeros(r, c) -> Mat : matriz de zeros
// - transpose(A) -> Mat
// - matMul(A, B) -> Mat : produto A·B
// - matVec(A, v) -> Vec : produto A·v
// - matAdd(A, B) -> Mat ; matScale(A, k) -> Mat
// - vecDot(a, b) -> number ; vecNorm(a) -> number
// - solve(A, B) -> Mat|null : resolve A·X=B (A quadrada); null se singular
// - rank(A, tol?) -> number : posto por eliminação gaussiana com pivô parcial
// - lstsq(H, y) -> {x, cov0}|null : mínimos quadrados via equações normais; cov0=(HᵀH)⁻¹; null se posto deficiente

export const identity = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
export const zeros = (r, c) => Array.from({ length: r }, () => Array(c).fill(0));
export const transpose = (A) => A[0].map((_, j) => A.map((row) => row[j]));
export const matMul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
export const matVec = (A, v) => A.map((row) => row.reduce((s, a, k) => s + a * v[k], 0));
export const matAdd = (A, B) => A.map((row, i) => row.map((a, j) => a + B[i][j]));
export const matScale = (A, k) => A.map((row) => row.map((a) => a * k));
export const vecDot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
export const vecNorm = (a) => Math.sqrt(vecDot(a, a));

const PIVOT_TOL = 1e-12;

export function solve(A, B) {
  const n = A.length;
  const M = A.map((row, i) => [...row, ...B[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < PIVOT_TOL) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k < M[r].length; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row.slice(n).map((x) => x / M[i][i]));
}

export function rank(A, tol = 1e-9) {
  const M = A.map((r) => [...r]);
  const rows = M.length;
  const cols = M[0].length;
  let rk = 0;
  for (let c = 0; c < cols && rk < rows; c++) {
    let p = rk;
    for (let r = rk + 1; r < rows; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < tol) continue;
    [M[rk], M[p]] = [M[p], M[rk]];
    for (let r = rk + 1; r < rows; r++) {
      const f = M[r][c] / M[rk][c];
      for (let k = c; k < cols; k++) M[r][k] -= f * M[rk][k];
    }
    rk++;
  }
  return rk;
}

export function lstsq(H, y) {
  const Ht = transpose(H);
  const N = matMul(Ht, H);
  const inv = solve(N, identity(N.length));
  if (!inv) return null;
  const x = matVec(inv, matVec(Ht, y));
  return { x, cov0: inv };
}
