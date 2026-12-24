// CONTRATO DO MÓDULO: PRNG determinístico (mulberry32) para simulações reproduzíveis
// - makeRng(seed) -> () => number : gerador uniforme em [0,1); cada chamada avança o estado interno do closure
// - gauss(rng) -> number : amostra N(0,1) via Box–Muller usando o rng dado

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(rng) {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}
