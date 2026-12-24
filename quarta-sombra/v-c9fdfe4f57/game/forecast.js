// CONTRATO DO MÓDULO: previsão das ondas a partir do cronograma (pura; não usa sorteio)
// - waveForecast(cfg, state) -> [{wave, type, count, left, startsIn, status, targetKind, target, targetAlive, arrivesIn}]
//     ondas em curso + a próxima, em ordem de surgimento; [] no fim do cronograma
//     status: 'proxima' | 'surgindo' (faltam `left`) | 'em voo' (só rota fixa, até a última chegada)
//     targetKind: 'planeta' (target = id; targetAlive) | 'defesas' (sabotador, havendo defesas) | 'variavel' (sorteado por alien)
//     arrivesIn: {from, to} em segundos a partir de agora (primeira e última chegada, voo EFETIVO) só quando a rota é fixa; senão null

import { effectiveFlight, spawnModeOf } from './aliens.js';
import { isSaboteur } from './roles.js';
import { planetPos } from './system.js';

const arrivalOf = (cfg, e) => e.t + effectiveFlight(cfg, e.type, (t) => planetPos(cfg, e.target, t), e.t, e.flight);

function groupWaves(schedule) {
  const waves = new Map();
  for (const e of schedule) waves.set(e.wave, [...(waves.get(e.wave) ?? []), e]);
  return [...waves.values()];
}

const scheduleCache = new WeakMap(); // o cronograma é imutável: agrupa uma vez por configuração
function wavesOf(cfg) {
  if (!scheduleCache.has(cfg.schedule)) scheduleCache.set(cfg.schedule, groupWaves(cfg.schedule));
  return scheduleCache.get(cfg.schedule);
}

function targetOf(cfg, state, e) {
  const unknown = { targetKind: 'variavel', target: null, targetAlive: true, fixed: false };
  if (isSaboteur(cfg, e.type) && state.defenses.length > 0) return { ...unknown, targetKind: 'defesas' };
  const mode = spawnModeOf(cfg, e.type, e);
  if (cfg.system.legacy || mode === 'random') return unknown;
  const alive = !!state.planets.find((p) => p.id === e.target)?.alive;
  return { targetKind: 'planeta', target: e.target, targetAlive: alive, fixed: mode === 'routes' };
}

function describe(cfg, state, entries) {
  const [first] = entries;
  const last = entries.at(-1);
  const { fixed, ...target } = targetOf(cfg, state, first);
  const arrivals = fixed ? entries.map((e) => arrivalOf(cfg, e) - state.t) : null;
  return {
    wave: first.wave,
    type: first.type,
    count: entries.length,
    left: entries.filter((e) => e.t > state.t).length,
    startsIn: first.t - state.t,
    status: first.t > state.t ? 'proxima' : last.t > state.t ? 'surgindo' : 'em voo',
    ...target,
    arrivesIn: arrivals && { from: Math.max(0, Math.min(...arrivals)), to: Math.max(...arrivals) },
  };
}

export function waveForecast(cfg, state) {
  const waves = wavesOf(cfg);
  const next = waves.findIndex((w) => w[0].t > state.t);
  const started = (next < 0 ? waves : waves.slice(0, next)).map((w) => describe(cfg, state, w));
  const active = started.filter((w) => w.left > 0 || (w.arrivesIn && w.arrivesIn.to > 0));
  return next < 0 ? active : [...active, describe(cfg, state, waves[next])];
}
