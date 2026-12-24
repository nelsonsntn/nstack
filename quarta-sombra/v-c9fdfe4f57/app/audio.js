// CONTRATO DO MÓDULO: efeitos sonoros sintetizados com WebAudio (sem arquivos de áudio); opcional e mutável
// - createAudio() -> {play(name), setMuted(bool), isMuted() -> bool}
//     nomes: 'shot' | 'pulse' | 'kill' | 'hurt' | 'win' | 'lose'
//     o AudioContext só nasce no primeiro play() após um gesto do usuário; 'hurt' tem intervalo mínimo entre toques

const HURT_GAP_MS = 400;
const VOLUME = 0.08;

// [tipo de onda, frequência inicial Hz, final Hz, duração s]
const SFX = {
  shot: ['square', 880, 440, 0.06],
  pulse: ['sine', 220, 55, 0.35],
  kill: ['triangle', 520, 1040, 0.12],
  hurt: ['sawtooth', 120, 70, 0.25],
};
const JINGLES = {
  win: [523, 659, 784, 1047],
  lose: [392, 330, 262, 196],
};

export function createAudio() {
  let ctx = null;
  let muted = false;
  let lastHurt = 0;

  const context = () => {
    if (!ctx && typeof AudioContext !== 'undefined') ctx = new AudioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  function tone(c, type, f0, f1, dur, start = 0) {
    const t0 = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    gain.gain.setValueAtTime(VOLUME, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  return {
    play(name) {
      if (muted) return;
      if (name === 'hurt') {
        const now = performance.now();
        if (now - lastHurt < HURT_GAP_MS) return;
        lastHurt = now;
      }
      const c = context();
      if (!c) return;
      if (SFX[name]) tone(c, ...SFX[name]);
      else if (JINGLES[name]) JINGLES[name].forEach((f, i) => tone(c, 'triangle', f, f * 0.99, 0.25, i * 0.18));
    },
    setMuted(value) {
      muted = value;
    },
    isMuted: () => muted,
  };
}
