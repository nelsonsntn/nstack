// CONTRATO DO MÓDULO: nave-mãe alienígena — corpo 4D que só é atingível quando sua seção em w=0 não é vazia
// - createMother(cfg) -> mother : pseudo-alien {id:0, type:'mae', spawnT:0, x0:[a,b,0,0], hp}; órbita fechada x(t)=e^{At}x0 (γ=0),
//     A comutante com rotações nos planos (x,w) e (y,z): materializa-se perto de Ω1·t=kπ no ponto (±a, b·cosΩ2t, -b·sinΩ2t) (A[0][3]=Ω1, A[1][2]=Ω2)
// - motherBody(cfg, mother, t) -> poly : corpo 4D no instante t (reusa game/body.js)
// - motherContact(cfg, mother, t) -> {pos, points}|null : seção w=0 em t (null = invisível/intangível)
// - motherWindows(cfg, mother, t0, horizon, step?) -> [{from, to, pos}] : janelas de materialização (verdade-terreno por varredura;
//     pos = centróide da seção no meio da janela) — para testes, bots e calibração; o jogador prevê pelo Observatório
// - MOTHER_ID : id reservado (0) usado nas amostras do Observatório

import { bodyAt, bodyContact } from './body.js';

export const MOTHER_ID = 0;

export const createMother = (cfg) => ({ id: MOTHER_ID, type: 'mae', spawnT: 0, x0: [cfg.mothership.a, cfg.mothership.b, 0, 0], hp: cfg.mothership.hp });

export const motherBody = (cfg, mother, t) => bodyAt(cfg, mother, t);

export const motherContact = (cfg, mother, t) => bodyContact(motherBody(cfg, mother, t));

export function motherWindows(cfg, mother, t0, horizon, step = 0.05) {
  const out = [];
  let cur = null;
  for (let t = t0; t <= t0 + horizon + 1e-9; t += step) {
    const c = motherContact(cfg, mother, t);
    if (c) cur = cur ? { ...cur, to: t, mid: [...cur.mid, c.pos] } : { from: t, to: t, mid: [c.pos] };
    else if (cur) {
      out.push(cur);
      cur = null;
    }
  }
  if (cur) out.push(cur);
  return out.map(({ from, to, mid }) => ({ from, to, pos: mid[Math.floor(mid.length / 2)] }));
}
