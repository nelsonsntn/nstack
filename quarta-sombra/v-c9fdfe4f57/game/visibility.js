// CONTRATO DO MÓDULO: o que o jogador enxerga — só a seção w=0; fora dela o corpo 4D é totalmente invisível (pura)
// - visibleSections(cfg, state, t) -> {[id]: Contato} (game/contact.js) : fatias dos aliens e da nave-mãe que cruzam w=0 em t (ausente = invisível)
// - knownAliens(state, sections, tracks) -> number : aliens visíveis agora ou previstos pelo Observatório (sem a nave-mãe);
//     é a contagem que a tela pode mostrar sem revelar os invisíveis

import { bodyAt, bodyContact, mayTouch } from './body.js';
import { alienPos } from './aliens.js';

export function visibleSections(cfg, state, t) {
  const out = {};
  for (const a of [...state.aliens, ...(state.mother ? [state.mother] : [])]) {
    const w = alienPos(cfg, a, t)[3];
    if (!mayTouch(cfg, a.type, w, w)) continue;
    const contact = bodyContact(bodyAt(cfg, a, t));
    if (contact) out[a.id] = contact;
  }
  return out;
}

export const knownAliens = (state, sections, tracks) => state.aliens.filter((a) => sections[a.id] || tracks[a.id]).length;
