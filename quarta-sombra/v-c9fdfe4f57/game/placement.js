// CONTRATO DO MÓDULO: colocação de defesas — órbita em edição {parent, r, angle} (pura; mouse e teclado usam as mesmas contas)
// - startPlacement(cfg, parent) -> place|null : órbita inicial em torno de 'sol' ou de um planeta (null se inválido)
// - placementFromPoint(cfg, place, point, t) -> place : raio e ângulo do ponto do plano orbital (y=0), raio limitado por defenseBounds;
//     ponto null (raio do mouse paralelo ao plano) devolve o mesmo place
// - nudgePlacement(cfg, place, angleSteps, radiusSteps) -> place : ajuste fino pelo teclado

import { defenseBounds, planetPos } from './system.js';

const DEFAULT_SUN_R = 6;
const PLANET_OFFSET = 0.75;
const ANGLE_STEP = 0.2;
const RADIUS_STEP = { planet: 0.25, sun: 1 };

const clamp = (v, { min, max }) => Math.min(max, Math.max(min, v));

export function startPlacement(cfg, parent) {
  const bounds = defenseBounds(cfg, parent);
  if (!bounds) return null;
  return { parent, r: parent === 'sol' ? DEFAULT_SUN_R : bounds.min + PLANET_OFFSET, angle: 0 };
}

export function placementFromPoint(cfg, place, point, t) {
  if (!point) return place;
  const c = place.parent === 'sol' ? [0, 0, 0] : planetPos(cfg, place.parent, t);
  const dx = point[0] - c[0];
  const dz = point[2] - c[2];
  return { ...place, r: clamp(Math.hypot(dx, dz), defenseBounds(cfg, place.parent)), angle: Math.atan2(dz, dx) };
}

export function nudgePlacement(cfg, place, angleSteps, radiusSteps) {
  const step = place.parent === 'sol' ? RADIUS_STEP.sun : RADIUS_STEP.planet;
  return { ...place, angle: place.angle + angleSteps * ANGLE_STEP, r: clamp(place.r + radiusSteps * step, defenseBounds(cfg, place.parent)) };
}
