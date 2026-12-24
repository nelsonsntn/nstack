// CONTRATO DO MÓDULO: orquestração do navegador — loop de passo fixo, estado da tela e ações (sem regras de jogo)
// - (efeito) inicia o jogo ao carregar; expõe window.__game = {cfg, gfx, state} para depuração/testes
// - peças: game/* (regras), app/render3d (cena), app/hud (painéis), app/input (teclado/ponteiro), app/tracks (agenda das previsões),
//     app/notices (avisos), app/audio, app/storage (recorde e preferência da ajuda)
// - aliens são invisíveis fora de w=0: a cena recebe só visibleSections; o resto o jogador sabe pela lista de ondas e pelo Observatório
// - colocação: escolher tipo -> escolher planeta/Sol (cena ou lista) -> mover o mouse ou setas -> clique, Enter ou "Colocar"; Esc cancela
//     a órbita segue o ponteiro a cada quadro enquanto ele for a última entrada usada (o planeta se move); setas desligam isso
// - frota: construir (5–8) é separado de incluir no comando (Shift+5–8); F ponto previsto; G destino (mouse ou setas, [ ] altura); R recolhe

import { DEFAULT_CONFIG as cfg } from '../game/config.js';
import { createState } from '../game/state.js';
import { step, alienPositions } from '../game/step.js';
import { placeDefense } from '../game/defenses.js';
import { isParentAlive, phaseForAngle } from '../game/system.js';
import { startPlacement, placementFromPoint, nudgePlacement } from '../game/placement.js';
import { predictTrack, estimateAlien, threatWindows, sensorStatus } from '../game/observatory.js';
import { visibleSections, knownAliens } from '../game/visibility.js';
import { waveForecast } from '../game/forecast.js';
import { buildUnit, sendUnits, recallUnits, isReady, canHover, squadETA } from '../game/fleet.js';
import { MOTHER_ID } from '../game/mothership.js';
import { nextHint, isHintDone } from '../game/tutorial.js';
import { computeScore } from '../game/score.js';
import { makeRng } from '../core/rng.js';
import tutorial from '../data/tutorial.json' with { type: 'json' };
import roles from '../data/roles.json' with { type: 'json' };
import { createAudio } from './audio.js';
import { loadBest, saveBest, loadFlag, saveFlag } from './storage.js';
import { makeNotice, noticeAt } from './notices.js';
import { createTracks } from './tracks.js';
import { createRenderer } from './render3d.js';
import { createHud } from './hud.js';
import { bindKeyboard, bindPointer } from './input.js';
import { num, planetLabel } from './texts.js';
import { $ } from './dom.js';

const DT = 1 / 30;
const MAX_STEPS_PER_FRAME = 5;
const SPEEDS = [0.5, 1, 2];
const TIP_SECONDS = 14;
const FLEET_KINDS = Object.keys(cfg.fleet);
const HEIGHT_LIMIT = 12;
const DEST_STEP = 1;
const MIN_WINDOW_PROB = 0.5;
const ON_TIME = { early: 4, late: 4 }; // s em volta da abertura em que a chegada ainda rende quase tudo
const RESTART_ASK_AFTER = 10;
const cfgMother = { ...cfg, balance: { ...cfg.balance, predictHorizon: 45, predictStep: 0.25 } };
const earthMaxHp = cfg.system.planets.find((p) => p.earth).hp;

const rng = makeRng((Date.now() & 0xffffff) >>> 0);
const canvas = $('view');
const gfx = createRenderer(canvas, cfg);
const audio = createAudio();
const tracker = createTracks((s, id) => predictTrack(id === MOTHER_ID ? cfgMother : cfg, s, id));
const NO_TRACKS = {};

const freshMatch = () => ({ state: createState(cfg), place: null, follow: false, destMode: false, destPoint: null, paused: false, finished: false, passDealt: 0, prevKills: 0, prevHp: earthMaxHp, tipId: null, tipLeft: 0 });

let ui = { ...freshMatch(), kind: 'observatorio', base: cfg.system.earthId, destH: 0, speedIdx: 1, predictions: true, selected: new Set(FLEET_KINDS), best: loadBest() };
let notice = null;
let pointer = null;
let sections = {};
let fromAbove = false;
let shownTips = new Set();
let acc = 0;
let last = performance.now();

window.__game = {
  cfg,
  gfx,
  get state() {
    return ui.state;
  },
  set state(s) {
    ui = { ...ui, state: s };
  },
};

const set = (patch) => {
  ui = { ...ui, ...patch };
};
const say = (text) => {
  notice = makeNotice(text, false, performance.now());
};
const complain = (text) => {
  notice = makeNotice(text, true, performance.now());
};

// aplica {state, error?} de uma ação do jogo e avisa o resultado
function apply(res, okText) {
  if (res.error) {
    complain(`Não foi possível: ${res.error}.`);
    return false;
  }
  set({ state: res.state });
  if (okText) say(okText);
  return true;
}

const tracks = () => (ui.predictions ? tracker.tracks : NO_TRACKS);

// próxima janela da nave-mãe prevista pelo Observatório: {open, close, pos} em tempo absoluto, ou null sem previsão
function motherPlan() {
  const track = tracks()[MOTHER_ID];
  if (!track) return null;
  const at = tracker.at(MOTHER_ID);
  const w = threatWindows(track, MIN_WINDOW_PROB).find((x) => at + x.to > ui.state.t);
  if (!w) return null;
  const peak = track.filter((p) => p.dt >= w.from && p.dt <= w.to).reduce((a, b) => (b.prob > a.prob ? b : a));
  return { open: at + w.from, close: at + w.to, pos: peak.pos };
}

const selectedUnits = () => ui.state.fleet.filter((u) => ui.selected.has(u.kind));
const selectedIds = () => selectedUnits().map((u) => u.id);
const strikeIds = () => selectedUnits().filter((u) => !canHover(cfg, u)).map((u) => u.id); // F não tira a Sonda do posto
const fmt = (v) => v.map((x) => num(x, 1)).join('; ');

function sendTo(point, text, ids = selectedIds()) {
  return apply(sendUnits(cfg, ui.state, ids, point), text);
}

function toggle(set0, value) {
  const next = new Set(set0);
  if (!next.delete(value)) next.add(value);
  return next;
}

const actions = {
  chooseKind: (kind) => set({ kind }),
  chooseParent(parent) {
    if (!isParentAlive(ui.state, parent)) return complain(`${planetLabel(cfg, parent)} foi destruído. Escolha outro planeta ou o Sol.`);
    set({ place: startPlacement(cfg, parent), follow: false, destMode: false, ...(parent !== 'sol' && { base: parent }) });
    canvas.focus({ preventScroll: true }); // Enter passa a confirmar a órbita, não a repetir o botão
  },
  build(kind) {
    const spec = cfg.fleet[kind];
    apply(buildUnit(cfg, ui.state, kind, ui.base), `${spec.label} em construção em ${planetLabel(cfg, ui.base)}: pronta em ${spec.buildTime} s.`);
  },
  toggleKind: (kind) => set({ selected: toggle(ui.selected, kind) }),
  send() {
    const plan = motherPlan();
    if (!plan) return complain('Sem previsão do Leviatã. Ponha um Observatório ou uma Sonda ao alcance dele e espere as medições.');
    if (strikeIds().length === 0) return complain('Nenhuma nave de combate no comando. Construa ou inclua Caça, Bombardeiro ou Escudeiro.');
    sendTo(plan.pos, 'Esquadrão enviado: chega junto, espera alguns segundos e volta. R aborta.', strikeIds());
  },
  dest: () => set({ destMode: !ui.destMode, destPoint: ui.destMode ? null : [0, ui.destH, 0], place: null }),
  recall: () => apply(recallUnits(cfg, ui.state, selectedIds()), 'Frota recolhida: volta ao planeta-base e reabastece.'),
  height(d) {
    const destH = Math.max(-HEIGHT_LIMIT, Math.min(HEIGHT_LIMIT, ui.destH + d));
    set({ destH, destPoint: ui.destPoint && [ui.destPoint[0], destH, ui.destPoint[2]] });
  },
  nudge(dx, dy) {
    if (ui.place) set({ place: nudgePlacement(cfg, ui.place, dx, dy), follow: false });
    else if (ui.destMode) set({ destPoint: [ui.destPoint[0] + dx * DEST_STEP, ui.destH, ui.destPoint[2] - dy * DEST_STEP] });
    else return false;
    return true;
  },
  confirm() {
    if (ui.destMode) {
      if (sendTo(ui.destPoint, `Frota enviada a (${fmt(ui.destPoint)}).`)) set({ destMode: false, destPoint: null });
      return;
    }
    if (!ui.place) return;
    const { parent, r, angle } = ui.place;
    const where = { parent, r, phase: phaseForAngle(cfg, r, angle, ui.state.t), tilt: 0 };
    if (apply(placeDefense(cfg, ui.state, ui.kind, where), `${cfg.defenses[ui.kind].label} em órbita: ${planetLabel(cfg, parent)}.`)) set({ place: null });
  },
  cancel: () => set({ place: null, destMode: false, destPoint: null }),
  pause: () => set({ paused: !ui.paused }),
  speed: () => set({ speedIdx: (ui.speedIdx + 1) % SPEEDS.length }),
  speedBy: (d) => set({ speedIdx: Math.min(SPEEDS.length - 1, Math.max(0, ui.speedIdx + d)) }),
  predictions() {
    set({ predictions: !ui.predictions });
    tracker.clear();
    if (ui.predictions) say('Previsões ligadas.');
    else complain('Previsões desligadas: você só saberá de um demônio quando ele aparecer, e o Leviatã fica sem previsão.');
  },
  view: () => {
    fromAbove = !fromAbove;
    gfx.setView(fromAbove ? 'cima' : 'inclinada');
  },
  mute: () => audio.setMuted(!audio.isMuted()),
  help: () => ($('help').open = !$('help').open),
  restart() {
    const midGame = ui.state.status === 'playing' && ui.state.t > RESTART_ASK_AFTER;
    if (midGame && !confirm('Abandonar esta partida e começar outra?')) return;
    set(freshMatch());
    shownTips = new Set();
    tracker.clear();
    notice = null;
    acc = 0;
  },
  hover(p) {
    pointer = p;
    if (p.buttons || p.touch) return; // arrastando a câmera, ou dedo na tela: só o toque simples move a órbita
    if (ui.place) set({ follow: true });
    if (ui.destMode) aimDest(p);
  },
  click(p) {
    if (ui.destMode) {
      aimDest(p);
      if (!p.touch) actions.confirm();
    } else if (ui.place) {
      set({ place: placementFromPoint(cfg, ui.place, gfx.pickPoint(p.x, p.y, 0), ui.state.t) });
      if (!p.touch) actions.confirm(); // no toque não há pré-visualização: o dedo posiciona e o botão "Colocar" confirma
    } else {
      const body = gfx.pickBody(p.x, p.y);
      if (body) actions.chooseParent(body);
    }
  },
};

function aimDest(p) {
  const point = gfx.pickPoint(p.x, p.y, ui.destH);
  if (point) set({ destPoint: point });
}

function infoText() {
  const spec = cfg.defenses[ui.kind];
  if (ui.place) return `${spec.label}: órbita de ${planetLabel(cfg, ui.place.parent)}, raio ${num(ui.place.r, 2)}. Mouse ou setas ajustam; clique ou Enter coloca; Esc cancela.`;
  if (ui.destMode) return `Destino da frota: (${fmt(ui.destPoint)}). Mouse ou setas movem; [ e ] mudam a altura; clique ou Enter envia; Esc cancela.`;
  const id = pointer ? gfx.pickAlien(pointer.x, pointer.y) : null;
  if (id === MOTHER_ID) return 'Leviatã: visível agora, então pode ser atingido.';
  const alien = ui.state.aliens.find((a) => a.id === id);
  if (!alien) return `Selecionado: ${spec.label} (${spec.cost} cr). Clique num planeta ou no Sol, na cena ou na lista.`;
  const known = estimateAlien(cfg, ui.state, id);
  const { label, role, note } = cfg.aliens[alien.type];
  if (!known) return 'Demônio visível, ainda não identificado. Um Observatório ao alcance revela o tipo e prevê a trajetória.';
  return `${label} (${roles[role].label}): ${roles[role].desc} ${note}`;
}

// instante de chegada do ataque em voo (ida), ou null
function strikeInbound() {
  const u = ui.state.fleet.find((x) => x.status === 'flying' && !x.dock && !canHover(cfg, x));
  return u ? u.tDepart + Math.hypot(...u.dest.map((v, i) => v - u.from[i])) / u.pace : null;
}

const offsetText = (d) => (d >= -ON_TIME.early && d <= ON_TIME.late ? 'na hora certa' : `${num(Math.abs(d), 1)} s ${d < 0 ? 'antes' : 'depois'} de abrir`);

function fleetText(plan) {
  const rows = FLEET_KINDS.map((k) => {
    const us = ui.state.fleet.filter((u) => u.kind === k);
    if (us.length === 0) return null;
    const out = us.filter((u) => u.status !== 'docked');
    const building = us.filter((u) => !isReady(u, ui.state.t)).length;
    const parts = [`${us.length - out.length - building} na base`, building && `${building} em construção`, out.length && `${out.length} fora (combustível ${Math.floor(Math.min(...out.map((u) => u.fuel)))} s)`];
    return `${cfg.fleet[k].label}: ${parts.filter(Boolean).join(', ')}`;
  }).filter(Boolean);
  const aim = ui.destMode ? ui.destPoint : plan?.pos;
  const eta = aim ? squadETA(cfg, selectedUnits(), aim, ui.state.t) : null;
  const out = strikeInbound();
  const lines = [
    eta !== null && `Voo do esquadrão: ${num(eta, 1)} s (espera ${cfg.fleet.bombardeiro.fuel} s lá)`,
    out && plan && `Ataque chega em ${num(out - ui.state.t, 1)} s: ${offsetText(out - plan.open)}`,
    ...(rows.length ? rows : ['Frota vazia']),
  ].filter(Boolean);
  return lines.join('\n');
}

function motherModel(plan) {
  const { mother, t } = ui.state;
  if (!mother) return null;
  const visible = !!sections[MOTHER_ID];
  const when = plan ? `abre em ${num(Math.max(0, plan.open - t), 1)} s (dura ${Math.round(plan.close - plan.open)} s)` : 'sem previsão (falta um sensor perto dele)';
  return { hp: mother.hp, text: `${visible ? 'VISÍVEL agora: ataque!' : `Próxima aparição: ${when}`}\n${fleetText(plan)}` };
}

function updateTip(real) {
  const left = ui.tipId && isHintDone(ui.state, ui.tipId) ? 0 : Math.max(0, ui.tipLeft - real);
  if (left > 0) return set({ tipLeft: left });
  const id = ui.state.status === 'playing' ? nextHint(cfg, ui.state, shownTips) : null;
  if (id) shownTips = new Set([...shownTips, id]);
  set({ tipId: id, tipLeft: id ? TIP_SECONDS : 0 });
}

// uma passagem termina quando a última nave de ataque volta ou se perde; só então o jogador lê o dano total
function reportPass(events) {
  const ended = events.filter((e) => e.kind === 'pass' || e.kind === 'unit-lost');
  if (ended.length === 0) return;
  const dealt = ui.passDealt + ended.reduce((s, e) => s + e.dealt, 0);
  const out = ui.state.fleet.some((u) => !canHover(cfg, u) && u.status !== 'docked');
  set({ passDealt: out ? dealt : 0 });
  if (out || !ended.some((e) => e.kind === 'pass')) return;
  say(dealt > 0 ? `Ataque encerrado: ${Math.round(dealt)} de dano no Leviatã.` : 'Ataque em branco: o combustível acabou antes de o Leviatã aparecer, ou ele já tinha ido.');
}

function announce(events) {
  reportPass(events);
  for (const e of events) {
    if (e.kind === 'impact') complain(`Um sabotador ${e.destroyed ? 'destruiu' : 'atingiu'} uma defesa: ${cfg.defenses[e.defenseKind].label}.`);
    if (e.kind === 'unit-lost') complain(`Unidade da frota perdida: ${e.reason}.`);
  }
}

function playSounds(events) {
  events.forEach((e) => (e.kind === 'shot' || e.kind === 'pulse') && audio.play(e.kind));
  if (events.some((e) => e.kind === 'impact')) audio.play('hurt');
  const { state } = ui;
  if (state.kills > ui.prevKills) audio.play('kill');
  if (state.earthHp < ui.prevHp) audio.play('hurt');
  set({ prevKills: state.kills, prevHp: state.earthHp });
  if (state.status !== 'playing' && !ui.finished) {
    set({ finished: true, best: saveBest(computeScore(state)), place: null, destMode: false });
    audio.play(state.status === 'won' ? 'win' : 'lose');
  }
}

function advance(real) {
  if (ui.paused) return [];
  let events = [];
  acc += real * SPEEDS[ui.speedIdx];
  for (let i = 0; acc >= DT && i < MAX_STEPS_PER_FRAME; i++, acc -= DT) {
    set({ state: step(cfg, ui.state, DT, rng) });
    events = events.concat(ui.state.events);
  }
  acc = Math.min(acc, DT);
  return events;
}

function updatePlacement() {
  if (!ui.place) return;
  if (!isParentAlive(ui.state, ui.place.parent)) {
    complain(`${planetLabel(cfg, ui.place.parent)} foi destruído durante a colocação.`);
    set({ place: null });
  } else if (ui.follow && pointer && !pointer.buttons) set({ place: placementFromPoint(cfg, ui.place, gfx.pickPoint(pointer.x, pointer.y, 0), ui.state.t) });
}

function draw(real, now, events) {
  const { state, place, kind } = ui;
  sections = visibleSections(cfg, state, state.t);
  const plan = motherPlan();
  const marks = { dest: ui.destMode ? ui.destPoint : null, predicted: plan?.pos ?? null };
  gfx.draw({ state, sections, tracks: tracks(), ghost: place && { kind, ...place }, marks }, real, events);
  hud.draw({
    ...ui,
    speed: SPEEDS[ui.speedIdx],
    muted: audio.isMuted(),
    score: computeScore(state),
    known: knownAliens(state, sections, tracks()),
    waves: waveForecast(cfg, state),
    sensors: sensorStatus(cfg, state, alienPositions(cfg, state, state.t)),
    mother: motherModel(plan),
    info: infoText(),
    notice: noticeAt(notice, now),
    tip: ui.tipId && tutorial[ui.tipId],
  });
}

function tick(now) {
  const real = Math.min((now - last) / 1000, 0.25);
  last = now;
  const events = advance(real);
  announce(events);
  playSounds(events);
  if (ui.predictions) tracker.update(ui.state, [...(ui.state.mother ? [MOTHER_ID] : []), ...ui.state.aliens.map((a) => a.id)]);
  updatePlacement();
  updateTip(real);
  draw(real, now, events);
}

function frame(now) {
  try {
    tick(now);
  } catch (err) {
    console.error('erro no quadro (o jogo continua):', err); // um erro de desenho não pode parar o loop
  }
  requestAnimationFrame(frame);
}

const hud = createHud(cfg, roles, actions);
bindKeyboard(actions, cfg);
bindPointer(canvas, actions);
$('help').open = loadFlag('ajuda', false);
$('help').addEventListener('toggle', () => saveFlag('ajuda', $('help').open));
requestAnimationFrame(frame);
