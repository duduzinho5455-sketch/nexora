/**
 * Tentativas de login erradas, por IP + conta.
 * Antes o bloqueio era só pela conta: bastava alguém errar a senha de outra pessoa 8 vezes para deixá-la
 * de fora. Agora quem erra é bloqueado no PRÓPRIO endereço; o dono da conta entra normalmente do dele.
 * A espera dobra a cada erro (30 s, 1 min, 2 min… até 1 h) e some sozinha depois de um tempo sem errar.
 */
"use strict";
function createGuard({ free = 5, base = 30e3, max = 3600e3, forget = 2 * 3600e3, cap = 20000, now = Date.now } = {}) {
  const map = new Map();                     // "conta\nip" -> { n, until, last }
  const keyOf = (ip, who) => who + "\n" + ip;
  const alive = e => e && now() - e.last < forget;
  return {
    /** Quanto falta (ms) para esse IP poder tentar essa conta de novo. 0 = liberado. */
    wait(ip, who) {
      const e = map.get(keyOf(ip, who));
      return alive(e) ? Math.max(0, e.until - now()) : 0;
    },
    /** Registra um erro e devolve a espera que ele gerou (ms). */
    fail(ip, who) {
      const k = keyOf(ip, who), old = map.get(k), t = now();
      const e = alive(old) ? old : { n: 0, until: 0, last: t };
      e.n++; e.last = t;
      const ms = e.n < free ? 0 : Math.min(max, base * 2 ** Math.min(20, e.n - free));
      e.until = t + ms;
      map.delete(k); map.set(k, e);          // vai para o fim: o mais antigo é o 1º a sair quando enche
      if (map.size > cap) map.delete(map.keys().next().value);
      return ms;
    },
    ok(ip, who) { map.delete(keyOf(ip, who)); },
    /** Senha trocada: esquece os erros dessa conta em todos os endereços. */
    clear(who) { for (const k of map.keys()) if (k.startsWith(who + "\n")) map.delete(k); },
    sweep() { for (const [k, e] of map) if (!alive(e)) map.delete(k); },
    size: () => map.size
  };
}
const waitText = ms => (ms < 90e3 ? `${Math.max(1, Math.ceil(ms / 1000))} segundos` : `${Math.ceil(ms / 60e3)} minutos`);
module.exports = { createGuard, waitText };
