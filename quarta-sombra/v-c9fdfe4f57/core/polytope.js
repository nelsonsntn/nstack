// CONTRATO DO MÓDULO: 4-politopos (tesseract, 16-cell), projeção e seção transversal no hiperplano w=0
// - tesseract(s) -> {vertices, edges} : hipercubo de aresta 2s centrado na origem (16 vértices, 32 arestas)
// - cell16(s) -> {vertices, edges} : hiperoctaedro de raio s (8 vértices, 24 arestas)
// - transformPolytope(poly, R, c) -> poly : aplica rotação R (4×4) e translação c (imutável)
// - shadowEdges(poly) -> [[Vec3,Vec3]] : arestas projetadas ortogonalmente (sombra wireframe)
// - sectionW0(poly) -> {points} : pontos onde as arestas cruzam w=0 (seção 3D real) e vértices w=0
// - wExtent(poly) -> [min, max] : menor e maior w entre os vértices (o corpo cruza w=0 sse min<=0<=max)
// - centroid3(points) -> Vec3|null : média dos pontos 3D; null se vazio
// - minNorm(points) -> number : menor distância à origem (Infinity se vazio)
// - sectionRadius(poly) -> number : maior distância à origem dos pontos da seção (raio do hitbox); 0 se vazia

import { matVec } from './linalg.js';

const SIGNS = [-1, 1];

function cubeEdges(vertices, edgeLen) {
  const edges = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const d = vertices[i].reduce((s, a, k) => s + (a - vertices[j][k]) ** 2, 0);
      if (Math.abs(d - edgeLen * edgeLen) < 1e-9) edges.push([i, j]);
    }
  }
  return edges;
}

export function tesseract(s = 1) {
  const vertices = [];
  for (const a of SIGNS) for (const b of SIGNS) for (const c of SIGNS) for (const d of SIGNS) vertices.push([a * s, b * s, c * s, d * s]);
  return { vertices, edges: cubeEdges(vertices, 2 * s) };
}

export function cell16(s = 1) {
  const vertices = [];
  for (let k = 0; k < 4; k++) for (const sg of SIGNS) vertices.push(Array.from({ length: 4 }, (_, i) => (i === k ? sg * s : 0)));
  return { vertices, edges: cubeEdges(vertices, Math.SQRT2 * s) };
}

export const transformPolytope = (poly, R, c = [0, 0, 0, 0]) => ({
  ...poly,
  vertices: poly.vertices.map((v) => matVec(R, v).map((x, i) => x + c[i])),
});

export const shadowEdges = (poly) => poly.edges.map(([i, j]) => [poly.vertices[i].slice(0, 3), poly.vertices[j].slice(0, 3)]);

const SEC_EPS = 1e-12;

export function sectionW0(poly) {
  const points = [];
  poly.vertices.forEach((v) => {
    if (Math.abs(v[3]) < SEC_EPS) points.push(v.slice(0, 3));
  });
  for (const [i, j] of poly.edges) {
    const a = poly.vertices[i];
    const b = poly.vertices[j];
    if (a[3] * b[3] < -SEC_EPS * SEC_EPS) {
      const u = a[3] / (a[3] - b[3]);
      points.push([0, 1, 2].map((k) => a[k] + u * (b[k] - a[k])));
    }
  }
  return { points };
}

export const sectionRadius = (poly) => Math.max(0, ...sectionW0(poly).points.map((p) => Math.hypot(...p)));

export const wExtent = (poly) => {
  const ws = poly.vertices.map((v) => v[3]);
  return [Math.min(...ws), Math.max(...ws)];
};

export const centroid3 = (points) =>
  points.length === 0 ? null : [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length);

export const minNorm = (points) => Math.min(Infinity, ...points.map((p) => Math.hypot(...p)));
