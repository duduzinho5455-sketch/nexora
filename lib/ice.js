/**
 * Servidores ICE (STUN/TURN) e modo de transporte da call — tudo o que muda quando a Auryx trocar de casa fica aqui.
 *
 * STUN só descobre o endereço; TURN retransmite quando as duas pessoas não conseguem se ligar direto (4G, rede de empresa).
 *   TURN_URLS         endereços separados por vírgula (ex.: "turn:sp.exemplo.com:3478,turns:sp.exemplo.com:5349?transport=tcp")
 *   TURN_USERNAME + TURN_CREDENTIAL   usuário e senha fixos (serviços prontos)
 *   TURN_SECRET       segredo do coturn próprio (use-auth-secret): cada pessoa recebe uma senha que vence em TURN_TTL segundos
 *   STUN_URLS         troca os STUN públicos (opcional)
 *   TURN_URL/TURN_USER/TURN_PASS      nomes antigos, ainda aceitos
 *   CALL_MODE         "malha" (padrão, P2P). "sfu" fica reservado para o servidor de mídia próprio.
 */
"use strict";
const crypto = require("node:crypto");
const list = v => String(v || "").split(",").map(x => x.trim()).filter(Boolean);
const STUN = ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun.cloudflare.com:3478"];

function createIce(env = process.env, now = Date.now) {
  const stun = list(env.STUN_URLS), ttl = Math.max(600, Number(env.TURN_TTL) || 12 * 3600);
  const base = [{ urls: stun.length ? stun : STUN }], turn = list(env.TURN_URLS), old = list(env.TURN_URL);
  if (turn.length && !env.TURN_SECRET) base.push({ urls: turn, username: env.TURN_USERNAME || "", credential: env.TURN_CREDENTIAL || "" });
  if (old.length) base.push({ urls: old, username: env.TURN_USER || "", credential: env.TURN_PASS || "" });
  return {
    mode: env.CALL_MODE === "sfu" ? "sfu" : "malha",
    hasTurn: turn.length > 0 || old.length > 0,
    serversFor(uid) {
      if (!turn.length || !env.TURN_SECRET) return base;
      const username = Math.floor(now() / 1000 + ttl) + ":" + uid;
      return [...base, { urls: turn, username, credential: crypto.createHmac("sha1", env.TURN_SECRET).update(username).digest("base64") }];
    }
  };
}
module.exports = { createIce };
