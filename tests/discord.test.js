"use strict";
// Entrar com Discord: lib/discord.js (state, entrada de uso único, nome de usuário, troca do código)
const assert = require("assert");
const { createDiscord, usernameFrom } = require("../lib/discord");

let ok = 0, falhas = 0;
const t = (nome, f) => { try { f(); ok++; } catch (e) { falhas++; console.log("  FALHA " + nome + ": " + e.message); } };
const tt = async (nome, f) => { try { await f(); ok++; } catch (e) { falhas++; console.log("  FALHA " + nome + ": " + e.message); } };
const env = { DISCORD_CLIENT_ID: "123", DISCORD_CLIENT_SECRET: "sec" };
const SITES = ["https://auryxnexos.com.br"];

(async () => {
  t("sem configurar: não inicia", () => {
    const d = createDiscord({}, async () => ({}));
    assert.strictEqual(d.enabled(), false);
    assert.ok(d.start("https://auryxnexos.com.br", SITES).error);
  });
  t("site fora da lista: recusa", () => {
    const d = createDiscord(env, async () => ({}));
    assert.ok(d.start("https://evil.com", SITES).error);
  });
  t("inicia: URL do Discord com client_id, redirect e state", () => {
    const d = createDiscord(env, async () => ({}));
    const r = d.start("https://auryxnexos.com.br", SITES);
    const u = new URL(r.url);
    assert.strictEqual(u.origin, "https://discord.com");
    assert.strictEqual(u.searchParams.get("client_id"), "123");
    assert.strictEqual(u.searchParams.get("redirect_uri"), "https://auryxnexos.com.br/auth/discord/callback");
    assert.strictEqual(u.searchParams.get("scope"), "identify email");
    assert.ok(u.searchParams.get("state").length >= 30);
  });
  t("state é de uso único e expira", () => {
    const d = createDiscord(env, async () => ({}));
    const st = new URL(d.start("https://auryxnexos.com.br", SITES, 1000).url).searchParams.get("state");
    assert.ok(d.takeState(st, 2000));
    assert.strictEqual(d.takeState(st, 2000), null);
    const st2 = new URL(d.start("https://auryxnexos.com.br", SITES, 1000).url).searchParams.get("state");
    assert.strictEqual(d.takeState(st2, 1000 + 11 * 60e3), null);
  });
  t("entrada de uso único e com validade de 1 min", () => {
    const d = createDiscord(env, async () => ({}));
    const tk = d.makeTicket("u1", 0);
    assert.strictEqual(d.takeTicket(tk, 1000), "u1");
    assert.strictEqual(d.takeTicket(tk, 1000), null);
    const tk2 = d.makeTicket("u2", 0);
    assert.strictEqual(d.takeTicket(tk2, 61e3), null);
    assert.strictEqual(d.takeTicket(42, 0), null);
  });
  await tt("troca o código e lê a conta (só e-mail verificado conta)", async () => {
    const chamadas = [];
    const f = async (url, opt) => {
      chamadas.push(url);
      if (url.endsWith("/oauth2/token")) return { ok: true, json: async () => ({ access_token: "AT" }) };
      if (url.endsWith("/users/@me")) {
        assert.strictEqual(opt.headers.authorization, "Bearer AT");
        return { ok: true, json: async () => ({ id: "99", username: "joao", global_name: "João", email: "j@x.com", verified: true }) };
      }
      return { ok: false };
    };
    const d = createDiscord(env, f);
    const r = await d.exchange("CODE", "https://auryxnexos.com.br");
    assert.deepStrictEqual(r, { id: "99", name: "João", username: "joao", email: "j@x.com" });
  });
  await tt("e-mail não verificado no Discord é ignorado", async () => {
    const f = async (url) => url.endsWith("/oauth2/token")
      ? { ok: true, json: async () => ({ access_token: "AT" }) }
      : { ok: true, json: async () => ({ id: "5", username: "ana", email: "a@x.com", verified: false }) };
    const r = await createDiscord(env, f).exchange("C", "https://auryxnexos.com.br");
    assert.strictEqual(r.email, "");
  });
  await tt("código inválido: devolve null", async () => {
    const f = async () => ({ ok: false, json: async () => ({}) });
    assert.strictEqual(await createDiscord(env, f).exchange("X", "https://auryxnexos.com.br"), null);
  });
  t("nome de usuário: 3 a 24, sem caractere estranho, sem repetir", () => {
    const taken = new Set(["joao", "joao2"]);
    const ex = k => taken.has(k);
    assert.strictEqual(usernameFrom("João", () => false), "Joao");
    assert.strictEqual(usernameFrom("joao", ex), "joao3");
    assert.ok(usernameFrom("a", () => false).length >= 3);
    assert.ok(usernameFrom("x".repeat(40), () => false).length <= 24);
  });
  console.log(`\n${ok} ok, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})();
