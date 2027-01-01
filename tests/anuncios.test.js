// VIP por anúncio: regras (lib/anuncios.js), rotas do servidor e convivência com os planos pagos.
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), crypto = require("node:crypto"), { spawn } = require("node:child_process");
const { io } = require("socket.io-client");
const A = require("../lib/anuncios");
const APPDIR = path.join(__dirname, ".."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "auryx-ads-")), PORT = 4671, sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, failN = 0, app, out = "";
const ok = (c, m, x = "") => { if (c) { pass++; console.log("  OK    " + m); } else { failN++; console.log("  FALHA " + m, JSON.stringify(x)); } };
const H = 3600e3, T = Date.parse("2026-12-29T15:00:00Z"), CFG = { on: true, client: "ca-pub-1234567890123456", slot: "1234567890", hours: 1, daily: 3, test: true, contact: "" };

console.log("1) Regras");
ok(A.clean({ client: "pub-1234567890123456", slot: " 99887766 " }).cfg.client === "ca-pub-1234567890123456", "aceita o ID como o Google mostra (pub-…)");
ok([{ client: "x" }, { slot: "1<script>" }, { contact: "a@b" }, { on: true }].every(i => A.clean(i).error), "recusa ID, bloco e e-mail tortos, e ligar sem os IDs");
ok(A.clean({ hours: 999, daily: -4 }).cfg.hours === 24 && A.clean({ hours: 999, daily: -4 }).cfg.daily === 1 && A.clean({}).cfg.on === false, "limites de horas e de anúncios; começa desligado");
ok(A.dayOf(Date.parse("2026-12-30T02:59:00Z")) === "2026-12-29" && A.dayOf(Date.parse("2026-12-30T03:00:00Z")) === "2026-12-30", "o dia vira à meia-noite de Brasília");
{
  const u = { emailVerified: true };
  A.reward(u, CFG, T); ok(u.plan.tier === "plus" && u.plan.until === T + H && A.status(u, CFG, T).left === 2, "um anúncio = uma hora de VIP");
  A.reward(u, CFG, T + 60e3); A.reward(u, CFG, T + 120e3); ok(u.plan.until === T + 3 * H && A.status(u, CFG, T + 130e3).why === "day", "as horas somam até o limite do dia");
  ok(A.status(u, CFG, T + 24 * H).left === 3, "no outro dia o limite volta");
  const big = { ...CFG, hours: 20, daily: 10 }, w = { emailVerified: true }; A.reward(w, big, T); A.reward(w, big, T); A.reward(w, big, T); ok(w.plan.until === T + 40 * H && A.status(w, big, T).why === "full", "junta no máximo dois prêmios (ou 24 horas, com prêmios pequenos)");
  ok(A.status({ emailVerified: true, plan: { tier: "pro", until: T + H } }, CFG, T).why === "paid" && A.status({}, CFG, T).why === "email", "quem já paga ou não confirmou o e-mail não usa");
  const p = { emailVerified: true, plan: { tier: "max", until: T - H } }; A.reward(p, CFG, T); ok(p.plan.prev.tier === "max", "guarda qual foi o último plano pago");
  const k = A.createTokens(), c1 = k.create("u", T), c2 = k.create("u", T);
  ok(!k.get(c1, T) && k.finish(c2, T).error === "cedo" && (k.begin(c2, T), k.finish(c2, T + 1000).error === "cedo") && k.finish(c2, T + 6000).uid === "u" && k.finish(c2, T + 7000).error === "link", "código: um por pessoa, tempo mínimo e uso único");
  const c3 = k.create("v", T); ok(!k.get(c3, T + 16 * 60e3) && k.size === 0, "código vence em 15 minutos");
  // a regra pedida: 5 anúncios válidos = 24 horas
  const P = { ...CFG, pack: 5, hours: 24, daily: 5 }, x = { emailVerified: true }, r = [1, 2, 3, 4].map(i => A.reward(x, P, T + i * 60e3));
  ok(r.every(v => v === null) && !x.plan && A.status(x, P, T + 5 * 60e3).seen === 4, "4 de 5 anúncios: ainda não ganha nada, e a contagem fica");
  const pl = A.reward(x, P, T + 6 * 60e3); ok(pl && pl.until === T + 6 * 60e3 + 24 * H && x.ad.k === 0 && x.adLog.length === 1 && x.adLog[0].h === 24, "o 5º solta 24 horas, uma vez só, e fica no histórico");
  const y = { emailVerified: true }; for (let i = 0; i < 3; i++) A.reward(y, { ...P, daily: 3 }, T); ok(A.status(y, { ...P, daily: 3 }, T).why === "day" && A.status(y, P, T + 24 * H).seen === 3, "o que já foi visto continua contando no dia seguinte");
  ok(A.upgrade(undefined).pack === 5 && A.upgrade({ on: false, client: "", hours: 1, daily: 5 }).hours === 24, "quem nunca configurou começa com 5 anúncios = 24 horas");
  const v = A.upgrade({ on: true, client: CFG.client, slot: CFG.slot, hours: 2, daily: 4 }); ok(v.pack === 1 && v.hours === 2 && v.on, "quem já tinha ligado não tem a regra trocada sem saber");
  const store = {}, k1 = A.createTokens(() => store), cod = k1.create("u", T); k1.begin(cod, T);
  ok(!JSON.stringify(store).includes(cod) && A.createTokens(() => JSON.parse(JSON.stringify(store))).finish(cod, T + 6000).uid === "u", "o código sobrevive a um reinício, e no banco fica só o resumo dele");
}

const tok = n => crypto.createHash("sha256").update("d" + n).digest("base64url"), keyOf = t => crypto.createHash("sha256").update(t).digest("base64url"), now = Date.now();
const mk = (n, x) => ({ id: "u_" + n, username: n, email: n + "@t.local", emailVerified: true, color: "#7c5cff", avatar: "", about: "", status: "online", salt: "x", hash: "00", created: now, ...x });
const sock = n => new Promise((r, no) => { const s = io(`http://127.0.0.1:${PORT}`, { auth: { token: tok(n), v: 4 }, transports: ["websocket"], reconnection: false }); s.notes = []; s.on("plan:notice", x => s.notes.push(x)); s.on("me:update", x => { s.me = x.me; }); s.on("ready", d => { s.ready = d; r(s); }); s.on("connect_error", no); });
const ask = (s, ev, d) => new Promise(r => s.timeout(15000).emit(ev, d || {}, (e, x) => r(e ? { error: "timeout" } : x || {})));
const post = async (step, c) => { const r = await fetch(`http://127.0.0.1:${PORT}/api/anuncio/${step}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ c }) }); return { http: r.status, ...(await r.json()) }; };
(async () => {
  try {
    fs.writeFileSync(path.join(TMP, "nexora.json"), JSON.stringify({ users: { u_duduzinho5455: mk("duduzinho5455"), u_ana: mk("ana"), u_bia: mk("bia", { plan: { tier: "pro", since: now, until: now + 5 * 86400e3 } }), u_leo: mk("leo", { emailVerified: false }), u_rui: mk("rui", { ad: { d: A.dayOf(now), n: 4, total: 4, k: 4 } }) },
      sessions: Object.fromEntries(["duduzinho5455", "ana", "bia", "leo", "rui"].map(n => [keyOf(tok(n)), { userId: "u_" + n, created: now, last: now }])), servers: {}, invites: {}, messages: {}, dms: {}, files: {}, orders: {}, migrations: ["2026-11-auryx-nexos", "2026-11-mod-santhsz", "2026-12-jogos-e-calls", "2026-12-musica-e-tela"] }));
    const ligar = async () => {
      out = "";
      app = spawn(process.execPath, [path.join(APPDIR, "server.js")], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PORT: String(PORT), DATA_DIR: TMP, DATABASE_URL: "", RENDER: "", RESEND_API_KEY: "", ADMIN_USERS: "", BACKUP_KEY: "k", AUTH_RATE_LIMIT: "60" } });
      app.stdout.on("data", d => (out += d)); app.stderr.on("data", d => (out += d));
      for (let i = 0; i < 80 && !/rodando em/.test(out); i++) await sleep(150);
    };
    await ligar();
    const O = await sock("duduzinho5455"), N = await sock("ana"), B = await sock("bia"), L = await sock("leo"), base = `http://127.0.0.1:${PORT}`;
    console.log("2) Desligado de fábrica");
    ok((await ask(N, "plans:get")).ads.on === false && /desligado/.test((await ask(N, "ads:link")).error) && (await fetch(base + "/ads.txt")).status === 404, "nada aparece para ninguém");
    ok(!!(await ask(N, "admin:settings:save", { ads: { on: true, client: CFG.client, slot: CFG.slot } })).error && !!(await ask(O, "admin:settings:save", { ads: { on: true } })).error, "só o ADM Supremo liga, e só com os IDs");
    const sv = await ask(O, "admin:settings:save", { ads: { on: true, client: "pub-1234567890123456", slot: CFG.slot, pack: 1, hours: 1, daily: 2, test: true, contact: "oi@auryx.com.br" } });
    ok(!sv.error && sv.settings.ads.on, "ligar no painel", sv.error);
    ok((await (await fetch(base + "/ads.txt")).text()).trim() === "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0", "ads.txt pronto para o Google");
    console.log("3) Ganhar VIP");
    ok(/plano ativo/.test((await ask(B, "ads:link")).error) && /e-mail/.test((await ask(L, "ads:link")).error), "plano pago e e-mail sem confirmar: explica o motivo");
    const link = (await ask(N, "ads:link")).url, code = link.split("#")[1];
    ok(link.startsWith("/vip-gratis#") && code.length === 32, "o código vai depois do #, fora dos registros", link);
    ok((await post("abrir", "inventado")).http === 410 && (await post("abrir", code)).slot === CFG.slot, "código inventado não entra");
    ok((await post("concluir", code)).code === "cedo", "concluir sem assistir: não conta");
    await post("comecar", code); ok((await post("concluir", code)).code === "cedo", "concluir na hora: não conta");
    await sleep(5200); const two = await Promise.all([post("concluir", code), post("concluir", code), post("concluir", code)]), win = two.filter(x => x.until);
    ok(win.length === 1 && Math.abs(win[0].until - Date.now() - H) < 5000 && win[0].left === 1, "três cliques juntos: uma hora só", two);
    await sleep(100); ok(N.me.plan === "plus" && N.me.planInfo.ad && N.notes.some(x => x.kind === "ad"), "o app recebe o VIP na hora");
    const pg = await ask(N, "plans:get"); ok(pg.mine.ad && !pg.log.length && (await ask(N, "ai:state")).limit === 15, "aparece como VIP grátis, com o limite menor da Aury");
    ok((await post("abrir", win[0].next)).left === 1, "já vem o link do próximo");
    await post("comecar", win[0].next); await sleep(5200); const l2 = await post("concluir", win[0].next); ok(l2.left === 0 && l2.next === "" && /meia-noite/.test((await ask(N, "ads:link")).error), "limite do dia");
    const us = (await ask(O, "admin:users", {})).users.find(u => u.username === "ana"); ok(us.planAd === true, "o painel mostra que é VIP por anúncio");
    await ask(O, "admin:grant", { userId: "u_ana", tier: "pro", days: 30 }); const p2 = (await ask(N, "plans:get")).mine;
    ok(p2.tier === "pro" && !p2.ad && Math.abs(p2.until - Date.now() - 30 * 86400e3) < 5000, "plano de verdade substitui o de anúncio, sem converter horas");
    ok(Object.values((await ask(O, "admin:settings")).settings.ads.days)[0] === 2, "contagem no painel");
    const h = await fetch(base + "/vip-gratis"), t = await h.text(); ok(h.status === 200 && !h.headers.get("content-security-policy-report-only") && /não personalizados/.test(t) && (await fetch(base + "/privacidade")).status === 200, "páginas públicas no ar");
    console.log("4) 5 anúncios = 24 horas, com o servidor caindo no meio do 5º");
    await ask(O, "admin:settings:save", { ads: { pack: 5, hours: 24, daily: 5 } });
    const R = await sock("rui"), lk = await ask(R, "ads:link"), cod = lk.url.split("#")[1];
    ok(lk.pack === 5 && lk.seen === 4 && lk.hours === 24 && (await post("abrir", cod)).seen === 4, "a pessoa sabe antes: são 5 anúncios, já viu 4", lk);
    await post("comecar", cod); await sleep(1600); for (const s of [O, N, B, L, R]) s.close();
    app.kill("SIGKILL"); await sleep(400); await ligar(); await sleep(Math.max(0, 3800));
    const g = await Promise.all([post("concluir", cod), post("concluir", cod)]), gw = g.filter(x => x.until);
    ok(gw.length === 1 && Math.abs(gw[0].until - Date.now() - 24 * H) < 8000 && gw[0].seen === 0, "o 5º anúncio vale mesmo com o reinício, e solta 24 horas uma vez só", g);
    const R2 = await sock("rui"), O2 = await sock("duduzinho5455"), fic = await ask(O2, "admin:user", { userId: "u_rui" });
    ok(R2.ready.me.planInfo.ad && fic.ads.total === 5 && fic.ads.log.length === 1 && fic.ads.log[0].h === 24, "VIP ativo, e o histórico aparece na ficha da pessoa", fic.ads);
    for (const s of [R2, O2]) s.close();
  } catch (e) { failN++; console.log("  FALHA inesperada", e, out.slice(-1200)); }
  if (/Erro interno|Error:/.test(out)) { failN++; console.log("  FALHA erro no servidor", out.slice(-1200)); }
  console.log(`\n${pass} ok, ${failN} falha(s)`);
  try { app.kill(); } catch {}
  process.exit(failN ? 1 : 0);
})();
