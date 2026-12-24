// CONTRATO DO MÓDULO: frota 3D no hiperplano w=0 — construção, envio, voo em linha reta, combate contra a nave-mãe
// - buildUnit(cfg, state, kind, planetId) -> {state, error?} : custo em créditos; planeta vivo; unidade nasce 'docked' (acompanha o planeta)
//     e só fica pronta em tReady = t + buildTime (isReady)
// - isReady(u, t) -> boolean : construção concluída
// - sendUnits(cfg, state, ids, dest) -> {state, error?} : cada unidade PRONTA parte da posição atual para dest (Vec3) em linha reta
//     naves de combate enviadas juntas chegam juntas: u.pace = velocidade da ida, no ritmo da mais demorada (volta: velocidade própria)
// - squadETA(cfg, units, dest, t) -> s|null : tempo de voo do esquadrão (só naves de combate que podem partir em t)
//     ao chegar ficam em 'holding'. Naves de combate: `fuel` = segundos de espera no alvo (só gasta lá); ao acabar, voltam sozinhas (dock:true)
//     e só aceitam novo destino na base (canSend). Sondas: `fuel` gasta sempre que estão fora, e acabar significa perder a nave
// - canHover(cfg, u) -> boolean : sonda (tipos com `sensor`), que fica no posto e pode ser redirecionada em voo ; canSend(cfg, u, t) -> boolean : aceita destino agora
// - recallUnits(cfg, state, ids) -> {state, error?} : unidades fora da base voam ao ponto de interceptação do planeta-base
//     (planetPos(base, t+ETA), ponto fixo; base destruída = a Terra); ao chegar viram 'docked' e recarregam o combustível
// - fleetSensors(cfg, state, t) -> [{pos, range}] : unidades prontas com `sensor` (sondas) — o Observatório as usa como sensores móveis
// - unitPos(cfg, unit, t) -> Vec3 : posição pura no instante t (docked = posição do planeta; senão linha reta limitada ao destino)
// - unitETA(cfg, unit, dest, t) -> number : tempo de voo de unit até dest a partir da posição em t
// - runFleet(cfg, state, dt, contact, t1) -> {fleet, motherDamage, events} : move, gasta combustível e aciona a volta; com a nave
//     materializada (contact, game/contact.js) as unidades a ≤ range da seção causam dps·dt e a nave revida mother.dps·dt na mais próxima (empate: a mais resistente) a
//     ≤ mothership.range; remove mortas/sem combustível (events {kind:'unit-lost', id, reason, dealt};
//     {kind:'pass', id, dealt} ao fim de um ataque, quando acopla ou é perdida; u.dealt = dano desta saída; `kind` distingue de 'shot'/'pulse' das defesas)

import { contactDist } from './contact.js';
import { planetPos } from './system.js';

const sub = (a, b) => a.map((v, i) => v - b[i]);
const norm = (v) => Math.hypot(...v);

export function unitPos(cfg, u, t) {
  if (u.status === 'docked') return planetPos(cfg, u.base, t);
  const d = sub(u.dest, u.from);
  const len = norm(d);
  const frac = len < 1e-9 ? 1 : Math.min(1, ((u.pace ?? cfg.fleet[u.kind].speed) * Math.max(0, t - u.tDepart)) / len);
  return u.from.map((v, i) => v + d[i] * frac);
}

export const unitETA = (cfg, u, dest, t) => norm(sub(dest, unitPos(cfg, u, t))) / cfg.fleet[u.kind].speed;

export function buildUnit(cfg, state, kind, planetId) {
  const spec = cfg.fleet[kind];
  if (!spec) return { state, error: 'tipo inválido' };
  if (state.status !== 'playing') return { state, error: 'jogo encerrado' };
  if (!state.planets.find((p) => p.id === planetId && p.alive)) return { state, error: 'planeta inválido ou destruído' };
  if (state.credits < spec.cost) return { state, error: 'créditos insuficientes' };
  const unit = { id: state.nextId, kind, hp: spec.hp, fuel: spec.fuel, status: 'docked', base: planetId, from: null, dest: null, tDepart: 0, tReady: state.t + (spec.buildTime ?? 0), dock: false };
  return { state: { ...state, credits: state.credits - spec.cost, nextId: state.nextId + 1, fleet: [...state.fleet, unit] } };
}

export const isReady = (u, t) => t >= (u.tReady ?? 0) - 1e-9;

export const canHover = (cfg, u) => !!cfg.fleet[u.kind].sensor;

export const canSend = (cfg, u, t) => isReady(u, t) && (canHover(cfg, u) || u.status === 'docked');

export function squadETA(cfg, units, dest, t) {
  const etas = units.filter((u) => !canHover(cfg, u) && canSend(cfg, u, t)).map((u) => unitETA(cfg, u, dest, t));
  return etas.length ? Math.max(...etas) : null;
}

export function sendUnits(cfg, state, ids, dest) {
  if (!Array.isArray(dest) || dest.length !== 3 || dest.some((v) => !Number.isFinite(v))) return { state, error: 'destino inválido' };
  const chosen = new Set(ids);
  const mine = state.fleet.filter((u) => chosen.has(u.id));
  if (mine.length === 0) return { state, error: 'nenhuma unidade' };
  if (!mine.some((u) => isReady(u, state.t))) return { state, error: 'unidades ainda em construção' };
  if (!mine.some((u) => canSend(cfg, u, state.t))) return { state, error: 'as naves já estão em voo e só aceitam nova ordem na base (R recolhe)' };
  const go = (u) => chosen.has(u.id) && canSend(cfg, u, state.t);
  const eta = squadETA(cfg, mine, dest, state.t);
  const launch = (u) => {
    const from = unitPos(cfg, u, state.t);
    const pace = canHover(cfg, u) || eta < 1e-9 ? null : norm(sub(dest, from)) / eta;
    return { ...u, from, dest: [...dest], tDepart: state.t, status: 'flying', dock: false, dealt: 0, pace };
  };
  const fleet = state.fleet.map((u) => (go(u) ? launch(u) : u));
  return { state: { ...state, fleet } };
}

const INTERCEPT_ITERS = 4;

// ponto onde a unidade (de p0 a velocidade v) encontra o planeta-base em órbita: ponto fixo dest = planeta(t + |dest-p0|/v)
function interceptPoint(cfg, base, p0, speed, t) {
  let dest = planetPos(cfg, base, t);
  for (let i = 0; i < INTERCEPT_ITERS; i++) dest = planetPos(cfg, base, t + norm(sub(dest, p0)) / speed);
  return dest;
}

function headHome(cfg, state, u, t) {
  const p0 = unitPos(cfg, u, t);
  const base = state.planets.find((p) => p.id === u.base)?.alive === false ? cfg.system.earthId : u.base;
  return { ...u, base, from: p0, dest: interceptPoint(cfg, base, p0, cfg.fleet[u.kind].speed, t), tDepart: t, status: 'flying', dock: true, pace: null };
}

export function recallUnits(cfg, state, ids) {
  const chosen = new Set(ids);
  const away = state.fleet.filter((u) => chosen.has(u.id) && u.status !== 'docked');
  if (away.length === 0) return { state, error: 'nenhuma unidade fora da base' };
  const fleet = state.fleet.map((u) => (chosen.has(u.id) && u.status !== 'docked' ? headHome(cfg, state, u, state.t) : u));
  return { state: { ...state, fleet } };
}

export const fleetSensors = (cfg, state, t) =>
  (state.fleet ?? []).filter((u) => cfg.fleet[u.kind]?.sensor && isReady(u, t)).map((u) => ({ pos: unitPos(cfg, u, t), range: cfg.fleet[u.kind].sensor }));

// um passo de voo: {u, p, done?} (p = posição fora da base, ou null; done = acabou de acoplar)
function moveUnit(cfg, state, u, dt, t1) {
  if (u.status === 'docked') return { u, p: null };
  const p = unitPos(cfg, u, t1);
  const probe = canHover(cfg, u);
  const flown = probe || u.status === 'holding' ? { ...u, fuel: u.fuel - dt } : u;
  if (u.status === 'holding') return { u: !probe && flown.fuel <= 0 ? headHome(cfg, state, flown, t1) : flown, p };
  if (norm(sub(u.dest, p)) >= 1e-9) return { u: flown, p };
  if (u.dock) return { u: { ...u, fuel: cfg.fleet[u.kind].fuel, status: 'docked', dock: false, from: null, dest: null }, p: null, done: true };
  return { u: { ...flown, status: 'holding' }, p };
}

const TIE = 0.5; // naves em formação estão praticamente à mesma distância: o Escudeiro cobre as outras

function retaliationTarget(cfg, inReach) {
  if (inReach.length === 0) return null;
  const nearest = Math.min(...inReach.map(({ d }) => d));
  const front = inReach.filter(({ d }) => d <= nearest + TIE);
  return front.reduce((a, b) => (cfg.fleet[b.u.kind].hp > cfg.fleet[a.u.kind].hp ? b : a)).u.id;
}

export function runFleet(cfg, state, dt, contact, t1) {
  const m = cfg.mothership;
  const moved = state.fleet.map((u) => moveUnit(cfg, state, u, dt, t1));
  const dealt = {};
  let motherDamage = 0;
  const inReach = [];
  if (contact) {
    for (const { u, p } of moved) {
      if (!p) continue;
      const d = contactDist(contact, p);
      if (d <= cfg.fleet[u.kind].range) {
        dealt[u.id] = cfg.fleet[u.kind].dps * dt;
        motherDamage += dealt[u.id];
      }
      if (d <= m.range) inReach.push({ u, d });
    }
  }
  const target = retaliationTarget(cfg, inReach);
  const events = [];
  const fleet = [];
  for (const { u: flown, done } of moved) {
    const u = dealt[flown.id] ? { ...flown, dealt: (flown.dealt ?? 0) + dealt[flown.id] } : flown;
    if (done && !canHover(cfg, u)) events.push({ kind: 'pass', id: u.id, dealt: u.dealt ?? 0 });
    const hp = u.id === target ? u.hp - m.dps * dt : u.hp;
    const reason = hp <= 0 ? 'destruída' : canHover(cfg, u) && u.fuel <= 0 && u.status !== 'docked' ? 'sem combustível' : null;
    if (reason) events.push({ kind: 'unit-lost', id: u.id, reason, dealt: u.dealt ?? 0 });
    else fleet.push({ ...u, hp });
  }
  return { fleet, motherDamage, events };
}
