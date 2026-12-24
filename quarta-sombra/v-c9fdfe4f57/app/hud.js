// CONTRATO DO MÓDULO: painéis e barra de botões (só desenha o modelo e repassa cliques; sem regra de jogo)
// - createHud(cfg, roles, actions) -> {draw(model)} : monta os botões uma vez e atualiza só o que mudou a cada quadro
//     actions: {chooseKind(k), chooseParent(id), build(k), toggleKind(k), send(), dest(), recall(), confirm(), cancel(), pause(), speed(), predictions(), mute(), view(), restart()}
//     model: {state, kind, place, base, selected:Set, destMode, paused, speed, predictions, muted, best, score, known, waves, sensors, mother, info, notice, tip}
//       mother: {hp, visible, text}|null ; info: string ; notice: {text, isError}|null ; tip: string|null
//     construir unidade (grupo "Construir") é separado de incluir o tipo no comando (grupo "Comandar", botões de liga/desliga)
//     "Comandar" só aparece quando existe frota
//     botão sem créditos fica aria-disabled (não disabled): o clique ainda explica o motivo

import { $, el, setText, setAttr } from './dom.js';
import { num, planetLabel, waveText, costText, sensorText } from './texts.js';

const MAX_WAVES = 3;

// clique de mouse/toque não deixa o foco no botão: senão Enter e Espaço repetiriam a última ação
const press = (fn) => (e) => {
  if (e.detail > 0) e.currentTarget.blur();
  fn(e);
};

function button(label, fn, attrs = {}) {
  const sub = el('small');
  const node = el('button', { type: 'button', onclick: press(fn), ...attrs }, el('span', {}, label), sub);
  return { node, main: node.firstChild, sub };
}

function group(title, buttons) {
  const heading = el('span', { class: 'group-title' }, title);
  return { node: el('div', { class: 'group', role: 'group', 'aria-label': title }, heading, ...buttons.map((b) => b.node)), heading };
}

export function createHud(cfg, roles, actions) {
  const kinds = Object.keys(cfg.defenses);
  const units = Object.keys(cfg.fleet);
  const firstUnitKey = kinds.length + 1;
  const defenseBtn = Object.fromEntries(kinds.map((k, i) => [k, button(`${i + 1} ${cfg.defenses[k].label}`, () => actions.chooseKind(k), { 'aria-pressed': 'false' })]));
  const buildBtn = Object.fromEntries(units.map((k, i) => [k, button(`${firstUnitKey + i} ${cfg.fleet[k].label}`, () => actions.build(k))]));
  const selectBtn = Object.fromEntries(units.map((k, i) => [k, button(cfg.fleet[k].label, () => actions.toggleKind(k), { 'aria-pressed': 'true', title: `Shift+${firstUnitKey + i}` })]));
  const send = button('F Enviar ao previsto', actions.send);
  const dest = button('G Destino', actions.dest, { 'aria-pressed': 'false' });
  const recall = button('R Recolher', actions.recall);
  const pause = button('Pausar', actions.pause, { 'aria-pressed': 'false' });
  const speed = button('×1', actions.speed, { title: 'Velocidade (+ e -)' });
  const preds = button('Previsões: sim', actions.predictions);
  const mute = button('Som: sim', actions.mute);
  const view = button('V Vista', actions.view, { title: 'Alterna entre ver de cima e inclinado' });
  const restart = button('Reiniciar', actions.restart);
  const building = group('Construir na Terra', Object.values(buildBtn));
  const commanding = group('Comandar', [...Object.values(selectBtn), send, dest, recall]);
  $('tools').append(group('Defesas', Object.values(defenseBtn)).node, building.node, commanding.node);
  $('game').append(group('Jogo', [pause, speed, view, preds, mute, restart]).node);
  $('place-ok').addEventListener('click', press(actions.confirm));
  $('place-cancel').addEventListener('click', press(actions.cancel));
  $('restart2').addEventListener('click', press(actions.restart));

  const bodies = [...cfg.system.planets.map((p) => p.id), 'sol'];
  const rows = Object.fromEntries(bodies.map((id) => [id, el('button', { type: 'button', class: 'row', onclick: press(() => actions.chooseParent(id)) })]));
  $('planets').append(...Object.values(rows));
  const waveRows = Array.from({ length: MAX_WAVES }, () => ({ title: el('b'), detail: el('span') }));
  const waveItems = waveRows.map((r) => el('li', {}, r.title, r.detail));
  $('waves').append(...waveItems);

  function drawPlanets({ state, place }) {
    for (const p of cfg.system.planets) {
      const st = state.planets.find((q) => q.id === p.id);
      setText(rows[p.id], st.alive ? `${p.label}: ${Math.ceil(st.hp)}/${p.hp} · +${num(p.income, 2)}/s` : `${p.label}: destruído`);
      setAttr(rows[p.id], 'aria-disabled', !st.alive);
    }
    setText(rows.sol, `${cfg.system.sun.label}: órbita de defesa`);
    for (const id of bodies) setAttr(rows[id], 'aria-pressed', place?.parent === id);
  }

  function drawStatus({ state, known, score, best, sensors }) {
    const earth = cfg.system.planets.find((p) => p.earth);
    $('hp').style.width = `${(100 * state.earthHp) / earth.hp}%`;
    setText($('hpTxt'), `${Math.ceil(state.earthHp)} / ${earth.hp}`);
    setText($('credits'), Math.floor(state.credits));
    setText($('time'), state.t.toFixed(0));
    setText($('aliens'), known);
    setText($('kills'), state.kills);
    setText($('score'), score);
    setText($('best'), best);
    const hurt = state.defenses.filter((d) => d.hp < cfg.defenses[d.kind].hp).length;
    setText($('defenses'), `Defesas: ${state.defenses.length}${hurt ? ` (${hurt} com avaria)` : ''}`);
    setText($('sensors'), sensorText(sensors) || 'Sem sensores: você está às cegas');
  }

  function drawWaves({ waves }) {
    $('no-waves').hidden = waves.length > 0;
    waveRows.forEach((r, i) => {
      waveItems[i].hidden = !waves[i];
      if (!waves[i]) return;
      const t = waveText(cfg, roles, waves[i]);
      setText(r.title, t.title);
      setText(r.detail, t.detail);
    });
  }

  function drawTools({ state, kind, base, selected, destMode, paused, speed: sp, predictions, muted }) {
    const price = (btn, cost) => {
      setText(btn.sub, costText(cost, state.credits));
      setAttr(btn.node, 'aria-disabled', state.credits < cost);
    };
    for (const k of kinds) {
      price(defenseBtn[k], cfg.defenses[k].cost);
      setAttr(defenseBtn[k].node, 'aria-pressed', k === kind);
    }
    for (const k of units) {
      price(buildBtn[k], cfg.fleet[k].cost);
      setAttr(selectBtn[k].node, 'aria-pressed', selected.has(k));
      setText(selectBtn[k].sub, selected.has(k) ? 'incluído' : 'fora');
    }
    commanding.node.hidden = state.fleet.length === 0; // sem frota não há o que comandar
    setText(building.heading, `Construir: ${planetLabel(cfg, base)}`);
    setAttr(dest.node, 'aria-pressed', destMode);
    setAttr(pause.node, 'aria-pressed', paused);
    setText(pause.main, paused ? 'Continuar' : 'Pausar');
    setText(speed.main, `×${num(sp, sp < 1 ? 1 : 0)}`);
    setText(preds.main, `Previsões: ${predictions ? 'sim' : 'não'}`);
    setText(mute.main, `Som: ${muted ? 'não' : 'sim'}`);
  }

  function drawMother({ mother }) {
    $('mother').hidden = !mother;
    if (!mother) return;
    $('mHp').style.width = `${(100 * mother.hp) / cfg.mothership.hp}%`;
    setText($('mHpTxt'), `${Math.ceil(mother.hp)} / ${cfg.mothership.hp}`);
    setText($('mText'), mother.text);
  }

  function drawMessages({ info, notice, tip, place, state, score, best }) {
    setText($('info-text'), info);
    $('place-actions').hidden = !place;
    // duas regiões vivas: erro interrompe o leitor de tela, aviso espera
    setText($('notice'), notice && !notice.isError ? notice.text : '');
    setText($('alert'), notice?.isError ? notice.text : '');
    setText($('tip'), tip ?? '');
    const over = state.status !== 'playing';
    if ($('over').hidden !== over) return;
    $('over').hidden = !over;
    if (!over) return;
    setText($('overTxt'), state.status === 'won' ? 'O Leviatã foi destruído!' : 'A Terra caiu.');
    setText($('overScore'), `Pontuação ${score} · Recorde ${best}`);
    $('restart2').focus();
  }

  return {
    draw(model) {
      drawPlanets(model);
      drawStatus(model);
      drawWaves(model);
      drawTools(model);
      drawMother(model);
      drawMessages(model);
    },
  };
}
