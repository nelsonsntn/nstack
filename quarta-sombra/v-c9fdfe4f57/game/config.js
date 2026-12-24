// CONTRATO DO MÓDULO: carrega data/*.json e deriva a configuração imutável do jogo
// - buildConfig({aliens, defenses, waves, balance, system?}) -> cfg : cfg.system = {sun, planets[{id,r,omega,phase,tilt,hp,income,radius,earth}], earthId,
//     defenseK, defenseMaxPlanet, defenseMaxSun, defenseClearance}; sem `system`: legado = só a Terra parada na origem (raio earthRadius, hp earthHp)
//    cfg.aliens[tipo].A (órbita) e .spinA (rotação própria do corpo), ambas antissimétricas 4×4,
//     cfg.schedule = [{t, type, wave, dir, target, flight}] ordenado por tempo de spawn; rota fixa por onda: dir (legado, vetor 4D) ou
//     target (planeta-alvo) + flight (tempo de voo), determinísticos pela posição da onda;
//     spawn (opcional, waves.json: força 'routes'|'random' naquela onda no modo mixed);
//     determinística (seed pela posição da onda); usada pelos modos balance.spawnMode = 'routes' | 'hybrid', cfg.defenses, cfg.balance
//     cfg.mothership (opcional) = {hp, dps, range, a, b, ...} e cfg.aliens.mae (espec 4D da nave, γ=0, rates=[0,0,Ω1,Ω2,0,0]); com nave o objetivo é
//     destruí-la e o cronograma repete as ondas (balance.waveCycles ciclos de balance.waveCycleLength s, +waveGrowth de contagem por ciclo);
//     cfg.demons = esqueletos 4D (data/demons.json `demonios`), escolhidos por `demon` em cada alien e na nave-mãe
//     cfg.fleet = tipos de unidade da frota (data/fleet.json)
// - DEFAULT_CONFIG : cfg construída a partir dos JSON em data/

import { skewFromRates } from '../core/rotation.js';
import { makeRng, gauss } from '../core/rng.js';
import { vecNorm } from '../core/linalg.js';
import { omegaKepler } from '../core/orbit.js';
import aliensJson from '../data/aliens.json' with { type: 'json' };
import defensesJson from '../data/defenses.json' with { type: 'json' };
import wavesJson from '../data/waves.json' with { type: 'json' };
import balanceJson from '../data/balance.json' with { type: 'json' };
import systemJson from '../data/system.json' with { type: 'json' };
import mothershipJson from '../data/mothership.json' with { type: 'json' };
import demonsJson from '../data/demons.json' with { type: 'json' };
import fleetJson from '../data/fleet.json' with { type: 'json' };

const ROUTE_SEED = 7919;

// rota fixa da onda: direção unitária em S³, determinística pelo índice da onda
function routeDir(wave) {
  const rng = makeRng(ROUTE_SEED * (wave + 1));
  const g = [gauss(rng), gauss(rng), gauss(rng), gauss(rng)];
  const n = vecNorm(g);
  return g.map((v) => v / n);
}

function buildSystem(system, balance) {
  if (!system) {
    const earth = { id: 'terra', label: 'Terra', r: 0, omega: 0, phase: 0, tilt: 0, hp: balance.earthHp, income: 0, radius: balance.earthRadius, earth: true };
    return { legacy: true, kepler: 0, flightMin: 6, flightMax: 22, maxStart: 36, defenseK: 1.6, defenseMaxPlanet: 3.5, defenseMaxSun: 15, defenseClearance: 0.5, sun: { label: 'Sol', radius: 0 }, planets: [earth], earthId: 'terra' };
  }
  const planets = system.planets.map((p) => ({ tilt: 0, ...p, omega: omegaKepler(system.kepler, p.r) }));
  return { ...system, planets, earthId: planets.find((p) => p.earth).id };
}

const motherSpec = (m) => ({ label: m.label, hp: m.hp, gamma: 0, rates: [0, 0, m.omega1, m.omega2, 0, 0], dps: 0, reward: 0, demon: m.demon, size: m.size, spin: m.spin });

// repete as ondas (ciclos extras com mais aliens) para manter pressão enquanto a nave-mãe não cai
function cycleWaves(waves, balance) {
  const { waveCycles = 1, waveCycleLength = 190, waveGrowth = 0.3 } = balance;
  return Array.from({ length: waveCycles }, (_, k) => waves.map((w) => ({ ...w, t: w.t + k * waveCycleLength, count: Math.round(w.count * (1 + waveGrowth * k)) }))).flat();
}

export function buildConfig({ aliens, defenses, waves, balance, system, mothership, fleet, demons = demonsJson.demonios }) {
  const all = mothership ? { ...aliens, mae: motherSpec(mothership) } : aliens;
  const withA = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...v, A: skewFromRates(v.rates), spinA: skewFromRates(v.spin) }]));
  const schedule = (mothership ? cycleWaves(waves, balance) : waves)
    .flatMap((w, wave) => {
      const dir = routeDir(wave);
      const rr = makeRng(ROUTE_SEED * (wave + 101));
      const flight = system ? system.flightMin + rr() * (system.flightMax - system.flightMin) : 0;
      const target = system ? system.planets[Math.floor(rr() * system.planets.length)].id : null;
      return Array.from({ length: w.count }, (_, i) => ({ t: w.t + i * w.every, type: w.type, wave, dir, target, flight, ...(w.spawn && { spawn: w.spawn }) }));
    })
    .sort((a, b) => a.t - b.t);
  return { aliens: withA, defenses, balance, schedule, system: buildSystem(system, balance), mothership, fleet: fleet ?? {}, demons };
}

export const DEFAULT_CONFIG = buildConfig({ aliens: aliensJson, defenses: defensesJson, waves: wavesJson, balance: balanceJson, system: systemJson, mothership: mothershipJson, fleet: fleetJson });
