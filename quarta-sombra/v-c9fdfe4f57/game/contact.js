// CONTRATO DO MÓDULO: contato de um corpo 4D com o espaço do jogador — as esferas da fatia w=0, usadas igual pelo desenho e pelas regras
// - Contato = {pos:Vec3, parts:[{pos:Vec3, r, m?}], reach} : pos = centro de massa da fatia (pode cair no vazio entre pedaços: para mirar
//     use contactNearest); reach = raio, a partir de pos, que contém todos os pedaços
// - makeContact(parts) -> Contato|null : null se não há pedaços
// - pointContact(p) -> Contato : contato puntiforme (corpo que cruzou w=0 entre dois passos)
// - contactDist(contact, p) -> number : distância de p à superfície visível mais próxima (0 se p está dentro)
// - contactNearest(contact, p) -> Vec3 : centro do pedaço visível mais próximo de p
// - contactWithin(contact, p, range) -> boolean : contactDist <= range, com descarte barato pelo reach

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function makeContact(parts) {
  if (parts.length === 0) return null;
  const mass = parts.reduce((s, { r }) => s + r ** 3, 0);
  const pos = [0, 1, 2].map((k) => parts.reduce((s, p) => s + p.pos[k] * (mass > 0 ? p.r ** 3 / mass : 1 / parts.length), 0));
  return { pos, parts, reach: parts.reduce((m, p) => Math.max(m, dist(p.pos, pos) + p.r), 0) };
}

export const pointContact = (p) => ({ pos: p, parts: [{ pos: p, r: 0 }], reach: 0 });

function closest(contact, p) {
  let best = null;
  let bestDist = Infinity;
  for (const part of contact.parts) {
    const d = dist(part.pos, p) - part.r;
    if (d < bestDist) {
      best = part;
      bestDist = d;
    }
  }
  return { part: best, dist: Math.max(0, bestDist) };
}

export const contactDist = (contact, p) => closest(contact, p).dist;

export const contactNearest = (contact, p) => closest(contact, p).part.pos;

export const contactWithin = (contact, p, range) => dist(contact.pos, p) - contact.reach <= range && contactDist(contact, p) <= range;
