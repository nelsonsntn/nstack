// CONTRATO DO MÓDULO: esqueletos 4D — ossos afilados viram bolas 4D, e a fatia w=0 de cada bola é uma esfera 3D exata
// - Osso (dados) = {a:Vec4, b:Vec4, r:[ra, rb], m:material, espelho?:true (repete com x→−x), eixos?:true (repete nos 8 sentidos ±x,±y,±z,±w)}
// - Bola = {c:Vec4, r:number, m:string}
// - expandBones(bones) -> bones : aplica `espelho` e `eixos`; o resultado não tem esses campos
// - boneBalls(bone, overlap?) -> [Bola] : bolas ao longo do osso; vizinhas distam no máximo overlap·(menor raio do par), então não há vãos
// - skeletonBalls(bones, scale?) -> [Bola] : esqueleto inteiro, já expandido e escalado
// - transformBalls(balls, R, c) -> [Bola] : rotação R (4×4) e translação c (imutável)
// - sliceW0(balls) -> [{pos:Vec3, r:number, m:string}] : fatia em w=0; raio √(r²−w²); vazia se nenhuma bola cruza o hiperplano
// - sliceMoved(balls, R, c) -> idem : igual a sliceW0(transformBalls(...)), mas descarta pelo w antes de calcular xyz (usar a cada quadro)
// - ballsExtentW(balls) -> [min, max] : extensão em w (a fatia existe só se min < 0 < max)
// - ballsReach(balls) -> number : max(|c|+r), raio da bola centrada na origem que contém o corpo em qualquer rotação

const DEFAULT_OVERLAP = 0.6;
const AXES = 4;

const mirrorX = ([x, ...rest]) => [-x, ...rest];
const toAxis = (v, k, sign) => {
  const out = [0, 0, 0, 0];
  v.forEach((x, i) => (out[(k + i) % AXES] = i === 0 ? sign * x : x));
  return out;
};

export function expandBones(bones) {
  return bones.flatMap(({ espelho, eixos, ...bone }) => {
    if (espelho) return [bone, { ...bone, a: mirrorX(bone.a), b: mirrorX(bone.b) }];
    if (!eixos) return [bone];
    return Array.from({ length: 2 * AXES }, (_, i) => {
      const [k, sign] = [i >> 1, i % 2 ? -1 : 1];
      return { ...bone, a: toAxis(bone.a, k, sign), b: toAxis(bone.b, k, sign) };
    });
  });
}

export function boneBalls({ a, b, r: [ra, rb], m }, overlap = DEFAULT_OVERLAP) {
  const len = Math.hypot(...a.map((x, i) => b[i] - x));
  const at = (u) => ({ c: a.map((x, i) => x + u * (b[i] - x)), r: ra + u * (rb - ra), m });
  if (len === 0) return [at(0)];
  const taper = Math.abs(rb - ra) / len;
  const balls = [at(0)];
  let pos = 0;
  while (pos < len) {
    const r = balls[balls.length - 1].r;
    pos = Math.min(len, pos + (overlap * r) / (1 + overlap * taper)); // desconta o afilamento: a distância respeita o raio da bola seguinte
    balls.push(at(pos / len));
  }
  return balls;
}

export const skeletonBalls = (bones, scale = 1) =>
  expandBones(bones).flatMap((b) => boneBalls(b)).map(({ c, r, m }) => ({ c: c.map((x) => x * scale), r: r * scale, m }));

export const transformBalls = (balls, R, t = [0, 0, 0, 0]) =>
  balls.map(({ c, r, m }) => ({ c: R.map((row, i) => row[0] * c[0] + row[1] * c[1] + row[2] * c[2] + row[3] * c[3] + t[i]), r, m }));

export function sliceW0(balls) {
  const out = [];
  for (const { c, r, m } of balls) {
    const h2 = r * r - c[3] * c[3];
    if (h2 > 0) out.push({ pos: [c[0], c[1], c[2]], r: Math.sqrt(h2), m });
  }
  return out;
}

export function sliceMoved(balls, R, t = [0, 0, 0, 0]) {
  const [rx, ry, rz, rw] = R;
  const dot = (row, c, k) => row[0] * c[0] + row[1] * c[1] + row[2] * c[2] + row[3] * c[3] + t[k];
  const out = [];
  for (const { c, r, m } of balls) {
    const w = dot(rw, c, 3);
    const h2 = r * r - w * w;
    if (h2 > 0) out.push({ pos: [dot(rx, c, 0), dot(ry, c, 1), dot(rz, c, 2)], r: Math.sqrt(h2), m });
  }
  return out;
}

export const ballsExtentW = (balls) =>
  balls.reduce(([lo, hi], { c, r }) => [Math.min(lo, c[3] - r), Math.max(hi, c[3] + r)], [Infinity, -Infinity]);

export const ballsReach = (balls) => balls.reduce((m, { c, r }) => Math.max(m, Math.hypot(...c) + r), 0);
