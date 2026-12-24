// CONTRATO DO MÓDULO: espaço 3D do jogador = hiperplano w=0 de R⁴; sombras e materialização
// - shadow(x4) -> Vec3 : projeção ortogonal y = C·x, C=[I3|0]
// - depthW(x4) -> number : componente oculta w
// - isMaterialized(x4, eps) -> boolean : |w| < eps (existe fisicamente no espaço terráqueo)
// - SHADOW_C : matriz de observação 3×4

export const SHADOW_C = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];

export const shadow = (x) => [x[0], x[1], x[2]];
export const depthW = (x) => x[3];
export const isMaterialized = (x, eps) => Math.abs(x[3]) < eps;
