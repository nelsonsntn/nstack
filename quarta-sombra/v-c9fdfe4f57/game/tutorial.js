// CONTRATO DO MÓDULO: dicas de tutorial acionadas pelo estado (puro; textos vivem em data/tutorial.json)
// - nextHint(cfg, state, shown) -> string|null : id da próxima dica ainda não exibida, ou null
//     ordem de prioridade: a de HINTS (construir vem primeiro: o primeiro dano chega por volta dos 9 s)
// - isHintDone(state, id) -> boolean : o jogador já fez o que a dica pede (pode sair da tela antes do tempo)
// - HINT_IDS : ids existentes, na ordem
//     shown: Set de ids já exibidos

import { bodyAt, bodyTouches } from './body.js';

const HINTS = [
  ['defesa', (c, s) => s.defenses.length === 0],
  ['invisivel', () => true],
  ['sistema', (c, s) => s.t >= 2],
  ['observatorio', (c, s) => s.defenses.length > 0 && !s.defenses.some((d) => d.kind === 'observatorio')],
  ['materializa', (c, s) => s.aliens.some((a) => { const body = bodyAt(c, a, s.t); return bodyTouches(body, body); })],
  ['sombrio', (c, s) => s.aliens.some((a) => a.type === 'sombrio')],
  ['sabotador', (c, s) => s.defenses.length > 0 && s.aliens.some((a) => c.aliens[a.type].role === 'sabotador')],
  ['escudo', (c, s) => s.earthHp < 85 && !s.defenses.some((d) => d.kind === 'escudo')],
  ['pausa', (c, s) => s.t >= 30],
  ['nave-mae', (c, s) => !!s.mother && s.t >= 45],
  ['frota', (c, s) => !!s.mother && s.t >= 60 && s.fleet.length === 0],
  ['sonda', (c, s) => !!s.mother && s.t >= 50 && s.fleet.length > 0 && !s.fleet.some((u) => u.kind === 'sonda') && !s.defenses.some((d) => d.kind === 'observatorio')],
  ['recolher', (c, s) => s.fleet.some((u) => u.status === 'holding' && c.fleet[u.kind].sensor && u.fuel < 25)],
];

export const HINT_IDS = HINTS.map(([id]) => id);

const DONE = {
  defesa: (s) => s.defenses.length > 0,
  observatorio: (s) => s.defenses.some((d) => d.kind === 'observatorio'),
  frota: (s) => s.fleet.length > 0,
};

export const isHintDone = (state, id) => !!DONE[id]?.(state);

export function nextHint(cfg, state, shown) {
  const hit = HINTS.find(([id, cond]) => !shown.has(id) && cond(cfg, state));
  return hit ? hit[0] : null;
}
