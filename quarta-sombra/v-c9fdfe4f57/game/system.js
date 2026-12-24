// CONTRATO DO MÓDULO: sistema solar — posições de planetas e defesas em órbita, alvos atingidos
// - planetPos(cfg, id, t) -> Vec3 : planeta em órbita circular ao redor do Sol (origem); Terra legada (r=0) fica parada
// - planetsAt(cfg, t) -> {[id]: Vec3}
// - defensePos(cfg, d, t) -> Vec3 : d.orbit={parent:'sol'|planetId, r, phase, tilt} => centro(parent,t)+órbita(defenseK); sem orbit => d.pos fixo
// - planetHit(cfg, state, parts, t) -> planetId|null : planeta vivo mais tocado por alguma esfera {pos, r} (pedaços visíveis do alien)
// - defenseBounds(cfg, parent) -> {min, max}|null : raios orbitais permitidos em torno do pai (null se pai inválido)
// - phaseForAngle(cfg, r, angle, t) -> number : fase armazenada para que a defesa esteja em `angle` no instante t
// - isParentAlive(state, parent) -> boolean : 'sol' sempre vivo; planeta vivo

import { orbitPos, omegaKepler } from '../core/orbit.js';

const SUN = [0, 0, 0];
const planetSpec = (cfg, id) => cfg.system.planets.find((p) => p.id === id);

export function planetPos(cfg, id, t) {
  const p = planetSpec(cfg, id);
  return orbitPos(SUN, p.r, p.omega, p.phase, p.tilt, t);
}

export const planetsAt = (cfg, t) => Object.fromEntries(cfg.system.planets.map((p) => [p.id, planetPos(cfg, p.id, t)]));

export function defensePos(cfg, d, t) {
  if (!d.orbit) return d.pos;
  const { parent, r, phase, tilt = 0 } = d.orbit;
  const center = parent === 'sol' ? SUN : planetPos(cfg, parent, t);
  return orbitPos(center, r, omegaKepler(cfg.system.defenseK, r), phase, tilt, t);
}

export function planetHit(cfg, state, parts, t) {
  let best = null;
  let bestDist = Infinity;
  for (const pl of state.planets) {
    if (!pl.alive) continue;
    const spec = planetSpec(cfg, pl.id);
    const c = planetPos(cfg, pl.id, t);
    const d = parts.reduce((m, { pos: q, r }) => Math.min(m, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) - r), Infinity);
    if (d <= spec.radius && d < bestDist) {
      best = pl.id;
      bestDist = d;
    }
  }
  return best;
}

export function defenseBounds(cfg, parent) {
  const sys = cfg.system;
  if (parent === 'sol') return { min: sys.sun.radius + sys.defenseClearance, max: sys.defenseMaxSun };
  const p = planetSpec(cfg, parent);
  return p ? { min: p.radius + sys.defenseClearance, max: sys.defenseMaxPlanet } : null;
}

export const isParentAlive = (state, parent) => parent === 'sol' || !!state.planets.find((p) => p.id === parent && p.alive);

export const phaseForAngle = (cfg, r, angle, t) => angle - omegaKepler(cfg.system.defenseK, r) * t;
