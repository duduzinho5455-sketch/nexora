// Segurança: jogo da velha no servidor, bloqueio de login por IP + conta, backup sem BACKUP_KEY em produção
// e atalhos do Windows no co-op. Sobe o servidor de verdade (modo arquivo) com um Resend falso.
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http"), crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { io } = require("socket.io-client");
const APPDIR = path.join(__dirname, ".."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "auryx-seg-"));
const PORT = 4660, MAIL = 4661, sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, failN = 0;
const ok = (c, m, extra = "") => { if (c) { pass++; console.log("  OK    " + m); } else { failN++; console.log("  FALHA " + m, extra); } };

console.log("1) Regras do jogo da velha");
const V = require("../lib/velha");
{
  const go = (s, uid, m) => { const r = V.apply(s, uid, m); if (r.error) throw new Error(r.error); return r.state; };
  const err = (s, uid, m) => V.apply(s, uid, m).error || "";
  let s = go(V.create(), "a", { op: "join", as: "X" });
  ok(/Espere/.test(err(s, "a", { op: "play", i: 0 })), "não joga sozinho");
  ok(err(s, "b", { op: "join", as: "X" }) && err(s, "a", { op: "join", as: "O" }), "lugar ocupado e jogar dos dois lados: recusado");
  s = go(s, "b", { op: "join", as: "O" });
  ok(/vez/.test(err(s, "b", { op: "play", i: 0 })), "fora da vez: recusado");
  ok(/assistindo/.test(err(s, "c", { op: "play", i: 0 })), "quem só assiste não joga");
  for (const i of [-1, 9, 1.5, "0", null, "<img>", {}, NaN]) if (!err(s, "a", { op: "play", i })) ok(false, "casa inválida aceita: " + i);
  for (const m of [null, [], "x", { op: "__proto__" }, {}]) if (!err(s, "a", m)) ok(false, "mensagem inválida aceita");
  s = go(s, "a", { op: "play", i: 0 });
  ok(/marcada/.test(err(s, "b", { op: "play", i: 0 })), "casa ocupada: recusada");
  for (const [u, i] of [["b", 3], ["a", 1], ["b", 4], ["a", 2]]) s = go(s, u, { op: "play", i });
  ok(s.win === "X" && s.line.join() === "0,1,2" && s.score.X === 1, "vitória, linha e placar calculados no servidor");
  ok(/acabou/.test(err(s, "b", { op: "play", i: 5 })), "não joga depois do fim");
  s = go(s, "a", { op: "again" });
  ok(s.turn === "O" && s.b.every(x => !x) && s.score.X === 1, "nova rodada: quem perdeu começa e o placar continua");
  ok(V.leave(s, "a").x === "" && V.leave(s, "a").o === "b" && V.leave(s, "zz") === s, "sair libera só o próprio lugar");
  ok(V.result(["X", "O", "X", "X", "O", "O", "O", "X", "X"]).win === "draw", "empate");
}

console.log("2) Espera por IP + conta");
{
  let t = 1e6;
  const g = require("../lib/tentativas").createGuard({ now: () => t });
  for (let i = 0; i < 4; i++) g.fail("ip1", "ana");
  ok(g.wait("ip1", "ana") === 0, "4 erros ainda não bloqueiam");
  ok(g.fail("ip1", "ana") === 30e3 && g.wait("ip2", "ana") === 0, "5º erro: só o IP que errou espera 30 s");
  t += 30e3; ok(g.wait("ip1", "ana") === 0, "libera sozinho");
  ok(g.fail("ip1", "ana") === 60e3, "o próximo erro dobra a espera");
  for (let i = 0; i < 30; i++) g.fail("ip1", "ana");
  ok(g.wait("ip1", "ana") === 3600e3, "a espera para de crescer em 1 hora");
  g.clear("ana"); ok(g.wait("ip1", "ana") === 0, "trocar a senha limpa os erros");
  g.fail("ip1", "x"); t += 3 * 3600e3; g.sweep(); ok(g.size() === 0, "registros antigos são apagados da memória");
}

console.log("3) Teclas no co-op (código real do app.js)");
{
  const src = fs.readFileSync(path.join(APPDIR, "public", "app.js"), "utf8");
  const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  const { blocked, VK } = new Function(cut("const VK = (() => {", "// (O controle NUNCA") + cut("const COOP_VK", "/* --- lado de quem controla --- */") + "return { blocked: coopKeyBlocked, VK };")();
  const vk = c => VK[c][0], b = (held, k) => blocked(new Set(held.map(vk)), vk(k));
  ok(b(["AltLeft"], "Tab") && b(["AltRight"], "F4") && b(["AltLeft"], "Escape") && b(["AltLeft"], "Space"), "Alt+Tab, Alt+F4, Alt+Esc e Alt+Espaço");
  ok(b(["ControlLeft"], "Escape") && b(["ControlLeft", "ShiftLeft"], "Escape"), "Ctrl+Esc e Ctrl+Shift+Esc");
  ok(b([], "MetaLeft") && b([], "MetaRight") && b([], "ContextMenu"), "tecla Windows e Menu");
  ok([95, 166, 173, 180, 183, 254].every(k => blocked(new Set(), k)), "teclas de mídia, suspender e abrir programas");
  ok(blocked(new Set([18]), 9), "Alt genérico (cliente modificado) também conta");
  ok(!["KeyW", "Space", "Tab", "Escape", "ShiftLeft", "ControlLeft", "AltLeft", "F4", "Enter"].some(k => b([], k)) && !b(["ControlLeft"], "KeyC"), "teclas de jogo continuam passando");
}

const mails = [];
const mail = http.createServer((q, r) => { let d = ""; q.on("data", c => (d += c)); q.on("end", () => { mails.push(JSON.parse(d)); r.setHeader("content-type", "application/json"); r.end('{"id":"1"}'); }); });
const tok = n => crypto.createHash("sha256").update("t" + n).digest("base64url"), now = Date.now();
const salt = "ab".repeat(16), hash = crypto.scryptSync("Senha1234", salt, 64);
let out = "", app;
const call = (p, body, ip) => new Promise((ok_, no) => {
  const q = http.request({ port: PORT, path: p, method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip } }, r => { let d = ""; r.on("data", c => (d += c)); r.on("end", () => ok_({ status: r.statusCode, body: JSON.parse(d || "{}") })); });
  q.on("error", no); q.end(JSON.stringify(body));
});
const boot = async extra => {
  out = "";
  app = spawn(process.execPath, [path.join(APPDIR, "server.js")], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PORT: String(PORT), DATA_DIR: TMP, DATABASE_URL: "", RENDER: "", NODE_ENV: "production", TRUST_PROXY: "1", AUTH_RATE_LIMIT: "500",
    RESEND_API_KEY: "falsa", RESEND_API_URL: `http://127.0.0.1:${MAIL}`, GEMINI_API_KEY: "", ANTHROPIC_API_KEY: "", GROQ_API_KEY: "", ADMIN_USERS: "", BACKUP_KEY: "", ...extra } });
  app.stdout.on("data", d => (out += d)); app.stderr.on("data", d => (out += d));
  for (let i = 0; i < 80 && !/rodando em/.test(out); i++) await sleep(150);
};
const sock = t => new Promise((r, no) => { const s = io(`http://127.0.0.1:${PORT}`, { auth: { token: t, v: 4 }, transports: ["websocket"], reconnection: false }); s.acts = []; s.on("act", a => s.acts.push(a)); s.on("ready", () => r(s)); s.on("connect_error", no); });
const ask = (s, ev, d) => new Promise(r => s.timeout(15000).emit(ev, d || {}, (e, x) => r(e ? { error: "timeout" } : x || {})));

(async () => {
  try {
    await new Promise(r => mail.listen(MAIL, r));
    const key = t => crypto.createHash("sha256").update(t).digest("hex");
    const src = fs.readFileSync(path.join(APPDIR, "server.js"), "utf8"), tk = /const tokenKey = ([^\n;]+)/.exec(src);
    const keyOf = tk ? new Function("crypto", "return " + tk[1])(crypto) : key;
    const mk = (id, n) => ({ id, username: n, email: n + "@t.local", emailVerified: true, color: "#7c5cff", avatar: "", about: "", status: "online", salt, hash: hash.toString("hex"), created: now });
    fs.writeFileSync(path.join(TMP, "nexora.json"), JSON.stringify({
      users: { u_owner: mk("u_owner", "duduzinho5455"), u_ana: mk("u_ana", "ana"), u_bia: mk("u_bia", "bia") },
      sessions: Object.fromEntries(["owner", "ana", "bia"].map(n => [keyOf(tok(n)), { userId: "u_" + n, created: now, last: now }])),
      servers: { s1: { id: "s1", name: "T", icon: "", color: "#7c5cff", description: "", public: false, ownerId: "u_owner", created: now, members: ["u_owner", "u_ana", "u_bia"], channels: [{ id: "v1", name: "voz", type: "voice", topic: "" }] } },
      invites: {}, messages: {}, dms: {}, files: {}, orders: {}, migrations: ["2026-11-auryx-nexos", "2026-11-mod-santhsz"]
    }));
    await boot({});

    console.log("4) Login: errar a senha de alguém não tranca a conta dela");
    let last;
    for (let i = 0; i < 6; i++) last = await call("/api/login", { username: "ana", password: "errada" + i }, "9.9.9.9");
    ok(last.status === 429, "quem ficou errando é bloqueado", JSON.stringify(last));
    ok((await call("/api/login", { username: "ana", password: "Senha1234" }, "9.9.9.9")).status === 429, "no IP bloqueado nem a senha certa passa durante a espera");
    ok((await call("/api/login", { username: "ana", password: "Senha1234" }, "1.1.1.1")).status === 200, "a dona da conta entra normalmente do endereço dela");
    for (let i = 0; i < 6; i++) last = await call("/api/login", { username: "naoexiste", password: "errada" + i }, "9.9.9.8");
    ok(last.status === 429, "conta que não existe responde igual (não revela cadastro)");

    console.log("5) Jogo da velha pelo socket");
    const A = await sock(tok("ana")), B = await sock(tok("bia"));
    await ask(A, "voice:join", { channelId: "v1" }); await ask(B, "voice:join", { channelId: "v1" });
    await ask(A, "act:start", { type: "ttt" });
    const evil = await ask(B, "act:state", { state: { b: ["<img src=x onerror=alert(1)>"], x: "u_bia", score: { X: 99, O: 0 } } });
    ok(!!evil.error, "estado pronto enviado pelo cliente é recusado");
    await ask(A, "act:ttt", { op: "join", as: "X" }); await ask(B, "act:ttt", { op: "join", as: "O" });
    const cheat = await ask(B, "act:ttt", { op: "play", i: 0 });
    for (const [s, i] of [[A, 0], [B, 3], [A, 1], [B, 4], [A, 2]]) await ask(s, "act:ttt", { op: "play", i });
    await sleep(100);
    const fim = B.acts.at(-1).state;
    ok(cheat.error && fim.win === "X" && fim.score.X === 1 && !JSON.stringify(B.acts).includes("<img"), "partida completa, com trapaça barrada e nada de HTML no estado");
    await ask(A, "voice:leave"); await sleep(150);
    ok(B.acts.at(-1).state.x === "" && B.acts.at(-1).state.o === "u_bia", "sair da call libera o lugar");
    await ask(B, "act:start", { type: "yt" });
    await ask(B, "act:state", { state: { vid: '"><script>', queue: ["dQw4w9WgXcQ", "<b>", 7], pos: "abc", playing: true, extra: "x" } });
    await sleep(100);
    const mus = B.acts.at(-1).state;
    ok(mus.vid === "" && mus.queue.length === 1 && mus.pos === 0 && !("extra" in mus), "música: só passam ids e números válidos");

    console.log("6) Backup em produção sem BACKUP_KEY");
    ok(/\[CRÍTICO\].*BACKUP_KEY/.test(out), "o servidor avisa ao ligar");
    let O = await sock(tok("owner"));
    const b = await ask(O, "admin:backup:now"); await sleep(400);
    ok(b.backup && b.backup.ok && mails.length === 0, "a cópia interna é feita, mas nada sai por e-mail", mails.length);
    const l = await ask(O, "admin:backups");
    ok(l.blocked === true && l.mail && !l.mail.ok && /BACKUP_KEY/.test(l.mail.error), "o painel explica o bloqueio");
    for (const s of [A, B, O]) s.close();
    app.kill(); await sleep(800);
    await boot({ BACKUP_KEY: "chave-de-teste" });
    O = await sock(tok("owner"));
    await ask(O, "admin:backup:now"); await sleep(500);
    const raw = mails[0] && Buffer.from(mails[0].attachments[0].content, "base64");
    ok(mails.length === 1 && raw.subarray(0, 4).toString() === "AXB1" && !/\[CRÍTICO\]/.test(out), "com a chave, o e-mail vai criptografado");
    O.close();
  } catch (e) { failN++; console.log("  FALHA inesperada", e, out.slice(-1500)); }
  console.log(`\n${pass} ok, ${failN} falha(s)`);
  try { app.kill(); } catch {}
  process.exit(failN ? 1 : 0);
})();
