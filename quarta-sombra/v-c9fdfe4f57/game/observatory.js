// CONTRATO DO MÓDULO: Observatório — amostra sombras ruidosas e infere o estado 4D (tipo do alien é revelado ao observar)
// - recordSamples(cfg, state, positions, rng) -> obs : acrescenta amostras (t, sombra+ruído) dos aliens no alcance de algum observatório
// - sensores = Observatórios + sondas prontas da frota (game/fleet.js fleetSensors), cada um com seu alcance
// - a nave-mãe (state.mother, id 0) também é amostrada, estimada e prevista (predictTrack pode receber cfg com predictHorizon maior)
// - sensorStatus(cfg, state, positions) -> [{pos, range, jammed}] : jammed = há interferidor (aliens.json `jam`) com a sombra nesse raio;
//     sensor sob interferência não coleta amostras (as antigas valem; o ruído do estimador não muda)
// - estimateAlien(cfg, state, alienId) -> {observable, est, tStart}|null : null se amostras < minSamples
// - predictTrack(cfg, state, alienId) -> [{dt, pos, prob, planet}]|null : trajetória prevista; prob = P(|w|<eps);
//     planet = id do planeta vivo que estará naquele ponto naquele instante (só com prob >= LIKELY), ou null
// - threatWindows(track, minProb) -> [{from, to, peak}] : janelas contíguas com prob >= minProb

import { SHADOW_C, shadow } from '../core/projection.js';
import { estimateInitial, materializationProbability } from '../core/estimator.js';
import { decayRotation } from '../core/rotation.js';
import { vecNorm, matMul, matVec, transpose } from '../core/linalg.js';
import { gauss } from '../core/rng.js';
import { defensePos, planetHit } from './system.js';
import { fleetSensors } from './fleet.js';

const BULK = 0.6; // fração do raio 4D ocupada pelo grosso do corpo
const LIKELY = 0.5; // a partir daqui a aparição conta como provável

const findAlien = (state, id) => state.aliens.find((a) => a.id === id) ?? (state.mother?.id === id ? state.mother : undefined);

const observatories = (cfg, state) => [
  ...state.defenses.filter((d) => d.kind === 'observatorio').map((d) => ({ pos: defensePos(cfg, d, state.t), range: cfg.defenses.observatorio.range })),
  ...fleetSensors(cfg, state, state.t), // sondas da frota: sensores móveis
];

const dist3 = (a, b) => vecNorm(a.map((v, i) => v - b[i]));

export function sensorStatus(cfg, state, positions) {
  const jammers = state.aliens.filter((a) => cfg.aliens[a.type].jam && positions[a.id]).map((a) => ({ pos: shadow(positions[a.id]), jam: cfg.aliens[a.type].jam }));
  return observatories(cfg, state).map((s) => ({ ...s, jammed: jammers.some((j) => dist3(j.pos, s.pos) <= j.jam) }));
}

export function recordSamples(cfg, state, positions, rng) {
  const obs = { ...state.obs };
  const sensors = sensorStatus(cfg, state, positions).filter((s) => !s.jammed);
  if (sensors.length === 0) return obs;
  const { noiseSigma, observeWindow } = cfg.balance;
  for (const alien of state.aliens) {
    const y = shadow(positions[alien.id]);
    if (!sensors.some((s) => dist3(y, s.pos) <= s.range)) continue;
    const noisy = y.map((v) => v + noiseSigma * gauss(rng));
    obs[alien.id] = [...(obs[alien.id] ?? []), { t: state.t, y: noisy }].slice(-observeWindow);
  }
  return obs;
}

export function estimateAlien(cfg, state, alienId) {
  const samples = state.obs[alienId];
  const alien = findAlien(state, alienId);
  if (!alien || !samples || samples.length < cfg.balance.minSamples) return null;
  const spec = cfg.aliens[alien.type];
  const tStart = samples[0].t;
  const est = estimateInitial({
    A: spec.A,
    C: SHADOW_C,
    gamma: spec.gamma,
    times: samples.map((s) => s.t - tStart),
    ys: samples.map((s) => s.y),
    sigma: cfg.balance.noiseSigma,
  });
  return { observable: est.observable, est, tStart };
}

export function predictTrack(cfg, state, alienId) {
  const r = estimateAlien(cfg, state, alienId);
  if (!r || !r.observable) return null;
  const alien = findAlien(state, alienId);
  const spec = cfg.aliens[alien.type];
  const { predictHorizon, predictStep } = cfg.balance;
  const reach = spec.size * BULK; // |w_centro| < reach => uma parte grande do corpo cruza w=0 (só pontas finas passam disso)
  const track = [];
  // propagação incremental: 1 exponencial por passo fixo + produtos 4×4 (evita recalcular e^{At} em cada ponto)
  const stepM = decayRotation(spec.A, spec.gamma, predictStep);
  let M = decayRotation(spec.A, spec.gamma, state.t - r.tStart);
  let x = matVec(M, r.est.x0);
  for (let dt = 0; dt <= predictHorizon + 1e-9; dt += predictStep) {
    const wRow = [M[3]];
    const wVar = matMul(matMul(wRow, r.est.cov0), transpose(wRow))[0][0];
    const pos = x.slice(0, 3);
    const prob = materializationProbability(x, wVar, reach);
    track.push({ dt, pos, prob, planet: prob >= LIKELY ? planetHit(cfg, state, [{ pos, r: 0 }], state.t + dt) : null });
    M = matMul(stepM, M);
    x = matVec(stepM, x);
  }
  return track;
}

export function threatWindows(track, minProb = LIKELY) {
  const out = [];
  let cur = null;
  for (const p of track) {
    if (p.prob >= minProb) {
      cur = cur ? { ...cur, to: p.dt, peak: Math.max(cur.peak, p.prob) } : { from: p.dt, to: p.dt, peak: p.prob };
    } else if (cur) {
      out.push(cur);
      cur = null;
    }
  }
  return cur ? [...out, cur] : out;
}
