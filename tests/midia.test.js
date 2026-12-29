// Regras de mídia (public/midia.js) e servidores ICE (lib/ice.js).
"use strict";
const crypto = require("node:crypto");
const M = require("../public/midia"), { createIce } = require("../lib/ice");
let pass = 0, failN = 0;
const ok = (c, m, x = "") => { if (c) { pass++; console.log("  OK    " + m); } else { failN++; console.log("  FALHA " + m, JSON.stringify(x)); } };
const names = l => l.map(x => x.replace("video/", "")).join(" ");

console.log("1) Codecs");
const all = { AV1: "hw", H265: "hw", VP9: "hw", H264: "hw", VP8: "sw" }, plays = { AV1: "hw", H265: "hw", VP9: "sw", H264: "hw", VP8: "sw" };
ok(names(M.codecOrder({ mode: "motion", enc: all, dec: plays })).startsWith("AV1 H265 H264"), "placa dos dois lados: AV1, H.265 e depois H.264");
ok(names(M.codecOrder({ mode: "motion", enc: { ...all, AV1: "sw" }, dec: plays, cores: 16 })).startsWith("H265"), "jogo: AV1 só pelo processador fica de fora da frente");
ok(names(M.codecOrder({ mode: "detail", enc: { AV1: "sw" }, dec: plays, viewers: 1, cores: 12 })).startsWith("AV1"), "texto com 1 espectador e PC forte: AV1 pelo processador");
ok(names(M.codecOrder({ mode: "detail", enc: { AV1: "sw" }, dec: plays, viewers: 3, cores: 12 })).startsWith("VP9"), "com 3 espectadores não (cada um é um codificador)");
ok(names(M.codecOrder({ mode: "motion", enc: all, dec: { ...plays, AV1: "", H265: "" } })).startsWith("H264"), "quem assiste não decodifica: cai para H.264");
ok(names(M.codecOrder({ mode: "motion", enc: all })).startsWith("H264"), "app antigo não informa: não arrisca");
ok(names(M.codecOrder({ mode: "auto", enc: { H264: "hw" }, dec: plays })).startsWith("H264") && names(M.codecOrder({ mode: "auto", enc: {}, dec: plays })).startsWith("VP9"), "automático escolhe pela placa");
ok(["motion", "detail", "auto"].every(mode => new Set(M.codecOrder({ mode, enc: all, dec: plays })).size === 5), "nenhum codec se repete ou some");
const caps = ["VP8", "rtx", "VP9", "H264", "rtx", "AV1", "red", "ulpfec", "flexfec-03", "H265"].map((c, i) => ({ mimeType: "video/" + c, i }));
const sorted = M.sortCodecs(caps, ["video/AV1", "video/VP9"]);
ok(sorted.length === caps.length && sorted.slice(0, 2).map(c => c.mimeType).join() === "video/AV1,video/VP9" && ["rtx", "red", "ulpfec", "flexfec-03"].every(c => sorted.some(x => x.mimeType.endsWith(c))), "reordena sem tirar reenvio (NACK/RTX) nem FEC");

console.log("2) Buffer de quem assiste");
let b = M.bufferTarget(null, null, false), t = { recv: 0, lost: 0, freezes: 0, jitter: 0 };
const step = d => { t = { recv: t.recv + 300, lost: t.lost + (d.lost || 0), freezes: t.freezes + (d.freeze || 0), jitter: d.jitter || .005 }; b = M.bufferTarget(b, t, d.ctrl); return b.ms; };
ok(b.ms === 300, "começa em 300 ms");
step({}); ok(step({ lost: 30 }) === 350 && step({ freeze: 1 }) === 450 && step({ freeze: 1 }) === 500 && step({ freeze: 3 }) === 500, "sobe com perda e travada, até 500 ms");
for (let i = 0; i < 19; i++) step({}); ok(b.ms === 500 && step({}) === 450, "desce devagar depois de 20 s bons");
ok(step({ ctrl: true }) === 40 && step({}) === 300, "controlando o PC do outro: 40 ms; ao soltar volta a 300");

b = M.bufferTarget(null, null, false); b = M.bufferTarget(b, { recv: 0, lost: 0, freezes: 0, jitter: 0, fps: 5 }, false);
ok(M.bufferTarget(b, { recv: 40, lost: 0, freezes: 2, jitter: .2, fps: 5 }, false).ms === 300, "tela parada a 5 quadros não é confundida com travada");

console.log("3) Tela parada e em movimento");
const run = (m, secs, kb, frames, fps) => { for (let i = 0; i < secs; i++) { m._ = m._ || { t: 0, bytes: 0, frames: 0, w: 1920, h: 1080 }; m._ = { ...m._, t: m._.t + 1, bytes: m._.bytes + kb * 1000, frames: m._.frames + frames, fps }; m.feed(m._); } return m; };
let m = run(new M.Motion(), 3, 10, 30, 30); ok(!m.still, "não decide com menos de 3 s");
run(m, 2, 10, 30, 30); ok(m.still && !m.busy, "aula ou leitura: parada depois de 3 s");
run(m, 1, 90, 5, 30); ok(!m.still, "mexeu: sai do modo parado em 1 s, mesmo a 5 quadros");
run(m, 5, 700, 30, 30); ok(m.busy, "vídeo ou jogo contínuo: prioriza fluidez");
run(m, 4, 0, 0, 0); ok(m.still && !m.busy, "sem quadro novo da captura também conta como parada");
m = run(new M.Motion(), 8, 700, 30, 30); run(m, 3, 60, 12, 12); ok(!m.busy && !m.still, "vídeo parou: sai do modo de fluidez antes de virar parada");
m = run(new M.Motion(), 12, 25, 30, 30); ok(!m.busy, "digitar ou mover o mouse não vira \"jogo\"");
const q = { w: 1920, h: 1080, fps: 60, br: 1e7 }, e = o => M.screenEncoding({ q, srcH: 1080, ...o });
ok(e({}).maxFramerate === 60 && e({ still: true }).maxFramerate === 5 && e({ still: true }).maxBitrate === 2e6, "parada: 5 quadros por segundo e menos banda");
ok(e({ viewers: 4 }).maxBitrate === 5e6 && e({ viewers: 99 }).maxBitrate === 15e5, "a banda é dividida entre quem assiste, com piso de 1,5 Mbps");
ok(e({ viewer: { h: 540 } }).scaleResolutionDownBy === 2 && e({ viewer: { slow: true } }).maxBitrate === 12e5, "respeita a tela e a rede de quem assiste");
ok(M.layers(e({}), false).length === 1 && M.layers(e({}), true).map(l => l.rid + l.scaleResolutionDownBy).join() === "q4,h2,f1", "simulcast pronto: 3 camadas quando houver servidor de mídia");

console.log("4) Servidores ICE");
ok(createIce({}).serversFor("u")[0].urls.length === 3 && !createIce({}).hasTurn && createIce({}).mode === "malha", "sem configurar: só STUN, em malha");
const fixo = createIce({ TURN_URLS: "turn:a:3478, turns:a:5349", TURN_USERNAME: "u", TURN_CREDENTIAL: "s" }).serversFor("x")[1];
ok(fixo.urls.length === 2 && fixo.username === "u" && fixo.credential === "s", "TURN com usuário fixo (como está hoje)");
ok(createIce({ TURN_URL: "turn:b", TURN_USER: "k", TURN_PASS: "p" }).serversFor("x")[1].username === "k", "nomes antigos continuam valendo");
const own = createIce({ TURN_URLS: "turn:br:3478", TURN_SECRET: "seg", TURN_TTL: "3600" }, () => 1e12).serversFor("u_ana")[1];
ok(own.username === "1000003600:u_ana" && own.credential === crypto.createHmac("sha1", "seg").update(own.username).digest("base64") && !JSON.stringify(own).includes("seg\""), "TURN próprio: senha que vence, sem mostrar o segredo");
console.log(`\n${pass} ok, ${failN} falha(s)`);
process.exit(failN ? 1 : 0);
