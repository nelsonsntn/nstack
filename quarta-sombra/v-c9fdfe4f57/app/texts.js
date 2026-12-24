// CONTRATO DO MÓDULO: frases da tela montadas a partir dos dados (puro)
// - num(n, digits?) -> string : número em pt-BR (vírgula decimal)
// - planetLabel(cfg, id) -> string : rótulo do planeta ou do Sol
// - waveText(cfg, roles, w) -> {title, detail} : linha da previsão de onda (w de game/forecast.js)
// - costText(cost, credits) -> string : "55 cr" ou "faltam 12"
// - sensorText(sensors) -> string : estado dos sensores ('' sem sensores)

export const num = (n, digits = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const planetLabel = (cfg, id) => (id === 'sol' ? cfg.system.sun.label : cfg.system.planets.find((p) => p.id === id)?.label ?? id);

const WHEN = { proxima: (w) => `Em ${num(Math.ceil(w.startsIn))} s`, surgindo: (w) => `Surgindo (faltam ${w.left})`, 'em voo': () => 'A caminho' };

function targetText(cfg, w) {
  if (w.targetKind === 'defesas') return 'alvo: suas defesas';
  if (w.targetKind === 'variavel') return 'alvo variável';
  return `alvo: ${planetLabel(cfg, w.target)}${w.targetAlive ? '' : ' (já destruído)'}`;
}

function arrivalText({ arrivesIn }) {
  if (!arrivesIn) return '';
  const from = Math.ceil(arrivesIn.from);
  const to = Math.ceil(arrivesIn.to);
  return from === to ? ` · chegada em ${from} s` : ` · chegada em ${from} a ${to} s`;
}

export function waveText(cfg, roles, w) {
  const spec = cfg.aliens[w.type];
  return { title: `${WHEN[w.status](w)}: ${w.count}× ${spec.label} (${roles[spec.role].label})`, detail: `${targetText(cfg, w)}${arrivalText(w)}` };
}

export const costText = (cost, credits) => (credits >= cost ? `${cost} cr` : `faltam ${Math.ceil(cost - credits)}`);

export function sensorText(sensors) {
  if (sensors.length === 0) return '';
  const jammed = sensors.filter((s) => s.jammed).length;
  return jammed ? `Sensores: ${jammed} de ${sensors.length} sob interferência` : `Sensores: ${sensors.length} em operação`;
}
