/**
 * Contador por chave numa janela de tempo ("no máximo 10 por hora para esta conta"), com teto de memória.
 * Serve para ações que incomodam outra pessoa ou custam caro: e-mails, toques de chamada, pedidos de amizade.
 */
"use strict";
function createLimiter({ max, window, cap = 20000, now = Date.now }) {
  const map = new Map();                     // chave -> { n, reset }
  const get = k => { const e = map.get(k); return e && e.reset > now() ? e : null; };
  return {
    /** Conta mais um. Devolve true quando passou do limite. */
    hit(k) {
      let e = get(k);
      if (!e) {
        map.delete(k);
        if (map.size >= cap) map.delete(map.keys().next().value);   // cheio: sai o mais antigo
        map.set(k, (e = { n: 0, reset: now() + window }));
      }
      return ++e.n > max;
    },
    /** Já está no limite? (não conta) */
    full(k) { const e = get(k); return !!e && e.n >= max; },
    sweep() { const t = now(); for (const [k, e] of map) if (e.reset <= t) map.delete(k); },
    size: () => map.size
  };
}
module.exports = { createLimiter };
