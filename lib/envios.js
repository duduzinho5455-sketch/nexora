/**
 * Vez de enviar arquivo. Cada envio fica inteiro na memória até ir para o banco, então o total em andamento tem teto:
 * quem passa dele espera na fila (o navegador só continua mandando quando chega a vez). Sem isto, uma conta grátis
 * mandando 40 arquivos ao mesmo tempo levava o servidor de 140 MB para quase 800 MB e ele caía para todo mundo.
 */
"use strict";
function createQueue({ total, perUser = 3, waiting = 20 }) {
  let used = 0;
  const running = new Map(), queue = [];     // running: pessoa -> envios em andamento
  const can = x => (running.get(x.who) || 0) < perUser && (!used || used + x.size <= total);
  function start(x) {
    used += x.size;
    running.set(x.who, (running.get(x.who) || 0) + 1);
    let open = true;
    x.done(() => {
      if (!open) return;
      open = false; used -= x.size;
      const n = running.get(x.who) - 1;
      if (n) running.set(x.who, n); else running.delete(x.who);
      next();
    });
  }
  function next() { for (let i = 0; i < queue.length;) { if (can(queue[i])) start(queue.splice(i, 1)[0]); else i++; } }
  return {
    /** Pede a vez. null = essa pessoa já tem arquivos demais esperando. ready vira a função que libera a vez, ou null se desistiu. */
    enter(who, size) {
      if (queue.filter(x => x.who === who).length >= waiting) return null;
      const x = { who, size, done: null }, ready = new Promise(r => { x.done = r; });
      if (can(x)) start(x); else queue.push(x);
      return { ready, cancel() { const i = queue.indexOf(x); if (i >= 0) { queue.splice(i, 1); x.done(null); } } };
    },
    get used() { return used; }, get waiting() { return queue.length; }
  };
}
module.exports = { createQueue };
