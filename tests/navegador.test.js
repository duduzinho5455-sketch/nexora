// Chrome de verdade contra o servidor de verdade: calls entre abas (com a rede entre elas cortada e devolvida), câmera,
// transmissão, servidor que reinicia no meio da call e botões que só quebram na tela. Sem Chrome instalado, é pulado.
"use strict";
const S = require("./servidor"), C = require("./chrome"), { sleep, pedir, conectar } = S, { ok, fim } = S.placar();
const PORTA = 4730, FIO = 4731;
if (!C.achar()) { console.log("Chrome não encontrado: teste pulado (defina CHROME_PATH para rodar).\n\n0 ok, 0 falha(s)"); process.exit(0); }

// Roda na página antes do app: entra com a conta, guarda as conexões e os aparelhos abertos e cria uma "tela" de mentira.
// acelera: divide por N as esperas de 4 s ou mais, para o teste das tentativas não levar minutos.
const antes = (nome, { acelera = 1, mais = "" } = {}) => `(() => {
  if (location.hostname !== "127.0.0.1") return;
  if (!localStorage["nx:token"] && ${!!nome}) { localStorage["nx:token"] = JSON.stringify(${JSON.stringify(nome ? S.tok(nome) : "")}); localStorage["nx:news"] = JSON.stringify("2026-11-21-nexos"); }
  const R = window.RTCPeerConnection, md = navigator.mediaDevices, g = md.getUserMedia.bind(md), st = window.setTimeout;
  window.pcs = []; window.midias = []; window.caixa = [];
  window.RTCPeerConnection = class extends R { constructor(c) { super(c); pcs.push(this); } };
  md.getUserMedia = async c => { if (window.demora) await new Promise(r => st(r, window.demora)); const s = await g(c); midias.push(s); return s; };
  md.getDisplayMedia = async () => {
    const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 640; c.height = 360; let n = 0;
    setInterval(() => { x.fillStyle = "hsl(" + (n += 9) + ",80%,50%)"; x.fillRect(0, 0, 640, 360); x.fillStyle = "#fff"; x.fillRect(n % 600, 100, 40, 160); }, 50);
    const s = c.captureStream(20); midias.push(s); return s;
  };
  // só os relógios do app.js: os do Socket.IO precisam combinar com os do servidor
  if (${acelera} > 1) window.setTimeout = (f, ms, ...a) => st(f, ms >= 4000 && /app\\.js/.test(new Error().stack.split("\\n")[2] || "") ? ms / ${acelera} : ms, ...a);
  window.viva = () => pcs.filter(p => p.signalingState !== "closed");
  // voz recebida agora: pacotes e energia somados de todas as conexões
  window.voz = async () => { let p = 0, e = 0; for (const c of viva()) (await c.getStats()).forEach(x => { if (x.type === "inbound-rtp" && x.kind === "audio") { p += x.packetsReceived || 0; e += x.totalAudioEnergy || 0; } }); return { p, e }; };
  ${mais}
})();`;
const ligadas = n => `viva().filter(p => p.connectionState === "connected").length >= ${n}`;
const entrar = async p => {
  await p.ate(() => !!document.querySelector('[data-act="server"][data-id="s1"]'), 20000); await p.clicar('[data-act="server"][data-id="s1"]');
  await p.ate(() => !!document.querySelector('[data-act="open-ch"][data-id="v1"]')); await p.clicar('[data-act="open-ch"][data-id="v1"]');
  await p.ate(() => !!document.querySelector('[data-act="join-voice"]')); await p.clicar('[data-act="join-voice"]');
};
// voz chegando: a energia precisa crescer no intervalo (pacote de silêncio não conta)
const ouve = async (p, ms = 1500) => { for (let i = 0; i < 3; i++) { const a = await p.js("voz()"); await sleep(ms); const b = await p.js("voz()"); if (b.p - a.p > ms / 60 && b.e > a.e) return true; } return false; };
const texto = p => p.js(() => document.body.innerText);
const avisos = p => p.js(() => [...document.querySelectorAll("#toasts > *, .toast")].map(x => x.innerText).join(" | "));

(async () => {
  let s, ch, rd; const erros = [];
  try {
    const nomes = ["ana", "bia", "caio", "duda"], db = S.dados(nomes);
    db.servers.s1.roles = [{ id: "r1", name: "Ajudante", color: "#22d3ee", perms: ["messages"] }]; db.servers.s1.memberRoles = { u_bia: ["r1"] };
    db.messages.c1 = [{ id: "m1", a: "u_caio", t: "mensagem do caio", ts: Date.now() - 60e3 }];
    db.servers.s1.channels.push({ id: "c9", name: "historico", type: "text" });
    db.messages.c9 = Array.from({ length: 130 }, (_, i) => ({ id: "h" + i, a: i % 2 ? "u_caio" : "u_duda", t: "mensagem antiga " + i, ts: Date.now() - (140 - i) * 600e3 }));
    const PASTA = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "auryx-nav-"));
    s = await S.subir({ porta: PORTA, db, dir: PASTA }); rd = await require("./queda").rede(FIO); ch = await C.abrir();
    const nova = async (nome, o) => { const p = await ch.aba({ antes: antes(nome, o) + (o && o.semCorte ? "" : rd.script) }); await p.ir(s.url + "/"); return p; };
    const so = process.argv.slice(2), parte = async (n, titulo, f) => { if (so.length && !so.includes(String(n))) return; console.log(`${n}) ${titulo}`); rd.cortada = false; const t = Date.now(); try { await f(); } catch (e) { ok(false, "erro inesperado", e.stack); } if (process.env.TEMPO) console.log(`        (${((Date.now() - t) / 1000).toFixed(0)} s)`); };

    await parte(1, "Call entre duas pessoas: voz, transmissão e câmera", async () => {
      const a = await nova("ana"), b = await nova("bia");
      await entrar(a); await entrar(b);
      ok(await a.ate(ligadas(1)) && await b.ate(ligadas(1)), "as duas pessoas se conectam");
      ok(await ouve(a) && await ouve(b), "uma ouve a outra");
      // transmissão: a voz não pode falhar ao começar, assistir e parar
      const cortes = b.js(async () => { const r = []; let ult = (await voz()).p, t = performance.now(); const ate = t + 9000; while (performance.now() < ate) { await new Promise(r => setTimeout(r, 100)); const v = (await voz()).p; if (v > ult) { const d = performance.now() - t; if (d > 350) r.push(Math.round(d)); ult = v; t = performance.now(); } } return r; });
      await a.clicar('#stageBar [data-act="share"]'); await sleep(300);
      await a.clicar("#layer [data-go]");
      ok(await b.ate(() => !!document.querySelector('[data-act="watch"]'), 6000), "a transmissão aparece para a outra pessoa");
      await b.clicar('[data-act="watch"]');
      ok(await b.ate(() => [...document.querySelectorAll(".tile video")].some(v => v.videoWidth > 100), 8000), "e a imagem chega quando ela clica em Assistir");
      await a.js(() => { const b = document.querySelector('[data-act="share-stop"]'); if (b) b.click(); });
      const c = await cortes;
      ok(!c.length, "a voz não corta ao começar e parar a transmissão", c.join(", ") + " ms");
      ok(await a.js(() => viva().length === 1 && midias[0].getAudioTracks()[0].readyState === "live") && await ouve(b), "o microfone continua ligado, na mesma conexão");
      // dois cliques seguidos no botão da câmera
      await a.js(() => { window.demora = 400; });
      await a.js(() => { const c = () => document.querySelector('#stageBar [data-act="cam"]').click(); c(); c(); });
      await sleep(1800);
      const cams = () => midias.flatMap(m => m.getVideoTracks()).filter(t => t.readyState === "live").length;
      const abertas = await a.js(cams);
      if (await a.js(() => !!document.querySelector('#stageBar [data-act="cam"].on'))) { await a.clicar('#stageBar [data-act="cam"]'); await sleep(500); }
      ok(abertas <= 1 && await a.js(cams) === 0, "dois cliques na câmera abrem uma só, e desligar apaga a luz dela", `${abertas} abertas, ${await a.js(cams)} depois de desligar`);
      // saiu da call enquanto o navegador perguntava da câmera
      await a.js(() => { document.querySelector('#stageBar [data-act="cam"]').click(); document.querySelector('#stageBar [data-act="voice-leave"]').click(); });
      await sleep(1500);
      ok(await a.js(cams) === 0, "sair da call com a câmera abrindo não deixa a câmera ligada");
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(2, "Internet que falha no meio da call", async () => {
      const a = await nova("ana", { acelera: 8 }), b = await nova("bia", { acelera: 8 });
      await entrar(a); await entrar(b); await a.ate(ligadas(1)); await b.ate(ligadas(1));
      const n0 = await a.js(() => pcs.length);
      rd.cortada = true;
      ok(!!(await a.ate(() => /Reconectando/.test(document.querySelector("#stageGrid").innerText), 15000)), "queda: aparece \"Reconectando…\" no quadro da pessoa");
      await sleep(30000);                                  // as esperas estão 8 vezes mais curtas: equivale a 4 minutos
      const criadas = await a.js(() => pcs.length) + await b.js(() => pcs.length) - 2 * n0, t1 = await a.js(() => pcs.length);
      await sleep(8000);
      const parou = await a.js(() => pcs.length) === t1;
      ok(parou && criadas <= 14, "as tentativas têm limite e param", `${criadas} conexões novas${parou ? "" : ", e continua tentando sem parar"}`);
      ok(!!(await a.js(() => !!document.querySelector('#stageGrid [data-act="voice-retry"]'))), "e a tela diz que não conectou, com um botão para tentar de novo", (await a.js(() => document.querySelector("#stageGrid").innerText)).replace(/\n/g, " "));
      rd.cortada = false;
      await a.js(() => { const b = document.querySelector('[data-act="voice-retry"]'); if (b) b.click(); });
      ok(await a.ate(ligadas(1), 15000) && await b.ate(ligadas(1), 5000) && await ouve(a) && await ouve(b), "a internet voltou: a voz volta na hora, sem recarregar a página");
      await sleep(600);
      ok(!/Reconectando|Sem conexão/.test(await a.js(() => document.querySelector("#stageGrid").innerText)), "e o aviso some");
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(3, "Conexão que nunca chega a abrir", async () => {
      const a = await nova("ana", { acelera: 8 }), b = await nova("bia", { acelera: 8 });
      await entrar(a); await sleep(500); rd.cortada = true; await entrar(b);
      await sleep(3000);
      ok(/Reconectando|Conectando/.test(await b.js(() => document.querySelector("#stageGrid").innerText)), "a tela avisa que ainda não conectou");
      rd.cortada = false;
      ok(await b.ate(ligadas(1), 20000) && await ouve(a) && await ouve(b), "assim que o caminho abre, conecta sozinho");
      rd.cortada = true; await sleep(34000); rd.cortada = false;      // muito depois da última tentativa (8 vezes mais rápido: uns 4 min e meio)
      ok(await b.ate(ligadas(1), 12000) && await ouve(a) && await ouve(b), "mesmo depois de desistir, volta sozinho quando a rede permite, sem clicar em nada");
      // a resposta se perdeu no caminho: a ligação ficaria "nova" para sempre, sem nenhum evento do navegador
      await b.js(() => document.querySelector('#stageBar [data-act="voice-leave"]').click()); await sleep(600);
      await a.js(() => { const P = RTCPeerConnection.prototype, f = P.setRemoteDescription; let n = 1; P.setRemoteDescription = function (d) { if (n-- > 0) return Promise.reject(new Error("sinal perdido (teste)")); return f.call(this, d); }; });
      await b.ate(() => !!document.querySelector('[data-act="join-voice"]')); await b.clicar('[data-act="join-voice"]');
      ok(await b.ate(ligadas(1), 9000) && await ouve(a) && await ouve(b), "oferta perdida na entrada: a ligação se refaz sozinha");
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(4, "O servidor reinicia no meio da call", async () => {
      const a = await nova("ana"), b = await nova("bia");
      await entrar(a); await entrar(b); await a.ate(ligadas(1)); await b.ate(ligadas(1));
      await a.clicar('#stageBar [data-act="cam"]'); await sleep(1200);
      await s.parar("SIGKILL"); await sleep(1500); s = await S.subir({ porta: PORTA, dir: PASTA });
      await sleep(9000);
      ok(await a.ate(ligadas(1), 15000) && await b.ate(ligadas(1), 15000) && await ouve(a) && await ouve(b), "as duas voltam para a call sozinhas");
      ok(await b.ate(() => [...document.querySelectorAll(".tile.cam video")].some(v => v.videoWidth > 0), 8000), "e a câmera que estava ligada também volta");
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(5, "Página recarregada no meio da call (atualização obrigatória), sem clicar em nada", async () => {
      const c2 = await C.abrir(["--autoplay-policy=document-user-activation-required"]);      // a regra de verdade do Chrome: som só depois de um clique
      try {
        const a = await nova("ana"), p = await c2.aba({ antes: antes("bia", { mais: `if (!sessionStorage.feito) { sessionStorage.feito = 1; sessionStorage["nx:rejoin"] = "v1"; }` }) + rd.script });
        p.gesto = false;
        await entrar(a); await a.ate(() => !!document.querySelector("#stageGrid .tile"));
        await p.ir(s.url + "/");
        ok(!!(await p.ate(ligadas(1), 15000)), "volta para a call sozinha", (await p.js(() => (document.querySelector("#voicePanel") || document.body).innerText)).slice(0, 80).replace(/\n/g, " "));
        ok(await ouve(a, 2500), "e os outros ouvem quem voltou, mesmo sem nenhum clique");
        erros.push(...a.erros, ...p.erros); await a.fechar();
      } finally { await c2.fechar(); }
    });

    await parte(6, "Microfone que o sistema pausa", async () => {
      const a = await nova("ana", { mais: `const AC = window.AudioContext; window.ctxs = []; window.AudioContext = class extends AC { constructor(o) { super(o); ctxs.push(this); } };` }), b = await nova("bia");
      await entrar(a); await entrar(b); await a.ate(ligadas(1)); await b.ate(ligadas(1));
      ok(await ouve(b), "(a voz chega antes da pausa)");
      // celular em ligação, economia de bateria: o sistema suspende o processamento do som, e o microfone continua "ligado"
      await a.js(() => Promise.all(ctxs.map(c => c.suspend())));
      await sleep(3500);
      ok(await ouve(b), "o app percebe e a voz volta sozinha");
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(7, "Controle remoto: só vale para quem pediu", async () => {
      const a = await nova("ana"), b = await nova("bia");
      await entrar(a); await entrar(b); await b.ate(ligadas(1));
      // outra pessoa da call, com um app alterado, diz "você está me controlando" sem ninguém ter pedido
      const m = await conectar(s, "caio"), r = await pedir(m, "voice:join", { channelId: "v1" }), alvo = r.peers.find(x => x.userId === "u_bia");
      m.emit("voice:signal", { to: alvo.sock, data: { desc: null, sid: "x1" } });
      const oferta = await b.js(async () => { const p = new RTCPeerConnection(); p.createDataChannel("nx"); await p.setLocalDescription(); const d = p.localDescription.toJSON(); p.close(); return d; });
      m.emit("voice:signal", { to: alvo.sock, data: { desc: oferta, sid: "x1" } }); await sleep(600);
      m.emit("voice:signal", { to: alvo.sock, data: { ctrlGrant: "full", sid: "x1" } }); await sleep(600);
      ok(!/controlando|control[ae]/i.test(await b.js(() => (document.querySelector("#ctrlBar") || { innerText: "" }).innerText + [...document.querySelectorAll("#toasts > *, .toast")].map(x => x.innerText).join())), "permissão que ninguém pediu é ignorada", await avisos(b));
      m.close(); erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(8, "Conversa", async () => {
      const a = await nova("ana", { semCorte: true });
      await a.ate(() => !!document.querySelector('[data-act="server"][data-id="s1"]'), 20000); await a.clicar('[data-act="server"][data-id="s1"]');
      await a.ate(() => !!document.querySelector('[data-act="open-ch"][data-id="c1"]')); await a.clicar('[data-act="open-ch"][data-id="c1"]');
      await a.ate(() => /mensagem do caio/.test(document.querySelector("#msgList").innerText));
      const mandar = async t => { await a.js(t => { const i = document.querySelector("#input"); i.focus(); i.value = t; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); }, t); await sleep(900); };
      await mandar("x".repeat(2900));
      ok(await a.js(() => [...document.querySelectorAll("#msgList .msg-text")].some(x => x.innerText.length > 2800)), "mensagem de 2.900 letras é enviada (o plano grátis permite 3.000)", await avisos(a));
      const id = await a.js(() => [...document.querySelectorAll("#msgList .msg")].find(x => /x{50}/.test(x.innerText))?.dataset.id || "");
      const edita = id && await a.js(() => { const n = [...document.querySelectorAll("#msgList .msg")].find(x => /x{50}/.test(x.innerText)); n.querySelector('[data-act="edit"]').click(); const t = n.querySelector(".edit-box textarea"); return t ? t.maxLength : 0; });
      ok(edita === 3000, "e dá para editar sem o campo travar em 2.000", edita);
      await a.js(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
      const b = await nova("bia", { semCorte: true });
      await b.ate(() => !!document.querySelector('[data-act="server"][data-id="s1"]'), 20000); await b.clicar('[data-act="server"][data-id="s1"]'); await b.ate(() => !!document.querySelector('[data-act="open-ch"][data-id="c1"]')); await b.clicar('[data-act="open-ch"][data-id="c1"]');
      await b.ate(() => /mensagem do caio/.test(document.querySelector("#msgList").innerText));
      ok(!!(await b.js(() => { const n = [...document.querySelectorAll("#msgList .msg")].find(x => /mensagem do caio/.test(x.innerText)); return n && !!n.querySelector('[data-act="delete"]'); })), "quem tem o cargo \"apagar mensagens\" vê a lixeira na mensagem dos outros");
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });

    await parte(9, "App de PC: botão \"Ativar controles\"", async () => {
      const a = await nova("ana", { semCorte: true, mais: `window.instalou = 0; window.nexoraDesktop = { platform: "win32", winBuild: 22631, overlay() {}, startAgent: async () => { throw new Error("sem agente no teste"); }, stopAgent: async () => {}, padDriverState: async () => "off", installPadDriver: async () => { instalou++; return { ok: false, cancelled: true }; } };` });
      await a.ate(() => !!document.querySelector('[data-act="settings"]'), 20000); await a.clicar('[data-act="settings"]'); await sleep(500);
      await a.js(() => { const t = [...document.querySelectorAll("#layer button, #layer [data-tab]")].find(x => /controle remoto/i.test(x.innerText)); if (t) t.click(); }); await sleep(700);
      const tem = await a.js(() => { const b = document.querySelector('[data-act="pad-install"]'); if (!b) return false; b.click(); return true; }); await sleep(900);
      ok(tem && await a.js(() => instalou) === 1, "o botão abre o instalador do driver", tem ? a.erros.slice(-1)[0] : "botão não encontrado na tela");
      ok(/Não ativou/.test(await texto(a)), "e a pessoa recebe a resposta na tela");
      erros.push(...a.erros); await a.fechar();
    });
    await parte(10, "Música junto: todo mundo no mesmo ponto", async () => {
      // YouTube de mentira, com os atrasos de verdade: demora para começar e para pular, diferente em cada aparelho.
      // rede = atraso de ida e de volta com o servidor (ms), para simular quem está longe ou no 4G.
      const yt = (carrega, pula, rede) => `
        window.YT = { Player: class { constructor(el, o) { this.o = o; this.s = -1; this.base = 0; this.pulos = 0; window.tocador = this; st(() => o.events.onReady({ target: this }), 200); }
          real() { return this.s === 1 ? this.base + (performance.now() - this.t0) / 1000 : this.base; }
          vai(p, ms) { this.base = p; this.muda(3); clearTimeout(this.k); this.k = st(() => { this.t0 = performance.now(); this.muda(1); }, ms); }
          muda(s) { this.s = s; this.o.events.onStateChange({ data: s, target: this }); }
          loadVideoById(x) { this.vai(x.startSeconds || 0, ${carrega} + Math.random() * 200); } cueVideoById(x) { this.base = x.startSeconds || 0; this.muda(5); }
          seekTo(p) { this.pulos++; if (this.s === 1 || this.s === 3) this.vai(p, ${pula} + Math.random() * 80); else this.base = p; }
          getCurrentTime() { return Math.floor(this.real() * 20) / 20; } getPlayerState() { return this.s; } playVideo() { if (this.s !== 1) this.vai(this.base, 80); } pauseVideo() { this.base = this.real(); this.muda(2); }
          getDuration() { return 240; } getVideoData() { return { isLive: false }; } setVolume() {} mute() {} unMute() {} stopVideo() { this.base = 0; this.muda(5); } destroy() {} } };
        if (${rede}) { const W = window.WebSocket; window.WebSocket = class extends W { send(d) { st(() => { if (this.readyState === 1) super.send(d); }, ${rede}); } set onmessage(f) { super.onmessage = e => st(() => f.call(this, e), ${rede}); } get onmessage() { return super.onmessage; } }; }`;
      const a = await nova("ana", { mais: yt(600, 250, 0) }), b = await nova("bia", { mais: yt(1300, 450, 250) });
      await entrar(a); await entrar(b); await a.ate(ligadas(1)); await b.ate(ligadas(1));
      await a.clicar('#stageBar [data-act="act-menu"]'); await sleep(300);
      await a.js(() => { const x = [...document.querySelectorAll("body > .menu *, body > .popover *")].find(x => /m[uú]sica/i.test(x.innerText || "") && x.closest("button, [role=menuitem], .mi")); (x.closest("button, [role=menuitem], .mi") || x).click(); });
      await a.ate(() => !!document.querySelector(".ms-add input"), 5000);
      await a.js(() => { const i = document.querySelector(".ms-add input"); i.value = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"; i.closest("form").requestSubmit(); });
      const ponto = p => p.js(() => window.tocador && tocador.s === 1 ? { d: tocador.real() - Date.now() / 1000, n: tocador.pulos } : null);
      const dif = async (...ps) => { const r = []; for (let i = 0; i < 5; i++) { const v = await Promise.all(ps.map(ponto)); if (v.every(Boolean)) r.push(Math.max(...v.map(x => x.d)) - Math.min(...v.map(x => x.d))); await sleep(200); } r.sort((x, y) => x - y); return r.length ? r[r.length >> 1] : 99; };
      await b.ate(() => window.tocador && tocador.s === 1, 10000); const d0 = await dif(a, b); await sleep(11000);
      const d1 = await dif(a, b), n1 = (await ponto(a)).n + (await ponto(b)).n;
      console.log(`        diferença entre as duas: ${(d0 * 1000).toFixed(0)} ms logo no começo, ${(d1 * 1000).toFixed(0)} ms depois de 12 s`);
      ok(d1 < 0.3, "as duas pessoas ouvem com menos de 0,3 s de diferença", d1.toFixed(2) + " s");
      const c = await nova("caio", { mais: yt(900, 2200, 120) });      // aparelho lento: 2,2 s para pular
       await entrar(c); await c.ate(() => window.tocador && tocador.s === 1, 12000); await sleep(11000);
      const d2 = await dif(a, b, c); ok(d2 < 0.3, "quem entra no meio da música cai no mesmo ponto", d2.toFixed(2) + " s");
      await a.js(() => { const r = document.querySelector(".ms-seek"); r.value = 120; r.dispatchEvent(new Event("change", { bubbles: true })); }); await sleep(11000);
      const d3 = await dif(a, b, c), onde = await a.js(() => tocador.real()); ok(d3 < 0.3 && onde > 120 && onde < 140, "avançar a música leva todo mundo junto", d3.toFixed(2) + " s, em " + onde.toFixed(0));
      await a.clicar('[data-ms="toggle"]'); await sleep(1500); const parou = await b.js(() => tocador.s === 2); await a.clicar('[data-ms="toggle"]'); await sleep(10000);
      const d4 = await dif(a, b, c); ok(parou && d4 < 0.3, "pausar e continuar também", d4.toFixed(2) + " s");
      const n2 = (await ponto(a)).n + (await ponto(b)).n + (await ponto(c)).n; await sleep(9000); const n3 = (await ponto(a)).n + (await ponto(b)).n + (await ponto(c)).n;
      // cada aparelho faz até 4 ajustes finos por música; o último pode cair dentro destes 9 s. Mais de um aqui seria ajuste sem fim
      ok(n3 - n2 <= 1 && n1 <= 8, "depois de acertar, para de mexer (sem soluços na música)", `${n1} ajustes no começo, ${n3 - n2} depois de estável`);
      erros.push(...a.erros, ...b.erros, ...c.erros); await a.fechar(); await b.fechar(); await c.fechar();
    });
    await parte(11, "Link montado para roubar o login", async () => {
      const p = await nova("ana", { semCorte: true });
      await p.ate(() => !!document.querySelector('[data-act="server"]'), 20000);
      await p.ir(s.url + "/spotify-callback.html?error=" + encodeURIComponent(`<img src=x onerror="window.roubado=localStorage.getItem('nx:token')">`)); await sleep(600);
      ok(!(await p.js(() => window.roubado)) && !(await p.js(() => !!document.querySelector("#m img"))), "texto do endereço não vira código na página de volta do Spotify");
      await p.ir(s.url + "/spotify-callback.html?error=access_denied"); await sleep(300);
      ok(/access_denied/.test(await p.js(() => document.querySelector("#m").textContent)), "e o motivo verdadeiro continua aparecendo");
      await p.fechar();
    });

    await parte(12, "Conta aberta em abas demais", async () => {
      const ks = []; for (let i = 0; i < 25; i++) ks.push(await conectar(s, "duda"));
      const p = await nova("duda", { semCorte: true, acelera: 8 });
      ok(!!(await p.ate(() => /muitas abas/.test(document.body.innerText), 9000)), "a tela explica por que não entrou");
      for (const k of ks) k.close();
      ok(!!(await p.ate(() => !!document.querySelector('[data-act="server"]'), 9000)), "e entra sozinha quando as outras fecham");
      erros.push(...p.erros); await p.fechar();
    });

    await parte(13, "Tela parada e call: sem gasto à toa e sem acúmulo", async () => {
      // microfone de mentira com voz contínua: o do Chrome apita e para várias vezes por segundo
      const tom = `md.getUserMedia = async () => { const x = new AudioContext(), o = x.createOscillator(), g = x.createGain(), d = x.createMediaStreamDestination(); g.gain.value = .3; o.connect(g).connect(d); o.start(); const t = d.stream.getAudioTracks()[0], para = t.stop.bind(t); t.stop = () => { para(); x.close(); }; midias.push(d.stream); return d.stream; };`;
      const a = await nova("ana", { mais: tom }), b = await nova("bia", { mais: tom }); await a.c("Performance.enable");
      const medida = async k => (await a.c("Performance.getMetrics")).metrics.find(x => x.name === k).value;
      // animação que passa pelo processador recalcula o estilo 60 vezes por segundo; a que a placa de vídeo faz sozinha, quase nunca
      const porSegundo = async () => { const v = await medida("RecalcStyleCount"); await sleep(3000); return Math.round((await medida("RecalcStyleCount") - v) / 3); };
      await a.ate(() => !!document.querySelector('[data-act="server"][data-id="s1"]'), 20000); await a.clicar('[data-act="server"][data-id="s1"]');
      await a.ate(() => !!document.querySelector('[data-act="open-ch"][data-id="c9"]')); await a.clicar('[data-act="open-ch"][data-id="c9"]');
      await a.ate(() => document.querySelectorAll("#msgList .msg").length >= 40); await sleep(1500);
      const n1 = await porSegundo(); ok(n1 < 20, "conversa com histórico parada não fica redesenhando", n1 + " vezes por segundo");
      const r = await a.js(async () => {
        const lista = document.querySelector("#msgList"), cx = lista.parentElement, topo = cx.getBoundingClientRect().top, espera = ms => new Promise(r => setTimeout(r, ms)), total = () => lista.querySelectorAll(".msg").length;
        cx.scrollTop = 250; const m = [...lista.querySelectorAll(".msg")].find(e => e.getBoundingClientRect().top > topo), id = m.dataset.id, y = m.getBoundingClientRect().top, n = total();
        for (let i = 0; i < 50 && total() === n; i++) await espera(100);
        await espera(300); return { mais: total() - n, pulo: Math.round(Math.abs(lista.querySelector(`.msg[data-id="${id}"]`).getBoundingClientRect().top - y)) };
      });
      ok(r.mais >= 20 && r.pulo <= 4, "subir a conversa traz as antigas sem a tela pular", JSON.stringify(r));
      await entrar(a); await entrar(b); await a.ate(ligadas(1));
      ok(!!(await a.ate(() => { const t = document.querySelector(".tile.speaking .tile-av"); return !!t && (!/^(none|normal)$/.test(getComputedStyle(t, "::before").content) || /0px 0px 0px [4-7]/.test(getComputedStyle(t.firstElementChild).boxShadow)); }, 8000)), "quem está falando aparece com o anel verde");
      const n2 = await porSegundo(); ok(n2 < 20, "e o anel não ocupa o processador durante a call", n2 + " vezes por segundo");
      const sair = async () => { await a.clicar('#stageBar [data-act="voice-leave"]'); await a.ate(() => viva().length === 0, 8000); await sleep(500); };
      // o próprio teste guarda as conexões e os microfones que viu: solta tudo antes de contar, senão conta o que ele mesmo segurou
      const estado = async () => {
        const aparelhos = await a.js(() => { const n = midias.flatMap(s => s.getTracks()).filter(t => t.readyState === "live").length; pcs.length = midias.length = 0; return n; });
        for (let i = 0; i < 3; i++) { await a.c("HeapProfiler.collectGarbage"); await sleep(250); }
        return { ouvintes: await medida("JSEventListeners"), elementos: await medida("Nodes"), aparelhos };
      };
      await sair(); const e1 = await estado();
      for (let i = 0; i < 6; i++) { await entrar(a); await a.ate(ligadas(1)); await sleep(200); await sair(); }
      const e2 = await estado();
      ok(e2.aparelhos === 0 && e2.ouvintes <= e1.ouvintes + 3 && e2.elementos <= e1.elementos * 1.1, "entrar e sair da call várias vezes não deixa nada para trás", JSON.stringify([e1, e2]));
      erros.push(...a.erros, ...b.erros); await a.fechar(); await b.fechar();
    });
    ok(!erros.length, "nenhum erro de JavaScript nas páginas", [...new Set(erros)].slice(0, 5).join("\n"));
  } catch (e) { ok(false, "erro inesperado", (e && e.stack) + "\n" + (s ? s.out.slice(-1200) : "")); }
  if (ch) await ch.fechar();
  if (rd) rd.fechar();
  if (s) await s.parar("SIGKILL");
  process.exit(fim());
})();
