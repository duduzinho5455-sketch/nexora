// Fila de música no servidor (lib/musica.js) e pelo socket, com disputas de verdade, e playlists por servidor.
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { io } = require("socket.io-client");
const M = require("../lib/musica");
const APPDIR = path.join(__dirname, ".."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "auryx-mus-")), PORT = 4670, sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, failN = 0;
const ok = (c, m, x = "") => { if (c) { pass++; console.log("  OK    " + m); } else { failN++; console.log("  FALHA " + m, JSON.stringify(x)); } };
const yt = n => "vid" + String(n).padStart(8, "0"), SP = "spotify:track:4uLU6hMCjMI75M1A2tKUQC";

console.log("1) Regras da fila");
{
  let n = 0, t = 1e6;
  const tr = (ref, by = "a") => ({ id: "t" + ++n, ...M.parse(ref), title: "", img: "", by });
  const go = (s, m, u = "a", c = {}) => { const r = M.apply(s, u, m, { t, people: 2, leader: u === "a", ...c }); if (r.error) throw new Error(r.error); return r.state; };
  ok(M.parse(yt(1)).source === "youtube" && M.parse(SP).source === "spotify" && ![null, 7, "x", "https://mal.com", SP + "<b>", "spotify:user:abcdefghijk"].some(M.parse), "só ids válidos do YouTube e do Spotify");
  let s = go(M.create(), { op: "enqueue", tracks: [tr(yt(1)), tr(SP), tr(yt(3)), tr(yt(4))] });
  ok(s.now.ref === yt(1) && s.playing && s.queue.map(x => x.source).join() === "spotify,youtube,youtube", "a primeira toca e as outras esperam, com as duas fontes misturadas");
  const first = s.now.id;
  s = go(s, { op: "skip", from: first }); const again = go(s, { op: "skip", from: first }, "b");
  ok(s.now.source === "spotify" && again === s, "duas pessoas pulando juntas pulam uma vez só");
  s = go(s, { op: "reorder", id: s.queue[1].id, to: 0 }); ok(s.queue[0].ref === yt(4), "reordenar");
  s = go(s, { op: "remove", id: s.queue[0].id }); ok(s.queue.length === 1 && go(s, { op: "remove", id: "nada" }) === s, "tirar da fila (e tirar o que já saiu não faz nada)");
  s = go(s, { op: "dur", from: s.now.id, dur: 30 }); s = go(s, { op: "dur", from: s.now.id, dur: 200 }, "b"); ok(s.dur === 200 && go(s, { op: "dur", from: s.now.id, dur: 90 }) === s, "vale a maior duração informada");
  t += 30e3; ok(go(s, { op: "ended", from: s.now.id }) === s, "quem só ouviu a prévia de 30 s não corta a música dos outros");
  t += 169e3; ok(go(s, { op: "ended", from: s.now.id }).now.ref === yt(3), "no fim de verdade, passa para a próxima");
  s = go(s, { op: "pause", from: s.now.id }); t += 60e3; ok(!s.playing && M.position(s, t) === 199 && M.remaining(s, t) === 0, "pausada, a posição não anda");
  s = go(s, { op: "play", from: s.now.id }); s = go(s, { op: "seek", from: s.now.id, pos: 9999 }); ok(s.pos === 200, "a posição respeita a duração");
  s = go(s, { op: "jump", id: s.queue[0].id }); ok(s.now.ref === yt(3) && !s.queue.length, "tocar agora uma da fila");
  const f1 = go(s, { op: "fail", from: s.now.id }, "a", { people: 4 }), f2 = go(f1, { op: "fail", from: s.now.id }, "a", { people: 4 }), f3 = go(f2, { op: "fail", from: s.now.id }, "b", { people: 4 });
  ok(f1.now && f2.now && !f3.now && !("fails" in M.view(f1)), "vídeo bloqueado: só pula quando metade da call não consegue abrir");
  s = go(M.create(), { op: "enqueue", tracks: Array.from({ length: 150 }, (_, i) => tr(yt(i))) }); ok(s.queue.length === M.MAX_QUEUE && M.apply(s, "a", { op: "enqueue", tracks: [tr(yt(1))] }, { t }).error, "limite de 100 na fila");
}

const tok = n => crypto.createHash("sha256").update("m" + n).digest("base64url"), keyOf = t => crypto.createHash("sha256").update(t).digest("base64url"), now = Date.now();
let out = "", app;
const mk = (id, n) => ({ id, username: n, email: n + "@t.local", emailVerified: true, color: "#7c5cff", avatar: "", about: "", status: "online", salt: "x", hash: "00", created: now });
const boot = async () => {
  app = spawn(process.execPath, [path.join(APPDIR, "server.js")], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PORT: String(PORT), DATA_DIR: TMP, DATABASE_URL: "", RENDER: "", RESEND_API_KEY: "", YOUTUBE_API_KEY: "", ADMIN_USERS: "", BACKUP_KEY: "k" } });
  out = ""; app.stdout.on("data", d => (out += d)); app.stderr.on("data", d => (out += d));
  for (let i = 0; i < 80 && !/rodando em/.test(out); i++) await sleep(150);
};
const sock = n => new Promise((r, no) => { const s = io(`http://127.0.0.1:${PORT}`, { auth: { token: tok(n), v: 4 }, transports: ["websocket"], reconnection: false }); s.st = null; s.revs = []; s.on("act", a => { s.st = a.state; if (a.state && a.state.rev) s.revs.push(a.state.rev); }); s.on("ready", d => { s.ready = d; r(s); }); s.on("connect_error", no); });
const ask = (s, ev, d) => new Promise(r => s.timeout(15000).emit(ev, d || {}, (e, x) => r(e ? { error: "timeout" } : x || {})));

(async () => {
  try {
    fs.writeFileSync(path.join(TMP, "nexora.json"), JSON.stringify({
      users: { u_owner: mk("u_owner", "dona"), u_ana: mk("u_ana", "ana"), u_bia: mk("u_bia", "bia") }, sessions: Object.fromEntries(["owner", "ana", "bia"].map(n => [keyOf(tok(n)), { userId: "u_" + n, created: now, last: now }])),
      servers: { s1: { id: "s1", name: "T", icon: "", color: "#7c5cff", description: "", public: false, ownerId: "u_owner", created: now, members: ["u_owner", "u_ana", "u_bia"], channels: [{ id: "v1", name: "voz", type: "voice", topic: "" }] } },
      invites: {}, messages: {}, dms: { d1: { id: "d1", members: ["u_ana", "u_bia"], created: now } }, files: {}, orders: {}, migrations: ["2026-11-auryx-nexos", "2026-11-mod-santhsz", "2026-12-jogos-e-calls", "2026-12-musica-e-tela"]
    }));
    await boot();
    console.log("2) Disputas pelo socket");
    let O = await sock("owner"), A = await sock("ana"), B = await sock("bia");
    ok(A.ready.musicSearch === false, "o app sabe que a busca por nome está desligada");
    for (const s of [O, A, B]) await ask(s, "voice:join", { channelId: "v1" });
    await ask(A, "act:start", { type: "music" });
    ok(!!(await ask(A, "music:add", { ref: '"><img src=x>' })).error && !!(await ask(A, "music:op", { op: "enqueue", tracks: [{ ref: "x" }] })).error && !!(await ask(A, "act:state", { state: { queue: ["x"] } })).error, "entrada inválida ou estado pronto: recusado");
    const refs = Array.from({ length: 24 }, (_, i) => yt(i));
    const sent = []; await Promise.all(refs.map((ref, i) => { const s = [O, A, B][i % 3]; sent.push(ref); return ask(s, "music:add", { ref }); }));
    await sleep(150);
    const all = [A.st.now, ...A.st.queue].map(x => x.ref);
    ok(all.length === 24 && new Set(all).size === 24, "24 músicas pedidas ao mesmo tempo por 3 pessoas: nenhuma se perde", all.length);
    ok(JSON.stringify(A.st) === JSON.stringify(B.st) && JSON.stringify(B.st) === JSON.stringify(O.st), "todo mundo vê a mesma fila, na mesma ordem");
    ok(A.revs.every((x, i) => !i || x > A.revs[i - 1]), "as versões chegam em ordem");
    const cur = A.st.now.id, second = A.st.queue[0].id;
    await Promise.all([O, A, B].map(s => ask(s, "music:op", { op: "skip", from: cur }))); await sleep(80);
    ok(A.st.now.id === second && A.st.queue.length === 22, "três toques em \"próxima\" juntos: anda uma só");
    await Promise.all([ask(A, "music:op", { op: "remove", id: A.st.queue[3].id }), ask(B, "music:add", { ref: SP }), ask(O, "music:op", { op: "reorder", id: A.st.queue[5].id, to: 0 })]); await sleep(80);
    ok(A.st.queue.length === 22 && A.st.queue.at(-1).ref === SP, "tirar, adicionar e reordenar ao mesmo tempo: tudo vale");
    await ask(B, "act:start", { type: "music" }); await sleep(60); ok(A.st.queue.length === 22, "abrir a música de novo não zera a fila");
    for (const s of [O, A]) await ask(s, "music:op", { op: "dur", from: A.st.now.id, dur: 6 });
    const before = A.st.now.id; await sleep(7600);
    ok(A.st.now.id !== before && A.st.queue.length === 21, "o servidor passa a faixa sozinho quando ela acaba");

    console.log("3) Playlists do servidor");
    const sv = await ask(A, "playlist:save", { name: "  Noite de <b>jogo</b> " });
    ok(!sv.error && sv.list.count === 22 && sv.list.edit, "salva a fila atual (a que toca e as que esperam)", sv);
    ok(/Já existe/.test((await ask(B, "playlist:save", { name: "noite de <B>JOGO</b>" })).error) && /nome/.test((await ask(B, "playlist:save", { name: " " })).error), "nome repetido ou vazio: recusado");
    const lb = (await ask(B, "playlist:list")).lists[0], lo = (await ask(O, "playlist:list")).lists[0];
    ok(!lb.edit && lo.edit && !!(await ask(B, "playlist:delete", { id: lb.id })).error && !!(await ask(B, "playlist:rename", { id: lb.id, name: "x1" })).error, "só quem criou ou quem cuida dos canais altera");
    const rn = await ask(O, "playlist:rename", { id: lb.id, name: "Sexta" }); ok(!rn.error, "a dona do servidor renomeia", rn);
    await ask(A, "music:op", { op: "clear" }); const ld = await ask(B, "playlist:load", { id: lb.id }); await sleep(80); ok(ld.count === 22 && A.st.queue.length === 22, "pôr na fila", [ld, A.st && A.st.queue.length, !!(A.st && A.st.now)]);
    await ask(B, "playlist:load", { id: lb.id, replace: true }); await sleep(80); ok(A.st.queue.length === 21 && A.st.now.by === "u_bia", "tocar no lugar da fila atual");
    for (const s of [O, A, B]) s.close(); app.kill(); await sleep(900);
    const srv = JSON.parse(fs.readFileSync(path.join(TMP, "nexora.json"), "utf8")).servers.s1;
    ok(srv.playlists.length === 1 && srv.playlists[0].n === "Sexta" && JSON.stringify(srv.playlists).length < 2500, `gravada enxuta (${JSON.stringify(srv.playlists).length} bytes para 22 músicas)`);
    await boot(); A = await sock("ana"); B = await sock("bia");
    ok(!JSON.stringify(A.ready.servers).includes("playlists"), "as playlists não pesam na abertura do app");
    await ask(A, "voice:join", { channelId: "v1" }); ok((await ask(A, "playlist:list")).lists[0].name === "Sexta", "continua lá depois de reiniciar o servidor");
    ok(!(await ask(A, "playlist:delete", { id: lb.id })).error && !(await ask(A, "playlist:list")).lists.length, "excluir");
    await ask(A, "voice:join", { channelId: "d1" }); ok(/servidores/.test((await ask(A, "playlist:list")).error), "em call privada explica que playlist é do servidor");
    A.close(); B.close();
  } catch (e) { failN++; console.log("  FALHA inesperada", e, out.slice(-1500)); }
  if (/Erro interno|Error:/.test(out)) { failN++; console.log("  FALHA erro no servidor", out.slice(-1500)); }
  console.log(`\n${pass} ok, ${failN} falha(s)`);
  try { app.kill(); } catch {}
  process.exit(failN ? 1 : 0);
})();
