// CONTRATO DO MÓDULO: papéis dos inimigos — choque dos sabotadores com as defesas (textos dos papéis em data/roles.json)
// - isSaboteur(cfg, type) -> boolean : o tipo tem dano de choque (aliens.json `impact`)
// - runImpacts(cfg, defenses, aliens, contacts, t) -> {defenses, aliens, events} : cada sabotador materializado cuja seção toca uma
//     defesa (≤ balance.defenseRadius) explode: some (sem recompensa) e causa `impact` à defesa mais próxima. Escudos em órbita do
//     mesmo pai absorvem antes. Defesa com hp <= 0 é destruída.
//     contacts = {[alienId]: Contato} (game/contact.js; ausente = invisível); defense.hp ausente = cheia (defenses.json `hp`)
//     events: {kind:'impact', at, defenseKind, destroyed}

import { contactDist } from './contact.js';
import { absorbDamage } from './defenses.js';
import { defensePos } from './system.js';

export const isSaboteur = (cfg, type) => (cfg.aliens[type]?.impact ?? 0) > 0;

function nearestDefense(cfg, defenses, contact, t) {
  let best = null;
  let bestDist = cfg.balance.defenseRadius;
  for (const d of defenses) {
    const pos = defensePos(cfg, d, t);
    const dist = contactDist(contact, pos);
    if (dist <= bestDist) {
      best = { d, pos };
      bestDist = dist;
    }
  }
  return best;
}

function hitDefense(cfg, defenses, target, damage) {
  const parent = target.orbit?.parent ?? cfg.system.earthId;
  const shielded = absorbDamage(cfg, defenses, damage, 0, parent);
  const hp = (target.hp ?? cfg.defenses[target.kind].hp) - shielded.leftover;
  const next = shielded.defenses.flatMap((d) => (d.id !== target.id ? [d] : hp > 0 ? [{ ...d, hp }] : []));
  return { defenses: next, destroyed: hp <= 0 };
}

export function runImpacts(cfg, defenses, aliens, contacts, t) {
  let left = defenses;
  const alive = [];
  const events = [];
  for (const a of aliens) {
    const contact = isSaboteur(cfg, a.type) ? contacts[a.id] : null;
    const hit = contact ? nearestDefense(cfg, left, contact, t) : null;
    if (!hit) {
      alive.push(a);
      continue;
    }
    const r = hitDefense(cfg, left, hit.d, cfg.aliens[a.type].impact);
    left = r.defenses;
    events.push({ kind: 'impact', at: hit.pos, defenseKind: hit.d.kind, destroyed: r.destroyed });
  }
  return { defenses: left, aliens: alive, events };
}
