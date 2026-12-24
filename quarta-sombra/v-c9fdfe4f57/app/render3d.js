// CONTRATO DO MÓDULO: render Three.js da Maquete: o espaço do jogador (w=0) sobre a carta celeste; aliens só aparecem como fatia sólida em w=0
// - peças: app/mapscene.js (carta, Sol, nomes, hastes) e app/engraving.js (hachura, demônios); vermelho só para o que está em w=0
// - sistema solar: Sol, planetas orbitando (esfera + anel da órbita; some quando destruído), defesas em suas posições orbitais
//     (game/system.js defensePos a cada quadro), casca de escudo por planeta (opacidade ∝ carga dos escudos que o orbitam)
// - createRenderer(container, cfg) -> {draw(view, dt, events), pickBody(cx, cy) -> 'sol'|planetId|null, pickAlien(cx, cy) -> id|null,
//     setView('cima'|'inclinada') : leva a câmera à vista pedida, afastada o bastante para a cena caber entre os painéis
//     pickPoint(cx, cy, h) -> Vec3|null (raio × plano horizontal y=h: destino da frota e órbita em colocação)}
//     pickAlien só enxerga seções visíveis: apontar o mouse nunca revela um corpo invisível
//     view = {state, sections, tracks, ghost, marks}
//     sections = {[id]: Contato} de game/visibility.js (aliens e Leviatã, id 0); ausente = invisível, sem nenhum desenho
//     ghost = {kind, parent, r, angle}|null: pré-visualização da órbita da defesa (anel + marcador)
//     marks = {dest, predicted}: destino em escolha e ponto previsto da janela do Leviatã
//     tracks: {[alienId]: [{dt,pos,prob,planet}]} previsão do Observatório (linha + esferas; tinta cheia = em cima de um planeta)
// - frota: unidades em unitPos(cfg,u,t) com linha até o destino; em construção ficam esmaecidas
// - events: 'shot' (linha), 'pulse' e 'impact' (esfera breve)

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { contactNearest } from '../game/contact.js';
import { planetPos, defensePos } from '../game/system.js';
import { unitPos, isReady } from '../game/fleet.js';
import { orbitPos } from '../core/orbit.js';
import { INK, PALETTE, outlined, createBallBodies } from './engraving.js';
import { createChart, createSunFace, createLabel, createRods } from './mapscene.js';

const SHOT_TTL = 0.12;
const PLANET_COLOR = { terra: 0x86a6a0, mercurio: 0xd8c08a, marte: 0xcf8a5c, jupiter: 0xddbe8c };
const LATIN = { terra: 'Terra', mercurio: 'Mercurius', marte: 'Mars', jupiter: 'Iuppiter' };
const RING_SEGMENTS = 96;
const PICK_MIN = 1.0;
const DEF_COLOR = { torre: PALETTE.lapis, mina: PALETTE.ouro, observatorio: PALETTE.ouro, escudo: PALETTE.verdete };
const VIEWS = { cima: [0, 44, 0.05], inclinada: [0, 25, 32] };
const FORMATION = 0.7;
const GOLDEN_ANGLE = 2.4;
const FOV = 42;
const SCENE_HALF_WIDTH = 21; // até onde o Leviatã aparece, em unidades do mapa
const SIDE_PANEL = 280; // px de cada painel lateral (index.html), que some abaixo de WIDE
const WIDE = 900;
const MAX_ZOOM_OUT = 1.6; // além disso os planetas ficam pequenos demais

// afasta a câmera até a cena caber na faixa livre entre os painéis laterais
function viewPosition(name, w, h) {
  const base = new THREE.Vector3(...VIEWS[name]);
  const free = w >= WIDE ? 1 - (2 * SIDE_PANEL) / w : 1;
  const halfWidth = base.length() * Math.tan((FOV * Math.PI) / 360) * (w / h) * free;
  return base.multiplyScalar(Math.min(MAX_ZOOM_OUT, Math.max(1, SCENE_HALF_WIDTH / halfWidth)));
}
const FLEET_SHAPE = {
  caca: () => [new THREE.ConeGeometry(0.22, 0.6, 5), PALETTE.ouro],
  bombardeiro: () => [new THREE.OctahedronGeometry(0.42), PALETTE.lapis],
  sonda: () => [new THREE.SphereGeometry(0.2, 12, 8), PALETTE.papelClaro],
  escudeiro: () => [new THREE.CylinderGeometry(0.45, 0.45, 0.18, 14), PALETTE.verdete],
};
const DEFENSE_SHAPE = {
  torre: () => new THREE.CylinderGeometry(0.2, 0.36, 1.1, 8),
  mina: () => new THREE.IcosahedronGeometry(0.34),
  observatorio: () => new THREE.SphereGeometry(0.28, 14, 10),
  escudo: () => new THREE.CylinderGeometry(0.5, 0.5, 0.16, 18),
};

function setPoints(line, pts) {
  line.geometry.dispose();
  line.geometry = new THREE.BufferGeometry().setFromPoints(pts);
}

export function createRenderer(container, cfg) {
  const sys = cfg.system;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.mesa);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  let viewName = 'inclinada';
  let userMoved = false; // girou ou aproximou: mudar o tamanho da janela não desfaz
  controls.addEventListener('start', () => (userMoved = true));
  scene.add(createChart(sys.planets));
  const demons = createBallBodies(scene);
  const rods = createRods(scene);

  const pickable = [];
  const pickSphere = (radius, id) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(Math.max(radius * 1.8, PICK_MIN), 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    m.userData.bodyId = id;
    pickable.push(m);
    return m;
  };
  if (sys.sun.radius > 0) {
    const sun = createSunFace(sys.sun.radius);
    scene.add(sun, pickSphere(sys.sun.radius, 'sol'));
  }
  const ringPts = (r, tilt) => Array.from({ length: RING_SEGMENTS + 1 }, (_, i) => new THREE.Vector3(...orbitPos([0, 0, 0], r, 0, (i / RING_SEGMENTS) * 2 * Math.PI, tilt, 0)));
  const planets = new Map();
  for (const p of sys.planets) {
    const mesh = outlined(new THREE.SphereGeometry(p.radius, 28, 18), { color: PLANET_COLOR[p.id] ?? PALETTE.papel, light: 'sol' });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(p.radius * 1.6, 20, 14), new THREE.MeshBasicMaterial({ color: PALETTE.verdete, transparent: true, opacity: 0, depthWrite: false }));
    const label = createLabel(LATIN[p.id] ?? p.label);
    label.center.set(0.5, -p.radius / label.scale.y); // deslocado na tela: fica acima do planeta em qualquer vista
    mesh.add(shell, pickSphere(p.radius, p.id), label);
    scene.add(mesh);
    planets.set(p.id, { mesh, shell });
  }
  let sections = {};
  const defs = new Map();
  const tracks = new Map();
  const shots = [];
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ghost = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45 }));
  ghost.visible = false;
  scene.add(ghost);
  const ghostRing = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.8 }));
  ghostRing.visible = false;
  scene.add(ghostRing);

  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!userMoved) camera.position.copy(viewPosition(viewName, w, h));
  }
  addEventListener('resize', resize);
  resize();

  const toNdc = (cx, cy) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  };

  // só a fatia w=0 existe na cena: corpo que não cruza w=0 não tem objeto nenhum (nada a ver nem a apontar)
  function syncAliens(next) {
    sections = next;
    demons.draw(Object.values(next).flatMap((contact) => contact.parts));
  }

  // alcance em círculo a tinta, no plano da órbita
  const reachRing = (reach) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts(reach, 0)), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.3 }));

  function makeDefense(d) {
    const spec = cfg.defenses[d.kind];
    const g = new THREE.Group();
    g.add(outlined(DEFENSE_SHAPE[d.kind](), { color: DEF_COLOR[d.kind] }));
    if (d.kind === 'observatorio') {
      // pequena esfera armilar
      [[0, 0], [Math.PI / 2, 0], [Math.PI / 3, Math.PI / 2]].forEach(([x, y]) => {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 28), new THREE.MeshBasicMaterial({ color: INK }));
        hoop.rotation.set(x, y, 0);
        g.add(hoop);
      });
    }
    const reach = spec.range ?? spec.radius;
    if (reach) g.add(reachRing(reach));
    scene.add(g);
    return g;
  }

  function syncDefenses(state) {
    const live = new Set(state.defenses.map((d) => d.id));
    state.defenses.forEach((d) => !defs.has(d.id) && defs.set(d.id, makeDefense(d)));
    state.defenses.forEach((d) => defs.get(d.id).position.set(...defensePos(cfg, d, state.t)));
    for (const [id, g] of defs) {
      if (live.has(id)) continue;
      scene.remove(g);
      defs.delete(id);
    }
  }

  const fleetRecs = new Map();
  function syncFleet(state) {
    const live = new Set(state.fleet.map((u) => u.id));
    for (const u of state.fleet) {
      let rec = fleetRecs.get(u.id);
      if (!rec) {
        const [geometry, color] = FLEET_SHAPE[u.kind]();
        const mesh = outlined(geometry, { color });
        const sensor = cfg.fleet[u.kind]?.sensor;
        if (sensor) mesh.add(reachRing(sensor));
        const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.45 }));
        scene.add(mesh, line);
        rec = { mesh, line };
        fleetRecs.set(u.id, rec);
      }
      const p = unitPos(cfg, u, state.t);
      // formação só no desenho: quem voa junto ocupa o mesmo ponto nas regras
      const slot = u.status === 'flying' ? FORMATION : 0;
      rec.mesh.position.set(p[0] + slot * Math.cos(u.id * GOLDEN_ANGLE), p[1], p[2] + slot * Math.sin(u.id * GOLDEN_ANGLE));
      rec.mesh.material.uniforms.fade.value = isReady(u, state.t) ? 0 : 0.7; // em construção: desbotada
      rec.line.visible = u.status === 'flying';
      if (u.status === 'flying') setPoints(rec.line, [new THREE.Vector3(...p), new THREE.Vector3(...u.dest)]);
    }
    for (const [id, rec] of fleetRecs) {
      if (live.has(id)) continue;
      scene.remove(rec.mesh, rec.line);
      rec.mesh.geometry.dispose();
      rec.line.geometry.dispose();
      fleetRecs.delete(id);
    }
  }

  // marcadores de comando: view.marks = {dest: Vec3|null (destino em escolha), predicted: Vec3|null (ponto previsto da janela)}
  const destMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshBasicMaterial({ color: INK, wireframe: true }));
  const destDrop = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.4 }));
  const predMark = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: INK, wireframe: true }));
  destMark.visible = destDrop.visible = predMark.visible = false;
  scene.add(destMark, destDrop, predMark);

  function syncMarks(marks) {
    const d = marks?.dest;
    destMark.visible = destDrop.visible = !!d;
    if (d) {
      destMark.position.set(...d);
      setPoints(destDrop, [new THREE.Vector3(...d), new THREE.Vector3(d[0], 0, d[2])]);
    }
    predMark.visible = !!marks?.predicted;
    if (marks?.predicted) predMark.position.set(...marks.predicted);
  }

  function syncPlanets(state) {
    for (const pl of state.planets) {
      const rec = planets.get(pl.id);
      rec.mesh.visible = pl.alive;
      rec.mesh.position.set(...planetPos(cfg, pl.id, state.t));
      const spec = sys.planets.find((p) => p.id === pl.id);
      rec.mesh.material.uniforms.fade.value = 0.6 * (1 - pl.hp / spec.hp); // planeta ferido desbota
      const shields = state.defenses.filter((d) => d.kind === 'escudo' && (d.orbit?.parent ?? sys.earthId) === pl.id);
      const cap = shields.length * (cfg.defenses.escudo?.capacity ?? 0);
      const charge = shields.reduce((s, d) => s + d.charge, 0);
      rec.shell.visible = cap > 0;
      rec.shell.material.opacity = cap > 0 ? 0.08 + 0.3 * (charge / cap) : 0;
    }
  }

  function syncGhost(view) {
    const g = view.ghost;
    ghost.visible = !!g;
    ghostRing.visible = !!g;
    if (!g) return;
    const center = g.parent === 'sol' ? [0, 0, 0] : planetPos(cfg, g.parent, view.state.t);
    ghost.position.set(...orbitPos(center, g.r, 0, g.angle, 0, 0));
    ghost.material.color.setHex(DEF_COLOR[g.kind]);
    ghostRing.material.color.setHex(DEF_COLOR[g.kind]);
    setPoints(ghostRing, ringPts(g.r, 0).map((v) => v.add(new THREE.Vector3(...center))));
  }

  const markGeo = new THREE.SphereGeometry(1, 10, 8);
  const markMat = {
    earth: new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.8 }),
    space: new THREE.MeshBasicMaterial({ color: PALETTE.ouro, transparent: true, opacity: 0.45, depthWrite: false }),
  };

  // só reconstrói a trajetória de um alien quando o objeto `track` mudou (identidade); geometria das esferas é compartilhada
  function syncTracks(view) {
    for (const [id, rec] of tracks) {
      if (view.tracks[id]) continue;
      scene.remove(rec.group);
      rec.line.geometry.dispose();
      tracks.delete(id);
    }
    for (const [id, track] of Object.entries(view.tracks)) {
      let rec = tracks.get(id);
      if (rec && rec.src === track) continue;
      if (!rec) {
        rec = { group: new THREE.Group(), line: new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: INK, dashSize: 0.35, gapSize: 0.25 })), marks: [], src: null };
        rec.group.add(rec.line);
        scene.add(rec.group);
        tracks.set(id, rec);
      }
      rec.src = track;
      setPoints(rec.line, track.map((p) => new THREE.Vector3(...p.pos)));
      rec.line.computeLineDistances();
      rec.marks.forEach((m) => rec.group.remove(m));
      rec.marks = track.filter((p, i) => p.prob > 0.5 && i % 3 === 0).map((p) => {
        const m = new THREE.Mesh(markGeo, p.planet ? markMat.earth : markMat.space);
        m.scale.setScalar(0.25 + 0.3 * p.prob);
        m.position.set(...p.pos);
        rec.group.add(m);
        return m;
      });
    }
  }

  function syncShots(events, dt) {
    for (const e of events) {
      if (e.kind === 'pulse' || e.kind === 'impact') {
        const m = new THREE.Mesh(new THREE.SphereGeometry(e.radius ?? cfg.balance.defenseRadius, 16, 10), new THREE.MeshBasicMaterial({ color: PALETTE.ouro, transparent: true, opacity: 0.5 }));
        m.position.set(...e.at);
        scene.add(m);
        shots.push({ obj: m, ttl: SHOT_TTL * 3 });
      } else if (e.kind === 'shot') {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...e.from), new THREE.Vector3(...e.to)]);
        const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: INK }));
        scene.add(l);
        shots.push({ obj: l, ttl: SHOT_TTL });
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      shots[i].ttl -= dt;
      if (shots[i].ttl > 0) continue;
      scene.remove(shots[i].obj);
      shots[i].obj.geometry.dispose();
      shots.splice(i, 1);
    }
  }

  // hastes: a altura de tudo o que está fora do plano dos planetas, e dos próprios planetas
  function syncRods({ state, marks, ghost: g }) {
    const alive = state.planets.filter((p) => p.alive).map((p) => planetPos(cfg, p.id, state.t));
    const fleet = state.fleet.filter((u) => u.status !== 'docked').map((u) => unitPos(cfg, u, state.t));
    const seen = Object.values(sections).map((c) => contactNearest(c, [c.pos[0], 0, c.pos[2]]));
    rods.draw([...alive, ...seen, ...fleet, ...[marks?.dest, marks?.predicted, g && ghost.position.toArray()].filter(Boolean)]);
  }

  return {
    setView(name) {
      viewName = name;
      userMoved = false;
      camera.position.copy(viewPosition(name, container.clientWidth, container.clientHeight));
      controls.target.set(0, 0, 0);
    },
    draw(view, dt, newEvents = []) {
      syncAliens(view.sections);
      syncDefenses(view.state);
      syncFleet(view.state);
      syncPlanets(view.state);
      syncTracks(view);
      syncShots(newEvents, dt);
      syncGhost(view);
      syncMarks(view.marks);
      syncRods(view);
      controls.update();
      renderer.render(scene, camera);
    },
    pickBody(cx, cy) {
      toNdc(cx, cy);
      const hit = ray.intersectObjects(pickable.filter((m) => m.parent === scene || m.parent.visible))[0];
      return hit ? hit.object.userData.bodyId : null;
    },
    pickPoint(cx, cy, h) {
      toNdc(cx, cy);
      const out = new THREE.Vector3();
      return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -h), out) ? [out.x, out.y, out.z] : null;
    },
    pickAlien(cx, cy) {
      toNdc(cx, cy);
      const ball = new THREE.Sphere();
      const hits = Object.entries(sections).filter(([, c]) => c.parts.some(({ pos, r }) => ray.ray.intersectsSphere(ball.set(new THREE.Vector3(...pos), r))));
      if (hits.length === 0) return null;
      const depth = ([, c]) => camera.position.distanceTo(new THREE.Vector3(...c.pos));
      return Number(hits.reduce((a, b) => (depth(b) < depth(a) ? b : a))[0]);
    },
  };
}
