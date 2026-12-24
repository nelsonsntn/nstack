// CONTRATO DO MÓDULO: ajudas de DOM (sem innerHTML)
// - $(id) -> Element
// - el(tag, attrs, ...children) -> Element : onX vira listener; texto entra por textContent
// - setText(node, text), setAttr(node, name, value) : só tocam no DOM quando mudou (rodam a cada quadro)

export const $ = (id) => document.getElementById(id);

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

export function setText(node, text) {
  const t = String(text);
  if (node.textContent !== t) node.textContent = t;
}

export function setAttr(node, name, value) {
  const v = String(value);
  if (node.getAttribute(name) !== v) node.setAttribute(name, v);
}
