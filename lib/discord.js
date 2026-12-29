"use strict";
// Entrar com o Discord (OAuth2, fluxo com código). O segredo fica só no servidor.
// Variáveis: DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET (no Render, nunca no código).
const crypto = require("crypto");

const API = "https://discord.com/api";
const STATE_TTL = 10 * 60e3;   // o clique no botão precisa voltar em 10 min
const TICKET_TTL = 60e3;       // o código de entrega do app vale 1 min e só uma vez

function createDiscord(env = process.env, fetchFn = globalThis.fetch) {
  const states = new Map();    // state -> { base, nonce, exp }
  const tickets = new Map();   // ticket -> { userId, nonce, exp }
  const MAX = 5000;            // teto de memória: ninguém enche o servidor clicando sem parar
  const same = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && a.length > 0 && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

  const enabled = () => !!(env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET);

  function sweep(now = Date.now()) {
    for (const [k, v] of states) if (v.exp < now) states.delete(k);
    for (const [k, v] of tickets) if (v.exp < now) tickets.delete(k);
  }

  // base: origem do site (https://...) de onde a pessoa clicou; precisa estar na lista permitida
  function start(base, allowed, now = Date.now()) {
    if (!enabled()) return { error: "Entrar com Discord ainda não está configurado no servidor." };
    if (!allowed.includes(base)) return { error: "Endereço não permitido para entrar com Discord." };
    sweep(now);
    if (states.size >= MAX) return { error: "Muita gente entrando agora. Tente de novo em alguns minutos." };
    const state = crypto.randomBytes(24).toString("base64url");
    const nonce = crypto.randomBytes(24).toString("base64url");   // vai num cookie: só o navegador que começou pode terminar
    states.set(state, { base, nonce, exp: now + STATE_TTL });
    const q = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      redirect_uri: base + "/auth/discord/callback",
      response_type: "code",
      scope: "identify email",
      state,
    });
    // sem prompt: se a pessoa já autorizou, o Discord entra direto; senão mostra a tela de permissão
    return { url: "https://discord.com/oauth2/authorize?" + q.toString(), nonce };
  }

  // devolve { base, nonce } se o state é válido (uso único) e veio do mesmo navegador
  function takeState(state, nonce, now = Date.now()) {
    if (typeof state !== "string" || state.length > 100) return null;
    const s = states.get(state);
    states.delete(state);
    if (!s || s.exp < now || !same(s.nonce, nonce)) return null;
    return s;
  }

  // troca o código por dados da conta Discord
  async function exchange(code, base) {
    const body = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: base + "/auth/discord/callback",
    });
    const t = await fetchFn(API + "/oauth2/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    const tj = t && t.ok ? await t.json().catch(() => null) : null;
    if (!tj || !tj.access_token) return null;
    const me = await fetchFn(API + "/users/@me", {
      headers: { authorization: "Bearer " + tj.access_token },
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    const u = me && me.ok ? await me.json().catch(() => null) : null;
    if (!u || !u.id) return null;
    return {
      id: String(u.id),
      name: String(u.global_name || u.username || "").slice(0, 60),
      username: String(u.username || "").slice(0, 40),
      email: u.verified && typeof u.email === "string" ? u.email.toLowerCase() : "",
    };
  }

  function makeTicket(userId, nonce, now = Date.now()) {
    sweep(now);
    const t = crypto.randomBytes(24).toString("base64url");
    tickets.set(t, { userId, nonce, exp: now + TICKET_TTL });
    return t;
  }

  function takeTicket(t, nonce, now = Date.now()) {
    if (typeof t !== "string" || t.length > 100) return null;
    const v = tickets.get(t);
    tickets.delete(t);
    if (!v || v.exp < now || !same(v.nonce, nonce)) return null;
    return v.userId;
  }

  return { enabled, start, takeState, exchange, makeTicket, takeTicket, _states: states, _tickets: tickets };
}

// Nome de usuário do Auryx a partir do nome do Discord (3 a 24 caracteres, letras, números, _ . -)
function usernameFrom(base, exists) {
  let s = String(base || "").normalize("NFKD").replace(/[^\p{L}\p{N}_.-]/gu, "").slice(0, 20);
  if (s.length < 3) s = "discord" + s;
  let cand = s;
  for (let n = 2; exists(cand.toLowerCase()); n++) cand = s.slice(0, 20 - String(n).length) + String(n);
  return cand;
}

module.exports = { createDiscord, usernameFrom };
