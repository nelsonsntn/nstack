// CONTRATO DO MÓDULO: estado inicial do jogo (estrutura de dados simples e imutável por convenção)
// - createState(cfg) -> state : {t, status, earthHp (atalho: hp da Terra), planets [{id, hp, alive}], credits, aliens, defenses, obs, nextId, nextSpawn, events, kills}
//     status: 'playing' | 'won' | 'lost'; obs: {[alienId]: [{t, y}]}; nextSpawn: índice em cfg.schedule
//     fleet: [{id, kind, hp, fuel, status:'docked'|'flying'|'holding', base, from, dest, tDepart, dealt, pace}] (game/fleet.js);
//     mother: pseudo-alien da nave-mãe {id:0,type:'mae',x0,hp} ou null sem cfg.mothership (game/mothership.js)

import { createMother } from './mothership.js';

export function createState(cfg) {
  return {
    t: 0,
    status: 'playing',
    earthHp: cfg.system.planets.find((p) => p.earth).hp,
    planets: cfg.system.planets.map((p) => ({ id: p.id, hp: p.hp, alive: true })),
    credits: cfg.balance.startCredits,
    aliens: [],
    defenses: [],
    obs: {},
    nextId: 1,
    nextSpawn: 0,
    sampleAcc: 0,
    events: [],
    kills: 0,
    fleet: [],
    mother: cfg.mothership ? createMother(cfg) : null,
  };
}
