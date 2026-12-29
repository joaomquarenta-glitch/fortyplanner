// O trabalhador do estúdio de som: faz as contas pesadas fora do ecrã, para a app não encravar.
import * as C from './es-conta.js';
self.onmessage = ({ data: { n, faz, a } }) => { try { const r = C[faz](...a, (k) => postMessage({ n, k })), t = Array.isArray(r) && r[0] instanceof Float32Array ? r.map((c) => c.buffer) : []; postMessage({ n, r }, t); } catch (e) { postMessage({ n, mal: String(e && e.message) }); } };
