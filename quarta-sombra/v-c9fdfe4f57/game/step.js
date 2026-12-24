// CONTRATO DO MÓDULO: passo de simulação puro e determinístico (tempo real com pausa = simplesmente não chamar step)
// - step(cfg, state, dt, rng) -> state : avança dt; spawns, movimento 4D, materialização, defesas, dano à Terra
//     Materializado: hiperplano w=0 cruza o corpo 4D (game/body.js), checado com o varrido do passo (anti-tunelamento)
//     Alvo = pedaço visível mais próximo de quem atira; dano ao planeta (dps*dt) tocado por algum pedaço (game/system.js planetHit);
//     escudos orbitais absorvem por planeta; renda de créditos por planeta vivo; derrota = Terra destruída
//     Com cfg.mothership: a nave-mãe (state.mother) materializada é atacada pela frota (game/fleet.js); vitória = HP da nave 0 (ondas só
//     pressionam, não encerram); o Observatório também amostra a nave (id 0)
//     Sabotadores chocam-se com defesas (game/roles.js); alien com |x| (4D) < raio do Sol some, sem recompensa nem abate
// - alienPositions(cfg, state, t) -> {[id]: Vec4} : centros 4D em t (Observatório/testes)
// - o que o jogador vê sai de game/visibility.js (só a seção w=0)

import { spawnAlien, alienPos } from './aliens.js';
import { bodyAt, bodyTouches, bodyContact, mayTouch } from './body.js';
import { pointContact } from './contact.js';
import { runImpacts } from './roles.js';
import { runDefenses, absorbDamage } from './defenses.js';
import { recordSamples } from './observatory.js';
import { shadow } from '../core/projection.js';
import { planetHit } from './system.js';
import { motherContact } from './mothership.js';
import { runFleet } from './fleet.js';

export const alienPositions = (cfg, state, t) => Object.fromEntries(state.aliens.map((a) => [a.id, alienPos(cfg, a, t)]));

function spawnDue(cfg, state, t1, rng) {
  let { nextSpawn, nextId } = state;
  const born = [];
  while (nextSpawn < cfg.schedule.length && cfg.schedule[nextSpawn].t <= t1) {
    const entry = cfg.schedule[nextSpawn];
    born.push(spawnAlien(cfg, entry.type, nextId++, entry.t, rng, entry, state.defenses));
    nextSpawn++;
  }
  return { nextSpawn, nextId, aliens: [...state.aliens, ...born] };
}

// γ > 0 puxa todo alien para o Sol; quem chega lá some (na Terra legada, sem Sol, nada muda)
const fellIntoSun = (cfg, x) => Math.hypot(...x) < cfg.system.sun.radius;

export function step(cfg, state, dt, rng) {
  if (state.status !== 'playing') return state;
  const t1 = state.t + dt;
  const sp = spawnDue(cfg, state, t1, rng);
  const cur = { ...state, aliens: sp.aliens };
  const next = alienPositions(cfg, cur, t1);
  const contacts = {};
  const dmgByPlanet = {};
  for (const a of cur.aliens) {
    const t0 = Math.max(state.t, a.spawnT);
    if (!mayTouch(cfg, a.type, alienPos(cfg, a, t0)[3], next[a.id][3])) continue;
    const prevBody = bodyAt(cfg, a, t0);
    const nextBody = bodyAt(cfg, a, t1);
    if (!bodyTouches(prevBody, nextBody)) continue;
    const contact = bodyContact(nextBody);
    contacts[a.id] = contact ?? pointContact(shadow(next[a.id]));
    const hit = planetHit(cfg, state, contacts[a.id].parts, t1);
    if (hit) dmgByPlanet[hit] = (dmgByPlanet[hit] ?? 0) + cfg.aliens[a.type].dps * dt;
  }
  const sampleAcc = state.sampleAcc + dt;
  const sampling = sampleAcc >= cfg.balance.sampleInterval;
  const mother = state.mother;
  const motherPos = mother ? { [mother.id]: alienPos(cfg, mother, t1) } : {};
  const obs = sampling ? recordSamples(cfg, { ...cur, t: t1, aliens: mother ? [...cur.aliens, mother] : cur.aliens }, { ...next, ...motherPos }, rng) : state.obs;
  const raid = mother && mother.hp > 0 ? runFleet(cfg, state, dt, motherContact(cfg, mother, t1), t1) : { fleet: state.fleet, motherDamage: 0, events: [] };
  const motherNext = mother ? { ...mother, hp: Math.max(0, mother.hp - raid.motherDamage) } : mother;

  const def = runDefenses(cfg, cur, dt, contacts, t1);
  const reward = def.killed.reduce((s2, a) => s2 + cfg.aliens[a.type].reward, 0);
  const impacts = runImpacts(cfg, def.defenses, def.aliens, contacts, t1);
  const aliens = impacts.aliens.filter((a) => !fellIntoSun(cfg, next[a.id]));
  let defenses = absorbDamage(cfg, impacts.defenses, 0, dt).defenses; // regeneração dos escudos (uma vez por passo)
  const planets = state.planets.map((p) => {
    if (!p.alive) return p;
    const shield = absorbDamage(cfg, defenses, dmgByPlanet[p.id] ?? 0, 0, p.id);
    defenses = shield.defenses;
    const hp = Math.max(0, p.hp - shield.leftover);
    return { ...p, hp, alive: hp > 0 };
  });
  const income = cfg.system.planets.reduce((s2, p) => s2 + (state.planets.find((q) => q.id === p.id).alive ? p.income : 0), 0) * dt;
  defenses = defenses.filter((d) => !d.orbit || planets.find((p) => p.id === d.orbit.parent)?.alive !== false);
  const earthHp = planets.find((p) => p.id === cfg.system.earthId).hp;
  const aliveIds = new Set([...aliens.map((a) => a.id), ...(mother ? [mother.id] : [])]);
  const prunedObs = Object.fromEntries(Object.entries(obs).filter(([id]) => aliveIds.has(Number(id))));
  const done = mother ? motherNext.hp <= 0 : sp.nextSpawn >= cfg.schedule.length && aliens.length === 0;
  return {
    ...cur,
    t: t1,
    earthHp,
    planets,
    credits: state.credits + reward + income,
    kills: state.kills + def.killed.length,
    aliens,
    defenses,
    obs: prunedObs,
    nextSpawn: sp.nextSpawn,
    nextId: sp.nextId,
    sampleAcc: sampling ? 0 : sampleAcc,
    events: [...def.events, ...impacts.events, ...raid.events],
    fleet: raid.fleet,
    mother: motherNext,
    status: earthHp <= 0 ? 'lost' : done ? 'won' : 'playing',
  };
}
