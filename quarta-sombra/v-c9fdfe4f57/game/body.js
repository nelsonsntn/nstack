// CONTRATO DO MÓDULO: aliens como corpos rígidos 4D (demônios de data/demons.json girando em SO(4)) e sua fatia em w=0
// - bodyAt(cfg, alien, t) -> {balls, R, c} : bolas do esqueleto (repouso, compartilhadas) + rotação própria R e centro c = alienPos em t
//     spec.demon = id do esqueleto; spec.size = raio 4D do corpo (a bola de raio size em torno do centro contém tudo, em qualquer giro)
// - bodyTouches(prev, next) -> boolean : hiperplano w=0 cruza o corpo no passo (min w <= 0 <= max w, prev e next)
// - mayTouch(cfg, type, w0, w1) -> boolean : descarte barato pelo w do centro; false garante que o corpo não cruza w=0 no passo
//     (mesmo lado e |w| > size nos dois instantes)
// - bodyContact(body) -> Contato|null : fatia w=0 (game/contact.js); null = invisível e intangível

import { skeletonBalls, ballsReach, sliceMoved } from '../core/skeleton4.js';
import { expmSkew } from '../core/rotation.js';
import { alienPos } from './aliens.js';
import { makeContact } from './contact.js';

const cache = new WeakMap(); // ossos -> Map(size -> bolas)
function restBalls(cfg, spec) {
  const bones = cfg.demons[spec.demon].ossos;
  if (!cache.has(bones)) cache.set(bones, new Map());
  const bySize = cache.get(bones);
  if (!bySize.has(spec.size)) bySize.set(spec.size, skeletonBalls(bones, spec.size / ballsReach(skeletonBalls(bones))));
  return bySize.get(spec.size);
}

export function bodyAt(cfg, alien, t) {
  const spec = cfg.aliens[alien.type];
  return { balls: restBalls(cfg, spec), R: expmSkew(spec.spinA, Math.max(0, t - alien.spawnT)), c: alienPos(cfg, alien, t) };
}

function extentW({ balls, R: { 3: row }, c }) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const { c: b, r } of balls) {
    const w = row[0] * b[0] + row[1] * b[1] + row[2] * b[2] + row[3] * b[3];
    if (w - r < lo) lo = w - r;
    if (w + r > hi) hi = w + r;
  }
  return [lo + c[3], hi + c[3]];
}

export function bodyTouches(prev, next) {
  const [a0, a1] = extentW(prev);
  const [b0, b1] = extentW(next);
  return Math.min(a0, b0) <= 0 && Math.max(a1, b1) >= 0;
}

export const mayTouch = (cfg, type, w0, w1) => w0 * w1 <= 0 || Math.min(Math.abs(w0), Math.abs(w1)) <= cfg.aliens[type].size;

export const bodyContact = ({ balls, R, c }) => makeContact(sliceMoved(balls, R, c));
