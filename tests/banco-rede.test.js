// Servidor e banco: duas versões no ar ao mesmo tempo (o que acontece em todo deploy), quanto vai para o banco numa conversa,
// banco dormindo sem ninguém mexer, tempo para ligar com o banco longe, conexão que trava calada e vídeo grande em pedaços.
// APPDIR_ANTIGO=<pasta> usa outra versão do projeto como "servidor antigo" da parte 1.
"use strict";
const crypto = require("node:crypto");
const S = require("./servidor"), { sleep, pedir, conectar } = S, { ok, fim } = S.placar();
const PG = 54451, FIO = 54452, A_ = 4720, B_ = 4721, kb = n => (n / 1024).toFixed(0) + " KB";

(async () => {
  let pg, fio; const ligados = [], subir = async o => { const s = await S.subir(o); ligados.push(s); return s; };
  try {
    const nomes = ["ana", "bia", "caio", "duda", "eva"], db = S.dados(nomes), now = Date.now();
    db.migrations.push("2026-11-msgs-table");
    db.messages.c1 = [];
    pg = await S.banco({ porta: PG, db });
    await pg.pool.query("CREATE TABLE nexora_msgs (channel TEXT NOT NULL, id TEXT NOT NULL, ts BIGINT NOT NULL, data JSONB NOT NULL, PRIMARY KEY (channel, id))");
    for (const [id, t] of [["m1", "vai ser editada"], ["m2", "vai ser apagada"], ["m3", "fica como está"]]) await pg.pool.query("INSERT INTO nexora_msgs VALUES ('c1', $1, $2, $3)", [id, now - 60e3, JSON.stringify({ id, a: "u_ana", t, ts: now - 60e3 })]);
    fio = await S.ponte({ porta: FIO, alvo: PG });
    // a troca de versão (3 min de verdade) dura 45 s aqui: a conferência acontece a cada 5 s
    const env = { DATABASE_URL: fio.url, ALLOW_EMPTY_DB: "", HEALTH_FIRST_MS: "60000", GC_FIRST_MS: "600000", DEPLOY_OVERLAP_MS: "45000" };

    console.log("1) Deploy: o servidor antigo e o novo no ar ao mesmo tempo");
    const velho = await subir({ porta: A_, env, pasta: process.env.APPDIR_ANTIGO || S.APPDIR }), a = await conectar(velho, "ana"), c = await conectar(velho, "caio");
    const ligou = Date.now(), novo = await subir({ porta: B_, env }), d = await conectar(novo, "duda"), e = await conectar(novo, "eva");
    // no antigo: conversa nova, servidor novo, amizade, arquivo, mensagem nova, editada e apagada, e alguém saindo da conta
    const srv = await pedir(a, "server:create", { name: "Criado no deploy", template: "friends" });
    await pedir(a, "friend:request", { username: "bia" });
    await pedir(a, "profile:update", { about: "mudei no servidor antigo" });
    const arq = (await S.http(velho, "POST", "/api/upload", { corpo: Buffer.from("conteudo"), cab: { authorization: "Bearer " + S.tok("ana"), "content-type": "text/plain", "x-file-name": "nota.txt" } })).json;
    const m = await pedir(a, "send", { channelId: "c1", text: "mandada no servidor antigo", nonce: "n1" });
    await pedir(a, "edit", { channelId: "c1", id: "m1", text: "editada no antigo" });
    await pedir(a, "delete", { channelId: "c1", id: "m2" });
    await pedir(c, "logout");
    // no novo: conta nova, perfil e mensagem
    const reg = await S.http(novo, "POST", "/api/register", { corpo: { username: "recemchegada", email: "nova@t.local", password: "Senha1234", age: true, terms: true, birth: "2000-01-01" } });
    await pedir(d, "profile:update", { about: "mudei no servidor novo" });
    const m2 = await pedir(d, "send", { channelId: "c1", text: "mandada no servidor novo", nonce: "n2" });
    await sleep(2500);
    await pedir(d, "profile:update", { about: "mudei de novo no servidor novo" });
    await sleep(1500);
    await velho.parar();                               // o Render desliga o antigo: ele grava tudo e sai
    await sleep(Math.max(0, 6000 - (Date.now() - ligou)));
    const a2 = await conectar(novo, "ana"), hist = (await pedir(a2, "history", { channelId: "c1" })).messages || [];
    const tem = id => hist.find(x => x.id === id);
    ok(a2.pronto.servers.some(x => x.name === "Criado no deploy"), "servidor criado no antigo continua existindo", srv.error || a2.pronto.servers.map(x => x.name).join());
    ok(a2.pronto.friends.u_bia === "out" || !!a2.pronto.friends.u_bia, "pedido de amizade feito no antigo não some", JSON.stringify(a2.pronto.friends));
    ok(a2.pronto.me.about === "mudei no servidor antigo", "perfil mudado no antigo não volta atrás", a2.pronto.me.about);
    ok((await S.http(novo, "GET", arq.url)).status === 200, "arquivo enviado no antigo continua abrindo");
    ok(!!tem(m.id), "mensagem mandada no antigo aparece na conversa");
    ok(tem("m1") && tem("m1").t === "editada no antigo", "edição feita no antigo aparece", tem("m1") && tem("m1").t);
    ok(!tem("m2") && !!tem("m3"), "mensagem apagada no antigo não volta");
    ok(d.viu("msg").some(x => x.m.id === m.id) && d.viu("msg:delete").some(x => x.id === "m2"), "e quem já estava no novo recebe tudo isso sem recarregar");
    const volta = await conectar(novo, "caio").then(() => "entrou", x => x.message);
    ok(volta === "auth", "quem saiu da conta no antigo continua fora", volta);
    ok(reg.status === 200 && !!(await conectar(novo, "x", { token: reg.json.token }).catch(() => null)), "conta criada no novo continua existindo", reg.status + " " + JSON.stringify(reg.json));
    ok(!!tem(m2.id), "mensagem mandada no novo também está lá");
    await sleep(2500);
    const est = await pg.estado();
    ok(Object.values(est.users).some(u => u.username === "recemchegada") && Object.values(est.servers).some(x => x.name === "Criado no deploy") && est.users.u_ana.about === "mudei no servidor antigo" && est.users.u_duda.about === "mudei de novo no servidor novo", "no banco ficaram as mudanças dos dois servidores");

    console.log("2) Versão antiga que grava por cima sem olhar (o primeiro deploy desta correção)");
    // memória do "servidor antigo": o banco como estava quando o novo ligou, mais uma mudança dele
    await novo.parar();
    const antes = await pg.estado(); delete antes.sync;
    await pg.pool.query("UPDATE nexora_state SET data = $1, updated_at = NOW()", [JSON.stringify(antes)]);
    const n2 = await subir({ porta: B_, env }), d2 = await conectar(n2, "duda"), e2 = await conectar(n2, "eva");
    await pedir(d2, "server:create", { name: "Criado no novo", template: "friends" }); await sleep(1600);
    antes.users.u_bia.about = "gravado por cima"; delete antes.sessions[S.chaveSessao(S.tok("eva"))];
    await pg.pool.query("UPDATE nexora_state SET data = $1, updated_at = NOW()", [JSON.stringify(antes)]);
    ok(!Object.values((await pg.estado()).servers).some(x => x.name === "Criado no novo"), "(o antigo apagou do banco o que o novo tinha gravado)");
    await pedir(d2, "profile:update", { about: "qualquer mudança" }); await sleep(2500);
    const e3 = await pg.estado();
    ok(Object.values(e3.servers).some(x => x.name === "Criado no novo"), "o que foi feito no novo volta para o banco");
    ok(e3.users.u_bia.about === "gravado por cima", "e a mudança feita no antigo também fica", e3.users.u_bia.about);
    ok(!e3.sessions[S.chaveSessao(S.tok("eva"))], "sessão encerrada no antigo não é ressuscitada");
    for (const x of [a2, d, e, d2, e2]) x.close();
    await n2.parar();

    console.log("3) Quanto vai para o banco");
    const gordo = await pg.estado();
    for (let i = 0; i < 300; i++) gordo.users["u_g" + i] = { ...gordo.users.u_bia, id: "u_g" + i, username: "gente" + i, email: `g${i}@t.local`, about: "x".repeat(300) };
    await pg.pool.query("UPDATE nexora_state SET data = $1, updated_at = NOW()", [JSON.stringify(gordo)]);
    const s3 = await subir({ porta: B_, env: { ...env, HEALTH_FIRST_MS: "200", HEALTH_EVERY_MS: "250" } }), f = await conectar(s3, "duda");
    await sleep(2500); fio.zerar();
    for (let i = 0; i < 10; i++) { await pedir(f, "send", { channelId: "c1", text: "mensagem " + i, nonce: "q" + i }); await sleep(1050); }
    await sleep(1500);
    const porMsg = fio.enviado / 10;
    console.log(`        estado com ${Object.keys(gordo.users).length} contas (${kb(JSON.stringify(gordo).length)}): ${kb(porMsg)} enviados ao banco por mensagem`);
    ok(porMsg < 40e3, "uma mensagem não regrava todas as contas", kb(porMsg));
    const linhas = +(await pg.pool.query("SELECT count(*) AS n FROM nexora_msgs WHERE data->>'t' LIKE 'mensagem %'")).rows[0].n;
    ok(linhas === 10, "e todas as mensagens estão gravadas", linhas);
    await s3.parar("SIGKILL");                         // queda feia, sem chance de gravar
    const s4 = await subir({ porta: B_, env }), g = await conectar(s4, "duda");
    ok(((await pedir(g, "history", { channelId: "c1" })).messages || []).filter(x => /^mensagem \d/.test(x.t)).length === 10, "queda do servidor no meio da conversa não perde mensagem");
    g.close(); await s4.parar();

    console.log("4) Ninguém mexendo: o banco pode dormir");
    const s5 = await subir({ porta: B_, env: { ...env, DEPLOY_OVERLAP_MS: "1000", HEALTH_FIRST_MS: "100", HEALTH_EVERY_MS: "1000" } }), h = await conectar(s5, "duda");
    await sleep(6000); fio.zerar(); await sleep(10e3);      // 10 medições de saúde
    ok(fio.enviado === 0, "app aberto sem uso: nenhuma consulta ao banco", `${fio.enviado} bytes em 10 s`);
    h.close(); await s5.parar();

    console.log("5) Conexão com o banco que trava sem avisar");
    const s6 = await subir({ porta: B_, env: { ...env, DB_TIMEOUT_MS: "1500" } }), i1 = await conectar(s6, "duda");
    await sleep(1500); fio.travada = true;
    await pedir(i1, "profile:update", { about: "escrito com o banco travado" }); await sleep(3500);
    fio.travada = false; await sleep(7000);
    ok((await pg.estado()).users.u_duda.about === "escrito com o banco travado", "quando a rede volta, o que ficou pendente é gravado");
    i1.close();

    console.log("6) Vídeo grande");
    const video = crypto.randomBytes(7 * 1024 * 1024), cab = { authorization: "Bearer " + S.tok("duda"), "content-type": "video/mp4", "x-file-name": "v.mp4" };
    const v = (await S.http(s6, "POST", "/api/upload", { corpo: video, cab })).json;
    fio.zerar();
    const todo = await S.http(s6, "GET", v.url), pedaco = async r => S.http(s6, "GET", v.url, { cab: { range: "bytes=" + r } });
    ok(todo.status === 200 && todo.corpo.equals(video), "baixa inteiro e igual ao original", todo.status + " " + todo.corpo.length);
    fio.zerar();
    const r1 = await pedaco("3000000-3099999"), r2 = await pedaco("-500"), r3 = await pedaco("7000000-"), r4 = await pedaco("99999999-");
    ok(r1.status === 206 && r1.corpo.equals(video.subarray(3000000, 3100000)) && r1.cab["content-range"] === `bytes 3000000-3099999/${video.length}`, "avançar no vídeo devolve o trecho certo");
    ok(r2.corpo.equals(video.subarray(-500)) && r3.corpo.equals(video.subarray(7000000)) && r4.status === 416, "final do arquivo, resto do arquivo e pedido fora do tamanho");
    console.log(`        4 pedidos de trecho: ${kb(fio.recebido)} vieram do banco (o vídeo tem ${kb(video.length)})`);
    ok(fio.recebido < 3e6, "só o trecho pedido vem do banco", kb(fio.recebido));
    const cabeca = await S.http(s6, "HEAD", v.url);
    ok(cabeca.status === 200 && +cabeca.cab["content-length"] === video.length && !cabeca.corpo.length, "consulta só do cabeçalho (HEAD)");
    await s6.parar();

    console.log("7) Ligar com o banco em outro país");
    const longe = await S.ponte({ porta: FIO + 1, alvo: PG, atraso: 90 }), t1 = Date.now();
    const s7 = await subir({ porta: B_, env: { ...env, DATABASE_URL: longe.url } });
    console.log(`        ${((Date.now() - t1) / 1000).toFixed(1)} s para ligar, com 180 ms de ida e volta até o banco`);
    ok(Date.now() - t1 < 2600, "poucas idas e voltas ao banco para ligar", ((Date.now() - t1) / 1000).toFixed(1) + " s");
    await s7.parar(); longe.parar();

    console.log("8) Troca de banco (OLD_DATABASE_URL): levar tudo para um banco novo, por exemplo o do servidor em casa");
    const nMsgs = +(await pg.pool.query("SELECT count(*) AS n FROM nexora_msgs")).rows[0].n, destino = await S.banco({ porta: FIO + 2 });
    await pg.pool.query("INSERT INTO nexora_files (id, data) SELECT 'grande' || i || 'aaaaaaaaaaaa', decode(repeat('ab', 6000000), 'hex') FROM generate_series(1, 12) i");      // 12 arquivos de 6 MB
    await pg.pool.query("INSERT INTO nexora_backups (id, size, reason, data, sha, enc, ok) VALUES ('nexora-1-manual', 3, 'manual', 'abc', 'f00', true, true)");
    const s9 = await subir({ porta: B_, env: { ...env, DATABASE_URL: destino.url, OLD_DATABASE_URL: pg.url } }), j = await conectar(s9, "duda");
    const la = +(await destino.pool.query("SELECT count(*) AS n FROM nexora_msgs").catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n;
    ok(la === nMsgs, "todas as mensagens vão junto", `${la} de ${nMsgs}`);
    ok(((await pedir(j, "history", { channelId: "c1" })).messages || []).length >= 10, "e aparecem na conversa");
    const fa = async p => (await p.query("SELECT count(*) AS n, sum(octet_length(data)) AS b FROM nexora_files")).rows[0], f0 = await fa(pg.pool), f1 = await fa(destino.pool);
    ok(f0.n === f1.n && f0.b === f1.b, "os arquivos também", `${f1.n} de ${f0.n}`);
    ok((await destino.pool.query("SELECT enc AND ok AND sha = 'f00' AS certo FROM nexora_backups WHERE id = 'nexora-1-manual'")).rows[0]?.certo === true, "e os backups, sem perder a marca de conferido e criptografado");
    if (s9.pico()) { console.log(`        memória no pico da cópia: ${s9.pico().toFixed(0)} MB`); ok(s9.pico() < 260, "sem carregar tudo de uma vez na memória", s9.pico().toFixed(0) + " MB"); }
    j.close(); await s9.parar(); await destino.parar();

    console.log("9) Tabela de mensagens ilegível na hora de ligar");
    await pg.pool.query("ALTER TABLE nexora_msgs RENAME COLUMN data TO data_x");
    const s8 = await S.subir({ porta: B_, env }).then(x => (ligados.push(x), "ligou"), () => "não ligou");
    ok(s8 === "não ligou", "não liga no formato antigo (perderia as mensagens da sessão): sai e tenta de novo", s8);
  } catch (e) { ok(false, "erro inesperado", (e && e.stack) + "\n" + ligados.map(s => s.out.slice(-800)).join("\n---\n")); }
  for (const s of ligados) await s.parar("SIGKILL");
  if (fio) fio.parar();
  if (pg) await pg.parar();
  process.exit(fim());
})();
