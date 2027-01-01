/**
 * Ajudante dos testes: sobe o server.js de verdade (com arquivo local ou PostgreSQL em memória),
 * com contas prontas, e conecta sockets. Nada aqui usa chave real nem o banco de produção.
 * APPDIR troca a pasta testada: é assim que o mesmo teste roda na versão antiga e na nova.
 */
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http"), net = require("node:net"), crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { io } = require("socket.io-client");
const APPDIR = process.env.APPDIR || path.join(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SALT = "ab".repeat(16), SENHA = "Senha1234";
let HASH = "";
const tok = n => crypto.createHash("sha256").update("t" + n).digest("base64url");
const chaveSessao = t => crypto.createHash("sha256").update(t).digest("base64url");

/** Banco com as contas pedidas (a primeira é sempre a do dono), um servidor com canal de texto e sala de voz. */
function dados(nomes, mais = {}) {
  HASH = HASH || crypto.scryptSync(SENHA, SALT, 64).toString("hex");
  const now = Date.now(), users = {}, sessions = {};
  for (const n of ["dono", ...nomes]) {
    const id = "u_" + n;
    users[id] = { id, username: n === "dono" ? "duduzinho5455" : n, email: n + "@t.local", emailVerified: true, color: "#7c5cff", avatar: "", about: "", status: "online", salt: SALT, hash: HASH, created: now };
    sessions[chaveSessao(tok(n))] = { userId: id, created: now, last: now };
  }
  return { users, sessions, invites: {}, messages: {}, dms: {}, files: {}, orders: {},
    servers: { s1: { id: "s1", name: "Testes", icon: "", color: "#7c5cff", description: "", public: false, ownerId: "u_dono", created: now, members: Object.keys(users), channels: [{ id: "c1", name: "geral", type: "text", topic: "" }, { id: "v1", name: "voz", type: "voice", topic: "" }] } },
    migrations: ["2026-11-auryx-nexos", "2026-11-mod-santhsz", "2026-12-jogos-e-calls", "2026-12-musica-e-tela", "2026-12-dono-max", "2027-01-estabilidade"], ...mais };
}

async function subir({ porta, db, dir, env = {}, node = process.execPath, args = [], pasta = APPDIR }) {
  const TMP = dir || fs.mkdtempSync(path.join(os.tmpdir(), "auryx-t-"));
  if (db) fs.writeFileSync(path.join(TMP, "nexora.json"), JSON.stringify(db));
  const s = { porta, dir: TMP, out: "", url: `http://127.0.0.1:${porta}` };
  const proc = s.proc = spawn(node, [...args, path.join(pasta, "server.js")], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PORT: String(porta), DATA_DIR: TMP, DATABASE_URL: "", OLD_DATABASE_URL: "", RENDER: "", NODE_ENV: "development",
    AUTH_RATE_LIMIT: "100000", RESEND_API_KEY: "", GEMINI_API_KEY: "", ANTHROPIC_API_KEY: "", GROQ_API_KEY: "", ADMIN_USERS: "", BACKUP_KEY: "", DISCORD_CLIENT_ID: "", DISCORD_CLIENT_SECRET: "", ...env } });
  proc.stdout.on("data", d => (s.out += d)); proc.stderr.on("data", d => (s.out += d));
  for (let i = 0; i < 200 && !/rodando em/.test(s.out); i++) { if (proc.exitCode !== null) break; await sleep(100); }
  if (!/rodando em/.test(s.out)) throw new Error("o servidor não subiu: " + s.out.slice(-1500));
  s.parar = async sinal => { if (proc.exitCode !== null) return; const fim = new Promise(r => proc.on("exit", r)); proc.kill(sinal || "SIGTERM"); await Promise.race([fim, sleep(8000)]); };
  s.rss = () => { try { return +/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${proc.pid}/status`, "utf8"))[1] / 1024; } catch { return 0; } };
  s.pico = () => { try { return +/VmHWM:\s+(\d+)/.exec(fs.readFileSync(`/proc/${proc.pid}/status`, "utf8"))[1] / 1024; } catch { return 0; } };
  return s;
}
/** Socket já conectado. s.ev guarda tudo o que chegou: [evento, dados]. */
const conectar = (s, nome, extra = {}) => new Promise((ok, no) => {
  const k = io(s.url, { auth: { token: extra.token || tok(nome), v: 4 }, transports: ["websocket"], reconnection: false, ...extra.opcoes });
  k.ev = []; k.onAny((e, d) => k.ev.push([e, d])); k.viu = e => k.ev.filter(x => x[0] === e).map(x => x[1]);
  k.on("ready", d => { k.pronto = d; ok(k); }); k.on("connect_error", no);
});
const pedir = (k, ev, d) => new Promise(r => k.timeout(15000).emit(ev, d || {}, (e, x) => r(e ? { error: "tempo esgotado" } : x || {})));
/** Pedido HTTP simples. corpo: objeto (JSON) ou Buffer. */
const http_ = (s, metodo, caminho, { corpo, cab = {}, ip } = {}) => new Promise((ok, no) => {
  const json = corpo && !Buffer.isBuffer(corpo), dados_ = json ? Buffer.from(JSON.stringify(corpo)) : corpo;
  const q = http.request({ host: "127.0.0.1", port: s.porta, path: caminho, method: metodo, agent: false, headers: { ...(json ? { "content-type": "application/json" } : {}), ...(dados_ ? { "content-length": dados_.length } : {}), ...(ip ? { "x-forwarded-for": ip } : {}), ...cab } }, r => {
    const p = []; r.on("data", c => p.push(c)); r.on("end", () => { const b = Buffer.concat(p); let j = null; try { j = JSON.parse(b.toString()); } catch {} ok({ status: r.statusCode, cab: r.headers, corpo: b, json: j }); }); r.on("error", no);
  });
  q.on("error", no); q.end(dados_);
});
/** PostgreSQL em memória (PGlite) já com o estado gravado. Devolve { url, pool, parar }. */
async function banco({ porta, db }) {
  const { Pool } = require(path.join(APPDIR, "node_modules", "pg"));
  const proc = spawn(process.execPath, [path.join(__dirname, "pg-ctl.mjs"), String(porta)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ok, no) => { proc.stdout.on("data", d => { if (/PGLITE_READY/.test(d)) ok(); }); proc.on("exit", () => no(new Error("o PostgreSQL de teste não abriu"))); });
  const url = `postgres://postgres:postgres@127.0.0.1:${porta}/postgres`, pool = new Pool({ connectionString: url, max: 2 });
  pool.on("error", () => {});
  await pool.query("CREATE TABLE IF NOT EXISTS nexora_state (id INT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
  if (db) await pool.query("INSERT INTO nexora_state (id, data) VALUES (1, $1::jsonb)", [JSON.stringify(db)]);
  return { url, porta, pool, estado: async () => (await pool.query("SELECT data FROM nexora_state WHERE id = 1")).rows[0].data, parar: async () => { await pool.end().catch(() => {}); proc.kill(); } };
}
/** Fica entre o servidor e o banco: conta os bytes, pode atrasar cada pacote (imita um banco em outro país) e pode travar calada. */
async function ponte({ porta, alvo, atraso = 0 }) {
  const c = { enviado: 0, recebido: 0, url: `postgres://postgres:postgres@127.0.0.1:${porta}/postgres`, travada: false, zerar() { c.enviado = c.recebido = 0; } };
  const passar = (de, para, k) => de.on("data", d => { if (c.travada) return; c[k] += d.length; atraso ? setTimeout(() => para.writable && para.write(d), atraso) : para.write(d); });
  const srv = net.createServer(a => {
    const b = net.connect(alvo, "127.0.0.1");
    a.setNoDelay(true); b.setNoDelay(true);
    passar(a, b, "enviado"); passar(b, a, "recebido");
    for (const [x, y] of [[a, b], [b, a]]) { x.on("error", () => y.destroy()); x.on("close", () => setTimeout(() => y.destroy(), atraso + 50)); }
  });
  await new Promise(r => srv.listen(porta, "127.0.0.1", r));
  c.parar = () => srv.close();
  return c;
}
/** Contador de acertos e falhas no formato que o run-all.js entende. */
function placar() {
  let bons = 0, ruins = 0;
  return {
    ok(c, m, extra = "") { if (c) { bons++; console.log("  OK    " + m); } else { ruins++; console.log("  FALHA " + m + (extra !== "" ? "  [" + extra + "]" : "")); } },
    fim() { console.log(`\n${bons} ok, ${ruins} falha(s)`); return ruins ? 1 : 0; }
  };
}
module.exports = { APPDIR, SENHA, SALT, sleep, tok, chaveSessao, dados, subir, conectar, pedir, http: http_, banco, ponte, placar };
