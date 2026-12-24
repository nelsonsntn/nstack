// CONTRATO DO MÓDULO: teclado e ponteiro -> ações (sem regra de jogo)
// - bindKeyboard(actions, cfg) : 1–4 defesa, 5–8 constrói, Shift+5–8 inclui/exclui do comando, F/G/R, Espaço, +/-, setas, Enter, Esc, [ ], H ajuda, V vista
//     com Ctrl/Alt/Meta não faz nada; Enter/Espaço num botão, link ou <summary> com foco são do próprio elemento
// - bindPointer(canvas, actions) : separa clique de arrasto (arrasto gira a câmera e nunca posiciona)
//     actions.hover({x, y, buttons, touch}) ; actions.click({x, y, touch}) só com o botão principal e sem ter saído de CLICK_SLOP

const CLICK_SLOP = 4;
const OWN_KEYS = 'button, a, summary, input';

export function bindKeyboard(actions, cfg) {
  const kinds = Object.keys(cfg.defenses);
  const units = Object.keys(cfg.fleet);
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  const letters = { f: actions.send, g: actions.dest, r: actions.recall, h: actions.help, v: actions.view, '+': () => actions.speedBy(1), '=': () => actions.speedBy(1), '-': () => actions.speedBy(-1), '[': () => actions.height(-1), ']': () => actions.height(1) };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.(OWN_KEYS)) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit) {
      const i = Number(digit[1]) - 1;
      const unit = units[i - kinds.length];
      if (kinds[i] && !e.shiftKey) actions.chooseKind(kinds[i]);
      else if (unit) (e.shiftKey ? actions.toggleKind : actions.build)(unit);
      return;
    }
    if (arrows[e.key]) {
      if (actions.nudge(...arrows[e.key])) e.preventDefault();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) actions.pause();
    } else if (e.key === 'Enter') actions.confirm();
    else if (e.key === 'Escape') actions.cancel();
    else if (!e.repeat) letters[e.key.toLowerCase()]?.();
  });
}

export function bindPointer(canvas, actions) {
  let down = null;
  const at = (e) => ({ x: e.clientX, y: e.clientY, buttons: e.buttons, touch: e.pointerType === 'touch' });
  canvas.addEventListener('pointerdown', (e) => {
    down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, moved: false } : null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= CLICK_SLOP) down = { ...down, moved: true };
    actions.hover(at(e));
  });
  canvas.addEventListener('pointercancel', () => (down = null));
  canvas.addEventListener('pointerup', (e) => {
    const click = down && !down.moved && e.button === 0;
    down = null;
    if (click) actions.click(at(e));
  });
}
