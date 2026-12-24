// CONTRATO DO MÓDULO: órbitas circulares puras em 3D (planetas e defesas)
// - omegaKepler(k, r) -> number : velocidade angular k / r^1.5 (3ª lei de Kepler); 0 se r <= 0
// - orbitPos(center, r, omega, phase, tilt, t) -> Vec3 : center + r·(cosθ, sinθ·sin(tilt), sinθ·cos(tilt)), θ = omega·t + phase
//     tilt=0 => órbita no plano x-z; |orbitPos - center| = r sempre
// - period(omega) -> number : 2π/omega (Infinity se omega=0)

export const omegaKepler = (k, r) => (r > 0 ? k / r ** 1.5 : 0);

export function orbitPos(center, r, omega, phase, tilt, t) {
  const th = omega * t + phase;
  return [
    center[0] + r * Math.cos(th),
    center[1] + r * Math.sin(th) * Math.sin(tilt),
    center[2] + r * Math.sin(th) * Math.cos(tilt),
  ];
}

export const period = (omega) => (omega > 0 ? (2 * Math.PI) / omega : Infinity);
