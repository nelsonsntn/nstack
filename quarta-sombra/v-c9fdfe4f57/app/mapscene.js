// CONTRATO DO MÓDULO: cenário da Maquete — carta celeste em pergaminho, Sol gravado, nomes latinos e hastes de altura (Three.js, sem regras)
// - MAP_Y : altura do plano da carta (os planetas flutuam em y=0)
// - createChart(planets) -> Mesh : carta com as órbitas, anel graduado e outros mundos; não grava profundidade, então o que passa por baixo continua visível
// - createSunFace(radius) -> Sprite : Sol com rosto e raios, sempre de frente para a câmera
// - createLabel(text) -> Sprite : nome em letra antiga
// - createRods(scene, capacity?) -> {draw(points)} : linha vertical de cada ponto [x,y,z] até a carta, com uma cruz no pé

import * as THREE from 'three';
import { INK, PALETTE } from './engraving.js';

export const MAP_Y = -3;
const CHART_SIZE = 46;
const CHART_PX = 2048;
const RING_IN = 15.5;
const RING_OUT = 16.6;
const FONT = '"IM Fell English", "Palatino Linotype", Palatino, Georgia, serif';
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = css(INK);
  return { c, g };
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const circle = (g, x, y, r, width) => {
  g.lineWidth = width;
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.stroke();
};

function radial(g, x, y, r0, r1, angle, width) {
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x + r0 * Math.cos(angle), y + r0 * Math.sin(angle));
  g.lineTo(x + r1 * Math.cos(angle), y + r1 * Math.sin(angle));
  g.stroke();
}

// "infinitos mundos": outros sóis com os seus planetas, nas margens
function drawWorld(g, x, y, k) {
  for (let i = 0; i < 16; i++) radial(g, x, y, 0.5 * k, (i % 2 ? 0.8 : 1.05) * k, (i * Math.PI) / 8, 2);
  g.fillStyle = css(PALETTE.ouro);
  g.beginPath();
  g.arc(x, y, 0.45 * k, 0, 2 * Math.PI);
  g.fill();
  circle(g, x, y, 0.45 * k, 2);
  g.fillStyle = css(INK);
  [1.6, 2.4, 3.2].forEach((r, i) => {
    circle(g, x, y, r * k, 1.5);
    g.beginPath();
    g.arc(x + r * k * Math.cos(i * 2.2 + x), y + r * k * Math.sin(i * 2.2 + x), 0.17 * k, 0, 2 * Math.PI);
    g.fill();
  });
}

export function createChart(planets) {
  const { c, g } = canvas2d(CHART_PX, CHART_PX);
  const k = CHART_PX / CHART_SIZE;
  const mid = CHART_PX / 2;
  g.fillStyle = css(PALETTE.papel);
  g.fillRect(0, 0, CHART_PX, CHART_PX);
  g.fillStyle = css(PALETTE.papelClaro);
  g.beginPath();
  g.arc(mid, mid, RING_IN * k, 0, 2 * Math.PI);
  g.fill();
  [[14, 9], [34, 2.5]].forEach(([m, w]) => {
    g.lineWidth = w;
    g.strokeRect(m, m, CHART_PX - 2 * m, CHART_PX - 2 * m);
  });
  planets.filter((p) => p.r > 0).forEach((p) => circle(g, mid, mid, p.r * k, 3));
  circle(g, mid, mid, RING_IN * k, 3);
  circle(g, mid, mid, RING_OUT * k, 5);
  for (let i = 0; i < 180; i++) radial(g, mid, mid, RING_IN * k, (i % 15 ? RING_IN + 0.5 : RING_OUT) * k, (i * Math.PI) / 90, i % 15 ? 1.5 : 4);
  for (let i = 0; i < 32; i++) radial(g, mid, mid, 1.6 * k, (i % 2 ? 2.2 : 2.8) * k, (i * Math.PI) / 16, 2);
  const far = 18.4 * k;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => drawWorld(g, mid + sx * far, mid + sy * far, k));
  g.fillStyle = css(INK);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `italic ${1.7 * k}px ${FONT}`;
  g.fillText('Quarta Sombra', mid, mid + 19.6 * k);
  g.font = `italic ${0.95 * k}px ${FONT}`;
  g.fillText('de umbris quartæ dimensionis', mid, mid - 19.6 * k);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CHART_SIZE, CHART_SIZE), new THREE.MeshBasicMaterial({ map: texture(c), side: THREE.DoubleSide, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = MAP_Y;
  mesh.renderOrder = -1;
  return mesh;
}

export function createSunFace(radius) {
  const S = 512;
  const { c, g } = canvas2d(S, S);
  const m = S / 2;
  const R = S * 0.25;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const tip = i % 2 ? R * 1.5 : R * 1.92;
    g.beginPath();
    g.moveTo(m + R * Math.cos(a - 0.12), m + R * Math.sin(a - 0.12));
    g.lineTo(m + tip * Math.cos(a), m + tip * Math.sin(a));
    g.lineTo(m + R * Math.cos(a + 0.12), m + R * Math.sin(a + 0.12));
    g.fillStyle = css(i % 2 ? PALETTE.papelClaro : PALETTE.ouro);
    g.fill();
    g.lineWidth = 4;
    g.stroke();
  }
  g.fillStyle = css(PALETTE.ouro);
  g.beginPath();
  g.arc(m, m, R, 0, 2 * Math.PI);
  g.fill();
  circle(g, m, m, R, 6);
  g.lineCap = 'round';
  const curve = (pts, w = 5) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(m + pts[0] * R, m + pts[1] * R);
    g.quadraticCurveTo(m + pts[2] * R, m + pts[3] * R, m + pts[4] * R, m + pts[5] * R);
    g.stroke();
  };
  for (const s of [-1, 1]) {
    curve([s * 0.15, -0.3, s * 0.35, -0.5, s * 0.58, -0.28]);
    curve([s * 0.2, -0.12, s * 0.36, -0.27, s * 0.52, -0.12]);
    curve([s * 0.2, -0.12, s * 0.36, 0, s * 0.52, -0.12], 3);
    g.fillStyle = css(INK);
    g.beginPath();
    g.arc(m + s * 0.36 * R, m - 0.12 * R, R * 0.065, 0, 2 * Math.PI);
    g.fill();
  }
  curve([-0.06, -0.15, -0.2, 0.22, 0.08, 0.2], 4);
  curve([-0.32, 0.42, 0, 0.62, 0.32, 0.42]);
  curve([-0.2, 0.44, 0, 0.38, 0.2, 0.44], 3);
  for (let i = 0; i < 9; i++) curve([0.62 + i * 0.03, -0.55 + i * 0.12, 0.72, -0.4 + i * 0.1, 0.55 + i * 0.03, -0.35 + i * 0.12], 2);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(c), alphaTest: 0.5 }));
  sprite.scale.setScalar(radius * 4);
  return sprite;
}

export function createLabel(text) {
  const { c, g } = canvas2d(512, 128);
  g.font = `italic bold 84px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 12;
  g.strokeStyle = css(PALETTE.papelClaro);
  g.strokeText(text, 256, 64);
  g.fillText(text, 256, 64);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(c), depthTest: false, transparent: true }));
  sprite.scale.set(4.4, 1.1, 1);
  sprite.renderOrder = 5;
  return sprite;
}

const FOOT = 0.22;
const VERTS_PER_ROD = 6;

export function createRods(scene, capacity = 256) {
  const pos = new Float32Array(capacity * VERTS_PER_ROD * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.55 }));
  lines.frustumCulled = false;
  scene.add(lines);
  return {
    draw(points) {
      const n = Math.min(points.length, capacity);
      for (let i = 0; i < n; i++) {
        const [x, y, z] = points[i];
        pos.set([x, y, z, x, MAP_Y, z, x - FOOT, MAP_Y, z, x + FOOT, MAP_Y, z, x, MAP_Y, z - FOOT, x, MAP_Y, z + FOOT], i * VERTS_PER_ROD * 3);
      }
      geo.setDrawRange(0, n * VERTS_PER_ROD);
      geo.attributes.position.needsUpdate = true;
    },
  };
}
