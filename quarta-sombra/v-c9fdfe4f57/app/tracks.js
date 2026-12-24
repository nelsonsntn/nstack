// CONTRATO DO MÓDULO: agenda das previsões do Observatório — refaz só com amostra nova, repartidas entre quadros
// - pickStale(ids, obs, seen, t, max) -> [id] : ids com amostra mais nova que a última previsão, ou com previsão de mais de MAX_AGE s;
//     mais antigas primeiro, no máximo `max`. seen = {[id]: {sample, at}} (tempo da última amostra usada e da previsão)
// - createTracks(predict) -> {update(state, ids), clear(), tracks, at(id)} : guarda as previsões; predict(state, id) -> track|null
//     resultado null (tipo não observável) também conta como visto, para não ser refeito a cada quadro

export const TRACKS_PER_FRAME = 1; // cada previsão custa alguns ms; com poucos aliens a fila zera entre duas amostras
const MAX_AGE = 1;

const lastSample = (obs, id) => obs[id]?.at(-1)?.t;

export function pickStale(ids, obs, seen, t, max) {
  return ids
    .filter((id) => {
      const sample = lastSample(obs, id);
      if (sample === undefined) return false;
      const s = seen[id];
      return !s || s.sample !== sample || t - s.at > MAX_AGE;
    })
    .sort((a, b) => (seen[a]?.at ?? -1) - (seen[b]?.at ?? -1))
    .slice(0, max);
}

const keepLive = (rec, live) => Object.fromEntries(Object.entries(rec).filter(([id]) => live.has(Number(id))));

export function createTracks(predict) {
  let tracks = {};
  let seen = {};
  return {
    get tracks() {
      return tracks;
    },
    at: (id) => seen[id]?.at,
    clear() {
      tracks = {};
      seen = {};
    },
    update(state, ids) {
      const live = new Set(ids);
      tracks = keepLive(tracks, live);
      seen = keepLive(seen, live);
      for (const id of pickStale(ids, state.obs, seen, state.t, TRACKS_PER_FRAME)) {
        const track = predict(state, id);
        seen[id] = { sample: lastSample(state.obs, id), at: state.t };
        if (track) tracks[id] = track;
        else delete tracks[id];
      }
    },
  };
}
