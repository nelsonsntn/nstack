// CONTRATO DO MÓDULO: alienígenas em R⁴ — trajetória em forma fechada x(t)=e^{(A-γI)(t-t0)}·x0
// - spawnAlien(cfg, type, id, t, rng, route?, defenses=[]) -> alien : modo sistema solar: alien MIRADO — escolhe planeta-alvo e tempo de voo T e parte de
//     x0 = e^{γT}·R(-T)·(planeta(t+T), 0), chegando ao planeta com w=0 (trajetória fechada x(t)=e^{(A-γI)(t-t0)}x0);
//     T limitado por maxStart (|x0| <= maxStart). Legado (cfg.system.legacy): posição inicial na esfera S³ de raio spawnRadius
//     sabotador (aliens.json `impact`) mira a órbita futura de uma defesa viva sorteada: alien.targetDefense = id (senão null)
//     balance.spawnMode: 'random' (alvo e T sorteados por alien) | 'routes' (route.target e route.flight: mesma rota na onda) |
//     'hybrid' (rota da onda + ruído em T de desvio spawnJitter·(flightMax-flightMin)); alien.target guarda o alvo;
//     'mixed' (padrão): cada tipo usa seu aliens.json `spawn` ('routes'|'random'); os demais modos valem para todos os tipos
// - spawnModeOf(cfg, type, route?) -> 'random'|'routes'|'hybrid' : modo efetivo ('mixed': `spawn` da onda, senão o do tipo)
// - effectiveFlight(cfg, type, dest, t, flight) -> s : tempo de voo após os limites (flightMin/2, flightMax, maxStart); dest(t) -> Vec3
// - alienPos(cfg, alien, t) -> Vec4 : posição 4D em tempo absoluto t

import { evolve, expmSkew } from '../core/rotation.js';
import { matVec } from '../core/linalg.js';
import { planetPos, defensePos } from './system.js';
import { gauss } from '../core/rng.js';
import { vecNorm } from '../core/linalg.js';

function spawnDirection(cfg, rng, route) {
  const mode = cfg.balance.spawnMode ?? 'random';
  if (route && mode === 'routes') return route.dir;
  const noise = [gauss(rng), gauss(rng), gauss(rng), gauss(rng)];
  const g = route && mode === 'hybrid' ? route.dir.map((v, i) => v + cfg.balance.spawnJitter * noise[i]) : noise;
  const n = vecNorm(g) || 1;
  return g.map((v) => v / n);
}

export function spawnModeOf(cfg, type, route = null) {
  const mode = cfg.balance.spawnMode ?? 'random';
  return mode === 'mixed' ? route?.spawn ?? cfg.aliens[type].spawn ?? 'random' : mode;
}

export function effectiveFlight(cfg, type, dest, t, flight) {
  const sys = cfg.system;
  const dist = Math.hypot(...dest(t + flight));
  const maxFlight = Math.log(sys.maxStart / Math.max(dist, 1e-6)) / cfg.aliens[type].gamma;
  return Math.max(sys.flightMin * 0.5, Math.min(flight, sys.flightMax, maxFlight));
}

function planetAim(cfg, type, rng, route) {
  const sys = cfg.system;
  const mode = spawnModeOf(cfg, type, route);
  const span = sys.flightMax - sys.flightMin;
  const target = route && mode !== 'random' ? route.target : sys.planets[Math.floor(rng() * sys.planets.length)].id;
  const flight =
    route && mode === 'routes' ? route.flight : route && mode === 'hybrid' ? route.flight + cfg.balance.spawnJitter * span * gauss(rng) : sys.flightMin + rng() * span;
  return { target, targetDefense: null, flight, dest: (t) => planetPos(cfg, target, t) };
}

function defenseAim(cfg, rng, defenses) {
  const sys = cfg.system;
  const d = defenses[Math.floor(rng() * defenses.length)];
  return { target: null, targetDefense: d.id, flight: sys.flightMin + rng() * (sys.flightMax - sys.flightMin), dest: (t) => defensePos(cfg, d, t) };
}

function aimedSpawn(cfg, type, id, t, rng, route, defenses) {
  const spec = cfg.aliens[type];
  const huntsDefenses = (spec.impact ?? 0) > 0 && defenses.length > 0;
  const aim = huntsDefenses ? defenseAim(cfg, rng, defenses) : planetAim(cfg, type, rng, route);
  const flight = effectiveFlight(cfg, type, aim.dest, t, aim.flight);
  const c = aim.dest(t + flight);
  const x0 = matVec(expmSkew(spec.A, -flight), [...c, 0]).map((v) => v * Math.exp(spec.gamma * flight));
  return { id, type, spawnT: t, x0, hp: spec.hp, target: aim.target, targetDefense: aim.targetDefense };
}

export function spawnAlien(cfg, type, id, t, rng, route = null, defenses = []) {
  if (!cfg.system.legacy) return aimedSpawn(cfg, type, id, t, rng, route, defenses);
  const x0 = spawnDirection(cfg, rng, route).map((v) => v * cfg.balance.spawnRadius);
  return { id, type, spawnT: t, x0, hp: cfg.aliens[type].hp };
}

export function alienPos(cfg, alien, t) {
  const spec = cfg.aliens[alien.type];
  return evolve(spec.A, spec.gamma, alien.x0, t - alien.spawnT);
}
