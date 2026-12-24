// CONTRATO DO MÓDULO: traço de gravura em Three.js — paleta do mapa, material de hachura e corpos feitos de esferas
// - INK, PALETTE : cores do mapa (vermelho reservado ao que está em w=0: `pele` e `asa` só vestem demônios)
// - hatchMaterial({color?, light?}) -> ShaderMaterial : cor chapada + hachuras na sombra; light:'sol' (origem) | 'fixa';
//     uniforms.fade (0..1) desbota para a cor do papel
//     aceita InstancedMesh com instanceColor (então a cor vem da instância)
// - outlined(geometry, {color, light?, width?}) -> Mesh : peça hachurada com contorno a tinta (filha)
// - createBallBodies(scene, capacity?) -> {draw(slices), count} : desenha fatias [{pos, r, m}] (core/skeleton4.js) em 2 chamadas:
//     esferas hachuradas + contorno a tinta; o que passar da capacidade não é desenhado e é avisado uma vez no console

import * as THREE from 'three';

export const INK = 0x3b2413;
export const PALETTE = { pele: 0xb82b1f, asa: 0x8f1f1a, osso: 0xeddbad, olho: 0xedb32e, boca: 0x290d0a,
  papel: 0xe6d2a4, papelClaro: 0xf1e3c0, mesa: 0xcdb27c, ouro: 0xd9a441, lapis: 0x3f6291, verdete: 0x5f8f7f };
const OUTLINE = 0.035;
const DEFAULT_CAPACITY = 6000;
const HATCH_PX = 4.5;

const VERT = `
varying vec3 vN; varying vec3 vW; varying vec3 vC;
uniform vec3 color;
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = normal; vC = color;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  p = modelMatrix * p; vW = p.xyz; vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAG = `
varying vec3 vN; varying vec3 vW; varying vec3 vC;
uniform vec3 ink; uniform vec3 paper; uniform float fade; uniform float sun; uniform float pitch;
void main() {
  vec3 l = sun > 0.5 ? normalize(-vW) : normalize(vec3(-0.6, 0.75, 0.55));
  float d = dot(normalize(vN), l);
  float a = step(fract((gl_FragCoord.x + gl_FragCoord.y) / pitch), 0.32) * step(d, 0.35);
  float b = step(fract((gl_FragCoord.x - gl_FragCoord.y) / pitch), 0.32) * step(d, -0.05);
  gl_FragColor = vec4(mix(mix(vC, ink, max(a, b) * 0.85), paper, fade), 1.0);
  #include <colorspace_fragment>
}`;

export function hatchMaterial({ color = 0xffffff, light = 'fixa' } = {}) {
  const pitch = HATCH_PX * Math.min(globalThis.devicePixelRatio || 1, 2);
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { color: { value: new THREE.Color(color) }, ink: { value: new THREE.Color(INK) }, paper: { value: new THREE.Color(PALETTE.papelClaro) }, fade: { value: 0 }, sun: { value: light === 'sol' ? 1 : 0 }, pitch: { value: pitch } },
  });
}

export function outlined(geometry, { color, light, width = 0.05 }) {
  const mesh = new THREE.Mesh(geometry, hatchMaterial({ color, light }));
  geometry.computeBoundingSphere();
  const edge = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
  edge.scale.setScalar(1 + width / geometry.boundingSphere.radius);
  mesh.add(edge);
  return mesh;
}

export function createBallBodies(scene, capacity = DEFAULT_CAPACITY) {
  const geo = new THREE.SphereGeometry(1, 12, 8);
  const body = new THREE.InstancedMesh(geo, hatchMaterial(), capacity);
  const outline = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), capacity);
  const colors = Object.fromEntries(Object.entries(PALETTE).map(([k, hex]) => [k, new THREE.Color(hex)]));
  body.setColorAt(0, colors.pele); // cria o atributo antes da primeira compilação do shader
  const m = new THREE.Matrix4();
  let warned = false;
  const api = { count: 0, draw };
  for (const mesh of [outline, body]) {
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }

  function draw(slices) {
    const n = Math.min(slices.length, capacity);
    if (n < slices.length && !warned) {
      warned = true;
      console.warn(`createBallBodies: ${slices.length} esferas excedem a capacidade ${capacity}; o excesso não foi desenhado`);
    }
    for (let i = 0; i < n; i++) {
      const { pos, r, m: mat } = slices[i];
      body.setMatrixAt(i, m.makeScale(r, r, r).setPosition(...pos));
      body.setColorAt(i, colors[mat]);
      const o = r + OUTLINE;
      outline.setMatrixAt(i, m.makeScale(o, o, o).setPosition(...pos));
    }
    for (const mesh of [outline, body]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
    body.instanceColor.needsUpdate = true;
    api.count = n;
  }
  return api;
}
