/**
 * Junta duas versões do estado que saíram da mesma origem ("3 vias": origem, a minha e a da outra cópia do servidor).
 * Ao publicar, o Render deixa o servidor antigo e o novo no ar juntos por cerca de 1 minuto, e cada um gravava o estado
 * inteiro por cima do outro: conta criada, amizade aceita ou plano aprovado nesse minuto sumia.
 *   - só um lado mudou: vale a mudança;       - um lado apagou: fica apagado;
 *   - os dois mudaram o mesmo valor: vale o meu;   - listas: entram as novidades dos dois.
 * Muda o objeto "meu" por dentro (nunca troca por outro), porque o servidor guarda referências para as contas e os servidores.
 */
"use strict";
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const own = (o, k) => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const keys = o => Object.keys(o).filter(k => o[k] !== undefined && k !== "__proto__");
// a ordem das chaves não conta: o JSONB do PostgreSQL devolve em outra ordem
function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  const k = keys(a);
  return k.length === keys(b).length && k.every(x => same(a[x], own(b, x)));
}
const canon = x => (Array.isArray(x) ? "[" + x.map(canon).join() + "]" : isObj(x) ? "{" + keys(x).sort().map(k => JSON.stringify(k) + ":" + canon(x[k])).join() + "}" : JSON.stringify(x) || "null");
const nameOf = x => (isObj(x) && typeof x.id === "string" ? "#" + x.id : canon(x));

/** del = false: o que falta na outra versão não é tratado como apagado (quando não dá para saber se ela chegou a ver). */
function merge(base, mine, theirs, del = true) {
  if (same(mine, theirs)) return mine;
  if (isObj(mine) && isObj(theirs)) {
    for (const k of new Set([...keys(mine), ...keys(theirs)])) {
      const b = own(base, k), m = own(mine, k), t = own(theirs, k);
      if (m === undefined) { if (b === undefined) mine[k] = t; }           // novidade de lá (ou eu apaguei: continua apagado)
      else if (t === undefined) { if (b !== undefined && del) delete mine[k]; }
      else mine[k] = merge(b, m, t, del);
    }
    return mine;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const old = Array.isArray(base) ? base : [], changed = !same(mine, old);
    // lista de números (horários, posições) não tem como juntar item a item
    if (![mine, theirs, old].every(l => l.every(x => typeof x === "string" || isObj(x)))) { if (!changed) mine.splice(0, mine.length, ...theirs); return mine; }
    const map = l => new Map(l.map(x => [nameOf(x), x])), B = map(old), M = map(mine), T = map(theirs), out = [];
    // se eu não mexi na ordem, vale a de lá
    const order = [...M.keys()].join("\n") === [...B.keys()].join("\n") ? [...T.keys(), ...M.keys()] : [...M.keys(), ...T.keys()];
    for (const k of new Set(order)) {
      if (M.has(k) && T.has(k)) out.push(merge(B.get(k), M.get(k), T.get(k), del));
      else if (M.has(k)) { if (!B.has(k) || !del) out.push(M.get(k)); }
      else if (!B.has(k)) out.push(T.get(k));
    }
    if (out.length && out.every(x => isObj(x) && typeof x.at === "number")) out.sort((a, b) => a.at - b.at);
    mine.splice(0, mine.length, ...out);
    return mine;
  }
  return same(mine, base) ? theirs : mine;
}
module.exports = { merge, same };
