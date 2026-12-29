/**
 * Jogo da velha — regras no servidor.
 * O cliente só manda a INTENÇÃO ({ op: "play", i: 4 }); quem decide se ela vale, de quem é a vez,
 * quem venceu e quanto está o placar é este módulo. Nada do que o cliente envia entra no estado
 * sem passar por aqui, então não dá para forjar jogada nem guardar HTML no tabuleiro.
 */
"use strict";
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const empty = () => Array(9).fill("");
const create = () => ({ b: empty(), x: "", o: "", turn: "X", win: "", line: [], score: { X: 0, O: 0 } });

function result(b) {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { win: b[l[0]], line: l };
  return b.every(Boolean) ? { win: "draw", line: [] } : { win: "", line: [] };
}
const markOf = (s, uid) => (s.x === uid ? "X" : s.o === uid ? "O" : "");

/** Aplica uma jogada. Devolve { state } com o estado novo ou { error } — nunca muda o estado recebido. */
function apply(s, uid, msg) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return { error: "Jogada inválida." };
  const mine = markOf(s, uid);
  switch (msg.op) {
    case "join": {
      if (msg.as !== "X" && msg.as !== "O") return { error: "Escolha X ou O." };
      if (mine) return { error: "Você já está no jogo." };
      const seat = msg.as.toLowerCase();
      if (s[seat]) return { error: "Esse lugar já foi ocupado." };
      return { state: { ...s, [seat]: uid } };
    }
    case "play": {
      if (!Number.isInteger(msg.i) || msg.i < 0 || msg.i > 8) return { error: "Casa inválida." };
      if (!mine) return { error: "Você está só assistindo." };
      if (!s.x || !s.o) return { error: "Espere outro jogador entrar." };
      if (s.win) return { error: "Essa rodada já acabou." };
      if (s.turn !== mine) return { error: "Não é a sua vez." };
      if (s.b[msg.i]) return { error: "Essa casa já está marcada." };
      const b = s.b.slice();
      b[msg.i] = mine;
      const r = result(b), score = { ...s.score };
      if (r.win === "X" || r.win === "O") score[r.win]++;
      return { state: { ...s, b, ...r, score, turn: mine === "X" ? "O" : "X" } };
    }
    case "again":
      if (!mine) return { error: "Só quem está jogando começa outra rodada." };
      if (!s.win) return { error: "A rodada ainda não acabou." };
      // quem perdeu começa; no empate, segue a vez
      return { state: { ...s, b: empty(), win: "", line: [], turn: s.win === "X" ? "O" : s.win === "O" ? "X" : s.turn } };
    case "quit":
      return mine ? { state: leave(s, uid) } : { error: "Você não está no jogo." };
    default:
      return { error: "Jogada inválida." };
  }
}
/** Alguém saiu (do jogo ou da call): libera o lugar e zera a rodada e o placar. Sem mudança, devolve o mesmo estado. */
function leave(s, uid) {
  const mine = markOf(s, uid);
  return mine ? { ...create(), x: mine === "X" ? "" : s.x, o: mine === "O" ? "" : s.o } : s;
}
module.exports = { create, apply, leave, result };
