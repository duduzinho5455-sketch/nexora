// Proteções de conta e de memória, contra o servidor de verdade (modo arquivo) e um Resend falso:
// código de recuperação, senha por dentro da conta, IPv6, envios em paralelo, avisos depois de sair, toque repetido,
// conexões por conta, volta para a call em rede instável e tamanho da lousa.
"use strict";
const fs = require("node:fs"), path = require("node:path"), http = require("node:http"), crypto = require("node:crypto");
const S = require("./servidor"), { sleep, pedir, conectar, tok } = S, { ok, fim } = S.placar();
const PORTA = 4710, MAIL = 4711;
const codigo = (uid, c) => crypto.createHash("sha256").update(uid + ":" + c).digest("hex");
const lerBanco = s => JSON.parse(fs.readFileSync(path.join(s.dir, "nexora.json"), "utf8"));
const aposGravar = async (s, f, ms = 4000) => { const fim_ = Date.now() + ms; for (;;) { let v = false; try { v = f(lerBanco(s)); } catch {} if (v || Date.now() > fim_) return v; await sleep(150); } };

let recusar = false; const mails = [];
const mail = http.createServer((q, r) => { let d = ""; q.on("data", c => (d += c)); q.on("end", () => { r.setHeader("content-type", "application/json"); if (recusar) { r.statusCode = 500; return r.end("{}"); } mails.push(JSON.parse(d)); r.end('{"id":"1"}'); }); });

(async () => {
  let s;
  try {
    await new Promise(r => mail.listen(MAIL, "127.0.0.1", r));
    const now = Date.now(), nomes = ["ana", "bia", "caio", "duda", "eva", "fabi", "gil", "hugo"];
    const db = S.dados(nomes);
    db.admins = ["u_gil"]; db.mods = ["u_hugo"];
    const dm = "d." + ["u_ana", "u_bia"].sort().join(".");
    db.dms[dm] = { id: dm, members: ["u_ana", "u_bia"], created: now };
    db.users.u_ana.rc = { h: codigo("u_ana", "123456"), exp: now + 15 * 60e3, tries: 0, email: "ana@t.local", sent: now - 60e3 };
    db.users.u_caio.codes = Array.from({ length: 5 }, (_, i) => now - (i + 2) * 60e3);      // já pediu 5 códigos na última hora
    s = await S.subir({ porta: PORTA, db, env: { TRUST_PROXY: "1", RESEND_API_KEY: "falsa", RESEND_API_URL: `http://127.0.0.1:${MAIL}` } });
    const post = (c, corpo, ip) => S.http(s, "POST", c, { corpo, ip });

    console.log("1) Código de recuperação de senha");
    const r = [];
    for (let i = 0; i < 5; i++) r.push(await post("/api/account/reset", { email: "ana@t.local", code: String(200000 + i), password: "Nova12345" }, "9.9.9.1"));
    await post("/api/account/forgot", { email: "ana@t.local" }, "9.9.9.1");
    for (let i = 0; i < 5; i++) r.push(await post("/api/account/reset", { email: "ana@t.local", code: String(300000 + i), password: "Nova12345" }, "9.9.9.1"));
    const passaram = r.filter(x => x.status === 400).length;
    ok(passaram <= 5, "pedir outro código não zera os chutes de quem está errando", `${passaram} chutes aceitos de 10`);
    const n0 = mails.length;
    await post("/api/account/forgot", { email: "caio@t.local" }, "9.9.9.2");
    ok(mails.length === n0, "no máximo 5 códigos por hora para a mesma conta", `${mails.length - n0} e-mail enviado`);
    recusar = true;
    await post("/api/account/forgot", { email: "duda@t.local" }, "9.9.9.3");
    recusar = false;
    await sleep(1800);                       // dá tempo de gravar
    ok(!lerBanco(s).users.u_duda.rc, "código que não chegou por e-mail não fica valendo");
    await post("/api/account/forgot", { email: "eva@t.local" }, "9.9.9.4");
    const cod = (/\d{6}/.exec((mails.at(-1) || {}).subject || "") || [])[0];
    const certo = await post("/api/account/reset", { email: "eva@t.local", code: cod, password: "Nova12345" }, "9.9.9.4");
    ok(certo.status === 200 && certo.json.token, "quem recebeu o código continua trocando a senha normalmente", JSON.stringify(certo.json));

    console.log("2) Senha por dentro da conta");
    const A = await conectar(s, "ana");
    let aceitos = 0;
    for (let i = 0; i < 12; i++) if (/incorreta/.test((await pedir(A, "account:email", { email: "x@t.local", password: "chute" + i })).error || "")) aceitos++;
    ok(aceitos <= 5, "trocar e-mail: chutar a senha para na 5ª tentativa", `${aceitos} de 12`);
    aceitos = 0;
    for (let k = 0; k < 3; k++) {
      const B = await conectar(s, "bia");
      for (let i = 0; i < 5; i++) if (/está errada/.test((await pedir(B, "account:password", { current: "chute" + k + i, next: "Nova12345" })).error || "")) aceitos++;
      B.close();
    }
    ok(aceitos <= 5, "trocar senha: reconectar não libera mais tentativas", `${aceitos} de 15`);

    // todas ao mesmo tempo, com a certa por último: se ela passar, as 39 anteriores foram testadas sem bloqueio nenhum
    const C = await conectar(s, "caio"), juntos = await Promise.all(Array.from({ length: 40 }, (_, i) => pedir(C, "account:email", { email: "x@t.local", password: i < 39 ? "junto" + i : S.SENHA })));
    ok(/Muitas senhas/.test(juntos[39].error || ""), "40 senhas de uma vez, dentro da conta: a 40ª nem é testada", juntos[39].error || "senha certa aceita");
    C.close();
    const login = await Promise.all(Array.from({ length: 40 }, (_, i) => post("/api/login", { username: "caio", password: i < 39 ? "junto" + i : S.SENHA }, "7.7.7.7")));
    ok(login[39].status === 429, "40 senhas de uma vez, na tela de entrar: a 40ª nem é testada", "resposta " + login[39].status);

    console.log("3) Endereço IPv6");
    const v6 = [];
    for (let i = 0; i < 12; i++) v6.push((await post("/api/login", { username: "fabi", password: "errada" + i }, `2804:14c:65a1:4e5f::${(i + 1).toString(16)}`)).status);
    ok(v6.filter(x => x === 401).length <= 5, "trocar o final do IPv6 não escapa do bloqueio", v6.join(" "));
    ok((await post("/api/login", { username: "fabi", password: S.SENHA }, "2804:14c:65a1:9999::1")).status === 200, "a dona da conta entra de outra rede");

    console.log("4) Envios em paralelo");
    const grande = Buffer.alloc(8 * 1024 * 1024 - 64, 1), cab = n => ({ authorization: "Bearer " + tok(n), "content-type": "application/octet-stream", "x-file-name": "a.bin" });
    const ram0 = s.rss(), t0 = Date.now();
    const env = await Promise.all(Array.from({ length: 40 }, () => S.http(s, "POST", "/api/upload", { corpo: grande, cab: cab("caio") }).catch(e => ({ status: 0, e: e.code }))));
    const foram = env.filter(x => x.status === 200).length, pico = s.pico();
    console.log(`        memória: ${ram0.toFixed(0)} MB parado, pico de ${pico.toFixed(0)} MB com 40 envios de 8 MB de uma conta grátis (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    if (pico) ok(pico - ram0 < 220, "40 envios ao mesmo tempo não enchem a memória", `+${(pico - ram0).toFixed(0)} MB`);
    ok(foram * grande.length <= 250 * 1048576, "o limite de 250 MB por hora vale também para envios ao mesmo tempo", `${foram} aceitos = ${(foram * 8)} MB`);
    const dez = await Promise.all(Array.from({ length: 10 }, (_, i) => S.http(s, "POST", "/api/upload", { corpo: Buffer.alloc(300000, i), cab: cab("duda") })));
    ok(dez.every(x => x.status === 200 && x.json.size === 300000), "10 arquivos numa mensagem (o máximo do app) sobem todos");
    const volta = await S.http(s, "GET", dez[3].json.url);
    ok(volta.status === 200 && volta.corpo.length === 300000 && volta.corpo.every(b => b === 3), "e o conteúdo guardado é o que foi enviado");

    // envio que para no meio (internet caiu, ou alguém segurando a fila de propósito): não pode ocupar a vez para sempre
    const net = require("node:net"), presos = Array.from({ length: 3 }, () => { const k = net.connect(PORTA, "127.0.0.1"); k.on("error", () => {}); k.write(`POST /api/upload HTTP/1.1\r\nhost: x\r\nauthorization: Bearer ${tok("duda")}\r\ncontent-type: text/plain\r\nx-file-name: a.txt\r\ncontent-length: 5000000\r\n\r\ncomeço`); return k; });
    await sleep(400);
    const t1 = Date.now(), depois = await Promise.race([S.http(s, "POST", "/api/upload", { corpo: Buffer.from("oi"), cab: cab("duda") }), sleep(45000).then(() => ({ status: 0 }))]);
    ok(depois.status === 200, "envio parado no meio é encerrado e libera a vez", depois.status ? "" : "45 s esperando");
    console.log(`        o envio seguinte saiu em ${((Date.now() - t1) / 1000).toFixed(0)} s`);
    for (const k of presos) k.destroy();

    console.log("5) Avisos no aparelho (push)");
    const sub = h => ({ endpoint: `https://${h}/envio/abc`, keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } });
    for (const h of ["127.0.0.1", "localhost", "192.168.0.1", "roteador.lan"]) if (!(await pedir(A, "push:sub", { sub: sub(h) })).error) ok(false, "endereço interno aceito: " + h);
    ok(!!(await pedir(A, "push:sub", { sub: sub("127.0.0.1") })).error, "o servidor não aceita mandar avisos para dentro da própria rede");
    ok(!(await pedir(A, "push:sub", { sub: sub("fcm.googleapis.com") })).error, "o endereço do Chrome é aceito");
    const B = await conectar(s, "bia");
    await pedir(B, "push:sub", { sub: sub("fcm.googleapis.com") });
    ok(await aposGravar(s, d => (d.users.u_bia.push || []).length === 1 && !(d.users.u_ana.push || []).length), "outra conta no mesmo navegador: os avisos da conta anterior param de chegar nele");
    await pedir(B, "logout"); await sleep(200);
    ok(await aposGravar(s, d => !(d.users.u_bia.push || []).length), "depois de sair da conta, o aparelho não recebe mais mensagens dela");

    console.log("6) Toque de chamada repetido");
    const F = await conectar(s, "bia", { token: (await post("/api/login", { username: "bia", password: S.SENHA }, "1.1.1.1")).json.token });
    for (let i = 0; i < 6; i++) { await pedir(A, "voice:join", { channelId: dm }); await pedir(A, "voice:leave"); }
    await sleep(300);
    ok(F.viu("call:ring").length <= 2, "entrar e sair sem parar não faz o celular do outro tocar sem parar", `${F.viu("call:ring").length} toques em 6 tentativas`);

    console.log("7) Conexões por conta");
    const muitas = await Promise.all(Array.from({ length: 40 }, () => conectar(s, "fabi").catch(() => null)));
    const abertas = muitas.filter(Boolean);
    ok(abertas.length >= 15 && abertas.length <= 30, "uma conta não abre conexões sem limite", `${abertas.length} de 40`);
    abertas.forEach(x => x.close()); await sleep(300);
    ok(!!(await conectar(s, "fabi").then(x => (x.close(), true), () => false)), "fechou as antigas: volta a conectar");

    console.log("8) Internet que cai duas vezes seguidas durante a call");
    const g1 = await conectar(s, "eva", { token: certo.json.token });
    await pedir(g1, "voice:join", { channelId: "v1" });
    const id1 = g1.id; g1.io.engine.close(); await sleep(250);
    const g2 = await conectar(s, "eva", { token: certo.json.token });
    ok(!(await pedir(g2, "voice:resume", { oldSock: id1, channelId: "v1" })).error, "primeira volta: retoma a mesma call");
    g2.io.engine.close(); await sleep(250);
    const g3 = await conectar(s, "eva", { token: certo.json.token });
    const v3 = await pedir(g3, "voice:resume", { oldSock: id1, channelId: "v1" });      // o app não chegou a saber do endereço do meio
    ok(!v3.error, "segunda volta, ainda com o endereço antigo: também retoma", v3.error);

    console.log("9) Lousa da call");
    await pedir(g3, "voice:join", { channelId: "v1" }); await pedir(g3, "act:start", { type: "board" });
    const p = Array.from({ length: 400 }, (_, i) => (i % 97) / 97);
    for (let i = 0; i < 1500; i++) { g3.emit("act:ev", { k: "seg", id: "r" + i, c: "#ffffff", w: 4, p }); if (i % 350 === 349) await sleep(5100); }
    await sleep(400);
    const entra = await pedir(A, "voice:join", { channelId: "v1" }), pontos = entra.act.strokes.reduce((t, x) => t + x.p.length, 0);
    ok(pontos <= 200000, "quem entra não baixa uma lousa gigante", `${pontos} números, ${(JSON.stringify(entra.act).length / 1048576).toFixed(1)} MB`);
    ok(entra.act.strokes.length > 100 && entra.act.strokes.at(-1).id === "r1499", "e os traços mais novos continuam lá");

    console.log("10) Senha de quem é da equipe");
    const adm = await conectar(s, "gil"), sup = await conectar(s, "dono"), nova = { password: "Trocada123" };
    const q1 = await pedir(adm, "admin:setpass", { userId: "u_hugo", ...nova });
    ok(/Supremo/.test(q1.error || ""), "um ADM não troca a senha de um Moderador para entrar na conta dele", q1.error || "trocou");
    const q2 = await pedir(adm, "admin:setpass", { userId: "u_duda", ...nova }), q3 = await pedir(sup, "admin:setpass", { userId: "u_hugo", ...nova });
    ok(!q2.error && !q3.error, "o ADM continua trocando a de uma pessoa comum, e o ADM Supremo a de qualquer um", q2.error || q3.error);
    for (const x of [A, F, g3, adm, sup]) x.close();
  } catch (e) { ok(false, "erro inesperado", (e && e.stack) + "\n" + (s ? s.out.slice(-1500) : "")); }
  if (s) await s.parar();
  process.exit(fim());
})();
