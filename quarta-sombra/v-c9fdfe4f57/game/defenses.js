// CONTRATO DO MÓDULO: defesas 3D — posicionamento, tiro das torres e minas de pulso (só atingem aliens materializados)
// - placeDefense(cfg, state, kind, where) -> {state, error?} : valida crédito e tipo; where = Vec3 (posição fixa, legado/testes:
//     longe do Sol e dos planetas) ou {parent:'sol'|planetId, r, phase, tilt?} (órbita; r dentro de defenseBounds, pai vivo)
//     defesa criada: {id, kind, orbit|pos, cooldown, hp (defenses.json), charge?}; o hp só cai por sabotadores (game/roles.js)
// - absorbDamage(cfg, defenses, damage, dt, planetId?) -> {defenses, leftover} : escudos regeneram (regen*dt) e absorvem dano
//     antes da vida; com planetId só os escudos que orbitam esse planeta (sem orbit = protege a Terra); sem planetId, todos
//     (compat). Escudo = {charge} até spec.capacity
// - runDefenses(cfg, state, dt, contacts, t?) -> {defenses, aliens, events, killed} : torres/minas contra aliens em `contacts`
//     contacts = {[alienId]: Contato}, alvo = pedaço visível mais próximo; t = instante (padrão state.t) para posições orbitais;
//     aplica dano, cooldowns e remove minas usadas

import { contactDist, contactNearest, contactWithin } from './contact.js';
import { vecNorm } from '../core/linalg.js';
import { planetsAt, defensePos, defenseBounds, isParentAlive } from './system.js';

const MIN_CLEARANCE = 0.5;

function validateWhere(cfg, state, where) {
  if (Array.isArray(where)) {
    if (vecNorm(where) < cfg.system.sun.radius + MIN_CLEARANCE) return 'muito perto do Sol';
    const near = cfg.system.planets.some((p) => {
      const c = planetsAt(cfg, state.t)[p.id];
      return vecNorm(where.map((v, i) => v - c[i])) < p.radius + MIN_CLEARANCE;
    });
    return near ? 'muito perto de um planeta' : null;
  }
  const bounds = defenseBounds(cfg, where?.parent);
  if (!bounds) return 'órbita inválida';
  if (!isParentAlive(state, where.parent)) return 'planeta destruído';
  if (!(where.r >= bounds.min && where.r <= bounds.max)) return 'raio orbital fora do limite';
  return null;
}

export function placeDefense(cfg, state, kind, where) {
  const spec = cfg.defenses[kind];
  if (!spec) return { state, error: 'tipo inválido' };
  if (state.status !== 'playing') return { state, error: 'jogo encerrado' };
  if (state.credits < spec.cost) return { state, error: 'créditos insuficientes' };
  const error = validateWhere(cfg, state, where);
  if (error) return { state, error };
  const where2 = Array.isArray(where) ? { pos: [...where] } : { orbit: { tilt: 0, ...where } };
  const defense = { id: state.nextId, kind, ...where2, cooldown: 0, hp: spec.hp, ...(kind === 'escudo' ? { charge: spec.capacity } : {}) };
  return { state: { ...state, credits: state.credits - spec.cost, nextId: state.nextId + 1, defenses: [...state.defenses, defense] } };
}

function nearest(cands, from) {
  const ranked = cands.map((c) => ({ c, d: contactDist(c.contact, from) }));
  return ranked.reduce((best, r) => (!best || r.d < best.d ? r : best), null)?.c ?? null;
}

export function runDefenses(cfg, state, dt, contacts, t = state.t) {
  const hp = Object.fromEntries(state.aliens.map((a) => [a.id, a.hp]));
  const events = [];
  const keep = [];
  for (const d0 of state.defenses) {
    const d = d0.orbit ? { ...d0, pos: defensePos(cfg, d0, t) } : d0;
    const spec = cfg.defenses[d.kind];
    const targets = state.aliens.filter((a) => contacts[a.id] && hp[a.id] > 0).map((a) => ({ id: a.id, contact: contacts[a.id] }));
    if (d.kind === 'torre') {
      const cooldown = Math.max(0, d.cooldown - dt);
      const inRange = targets.filter((t) => contactWithin(t.contact, d.pos, spec.range));
      const target = cooldown === 0 ? nearest(inRange, d.pos) : null;
      if (target) {
        hp[target.id] -= spec.damage;
        events.push({ kind: 'shot', from: d.pos, to: contactNearest(target.contact, d.pos) });
        keep.push({ ...d, cooldown: spec.cooldown });
      } else keep.push({ ...d, cooldown });
    } else if (d.kind === 'mina') {
      const hit = targets.filter((t) => contactWithin(t.contact, d.pos, spec.radius));
      if (hit.length === 0) keep.push(d);
      else {
        hit.forEach((t) => (hp[t.id] -= spec.damage));
        events.push({ kind: 'pulse', at: d.pos, radius: spec.radius });
      }
    } else keep.push(d);
  }
  const keepClean = keep.map((k) => (k.orbit ? (({ pos, ...rest }) => rest)(k) : k));
  const aliens = state.aliens.map((a) => ({ ...a, hp: hp[a.id] }));
  const killed = aliens.filter((a) => a.hp <= 0);
  return { defenses: keepClean, aliens: aliens.filter((a) => a.hp > 0), events, killed };
}

const shieldTarget = (cfg, d) => d.orbit?.parent ?? cfg.system.earthId;

export function absorbDamage(cfg, defenses, damage, dt, planetId = null) {
  let left = damage;
  const out = defenses.map((d) => {
    if (d.kind !== 'escudo') return d;
    const { capacity, regen } = cfg.defenses.escudo;
    const charge = Math.min(capacity, d.charge + regen * dt);
    const applies = planetId === null || shieldTarget(cfg, d) === planetId;
    const take = applies ? Math.min(charge, left) : 0;
    left -= take;
    return { ...d, charge: charge - take };
  });
  return { defenses: out, leftover: left };
}
