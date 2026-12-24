// CONTRATO DO MÓDULO: avisos temporários da tela (puro; quem mostra é app/main.js)
// - makeNotice(text, isError, now) -> notice : vence em now + NOTICE_MS (erro 8 s, aviso 3 s — PADROES-GUI §4)
// - noticeAt(notice, now) -> notice|null : o aviso, se ainda vale

export const NOTICE_MS = { info: 3000, error: 8000 };

export const makeNotice = (text, isError, now) => ({ text, isError, until: now + (isError ? NOTICE_MS.error : NOTICE_MS.info) });

export const noticeAt = (notice, now) => (notice && now < notice.until ? notice : null);
