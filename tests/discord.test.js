"use strict";
// Entrar com Discord: lib/discord.js (state, entrada de uso único, nome de usuário, troca do código)
const assert = require("assert");
const { createDiscord, usernameFrom } = require("../lib/discord");

let ok = 0, falhas = 0;
const t = (nome, f) => { try { f(); ok++; } catch (e) { falhas++; console.log("  FALHA " + nome + ": " + e.message); } };
const tt = async (nome, f) => { try { await f(); ok++; } catch (e) { falhas++; console.log("  FALHA " + nome + ": " + e.message); } };
const env = { DISCORD_CLIENT_ID: "123", DISCORD_CLIENT_SECRET: "sec" };
const SITES = ["https://auryxnexos.com.br"];

// Sobe o server.js de verdade com um fetch falso no lugar do discord.com
async function fluxo() {
  const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), { spawn } = require("child_process");
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "auryx-dc-")), PORT = 4673, H = "auryxnexos.com.br";
  fs.writeFileSync(path.join(TMP, "falso.js"), `const f=globalThis.fetch;globalThis.fetch=async(u,o)=>{u=String(u);
    if(u.endsWith("/oauth2/token"))return new Response(JSON.stringify({access_token:new URLSearchParams(o.body).get("code")}),{status:200});
    if(u.endsWith("/users/@me")){const [id,n,e,v]=o.headers.authorization.slice(7).split("|");return new Response(JSON.stringify({id,username:n,email:e,verified:v!=="0"}),{status:200});}
    return f(u,o);};`);
  const dono = { id: "u_dono", username: "duduzinho5455", email: "dono@x.com", emailVerified: true, color: "#7c5cff", salt: "x", hash: "00", created: 1, plan: { tier: "max", since: 1, until: 2 } };
  fs.writeFileSync(path.join(TMP, "nexora.json"), JSON.stringify({ users: { u_dono: dono }, sessions: {}, servers: {}, invites: {}, messages: {}, dms: {}, files: {}, orders: {}, migrations: ["2026-11-auryx-nexos"] }));
  const app = spawn(process.execPath, ["-r", path.join(TMP, "falso.js"), path.join(__dirname, "..", "server.js")], { stdio: "ignore",
    env: { ...process.env, PORT: String(PORT), DATA_DIR: TMP, DATABASE_URL: "", RENDER: "", RESEND_API_KEY: "", ADMIN_USERS: "", BACKUP_KEY: "k", AUTH_RATE_LIMIT: "200", ...env } });
  const req = (method, p, { cookie, body } = {}) => new Promise((res, no) => {
    const r = http.request({ port: PORT, host: "127.0.0.1", method, path: p, headers: { host: H, ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}) } }, x => {
      let b = ""; x.on("data", c => b += c); x.on("end", () => { let j = null; try { j = JSON.parse(b); } catch {} res({ s: x.statusCode, loc: x.headers.location || "", ck: String((x.headers["set-cookie"] || [])[0] || "").split(";")[0], j }); }); });
    r.on("error", no); r.end(body ? JSON.stringify(body) : undefined);
  });
  const volta = async (conta, outroCookie) => {
    const a = await req("GET", "/auth/discord");
    const st = new URL(a.loc).searchParams.get("state");
    const c = await req("GET", `/auth/discord/callback?code=${encodeURIComponent(conta)}&state=${st}`, { cookie: outroCookie === undefined ? a.ck : outroCookie });
    return { dc: new URL(c.loc, "https://x").searchParams.get("dc"), ck: a.ck };
  };
  const entra = v => req("POST", "/api/login/discord", { cookie: v.ck, body: { ticket: v.dc } });
  try {
    for (let i = 0; ; i++) { try { await req("GET", "/health"); break; } catch (e) { if (i > 60) throw e; await new Promise(r => setTimeout(r, 250)); } }
    assert.strictEqual((await req("GET", "/api/login/discord")).j.on, true);
    // conta nova, e a segunda vez entra na mesma conta
    let v = await volta("11|joao|joao@x.com");
    assert.strictEqual((await req("POST", "/api/login/discord", { body: { ticket: v.dc } })).s, 401, "sem cookie não entra");
    v = await volta("11|joao|joao@x.com");
    assert.ok((await entra(v)).j.token);
    assert.strictEqual((await entra(v)).s, 401, "não repete");
    assert.strictEqual((await req("GET", "/health")).j.users, 2);
    // link de volta aberto em outro navegador
    assert.strictEqual((await volta("12|mal|mal@x.com", "")).dc, "erro");
    // e-mail não confirmado no Discord
    assert.strictEqual((await volta("13|sem|sem@x.com|0")).dc, "sememail");
    // e-mail de conta da Auryx que nunca foi confirmado: não vincula
    assert.ok((await req("POST", "/api/register", { body: { username: "ana", email: "ana@x.com", password: "senha1234" } })).j.token);
    assert.strictEqual((await volta("14|ana|ana@x.com")).dc, "emailuso");
    // conta de ADM nunca é vinculada sozinha, e ninguém pega o nome dela
    assert.strictEqual((await volta("15|x|dono@x.com")).dc, "equipe");
    assert.ok((await entra(await volta("16|duduzinho5455|d@x.com"))).j.token);
    assert.strictEqual((await req("GET", "/health")).j.users, 4);
    // conta do dono: Max permanente
    await new Promise(r => setTimeout(r, 1500));
    const db = JSON.parse(fs.readFileSync(path.join(TMP, "nexora.json"), "utf8"));
    assert.ok(db.users.u_dono.plan.tier === "max" && db.users.u_dono.plan.until > Date.UTC(2090, 0, 1), "Max permanente do dono");
    assert.strictEqual(Object.values(db.users).filter(u => u.username.toLowerCase() === "duduzinho5455").length, 1);
    assert.ok(!db.users.u_dono.discord);
  } finally { app.kill(); }
}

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
  t("state: uso único, validade e só no navegador que começou", () => {
    const d = createDiscord(env, async () => ({}));
    const novo = () => { const r = d.start("https://auryxnexos.com.br", SITES, 1000); return [new URL(r.url).searchParams.get("state"), r.nonce]; };
    let [st, n] = novo();
    assert.ok(d.takeState(st, n, 2000));
    assert.strictEqual(d.takeState(st, n, 2000), null);
    [st, n] = novo(); assert.strictEqual(d.takeState(st, n, 1000 + 11 * 60e3), null);
    [st, n] = novo(); assert.strictEqual(d.takeState(st, novo()[1], 2000), null);
    [st, n] = novo(); assert.strictEqual(d.takeState(st, "", 2000), null);
  });
  t("entrada: uso único, 1 min e só no mesmo navegador", () => {
    const d = createDiscord(env, async () => ({}));
    let tk = d.makeTicket("u1", "n1", 0);
    assert.strictEqual(d.takeTicket(tk, "n1", 1000), "u1");
    assert.strictEqual(d.takeTicket(tk, "n1", 1000), null);
    tk = d.makeTicket("u2", "n1", 0); assert.strictEqual(d.takeTicket(tk, "n1", 61e3), null);
    tk = d.makeTicket("u2", "n1", 0); assert.strictEqual(d.takeTicket(tk, "n2", 1), null);
    assert.strictEqual(d.takeTicket(42, "n1", 0), null);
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
  await tt("servidor: fluxo completo com Discord falso", fluxo);
  console.log(`\n${ok} ok, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})();
