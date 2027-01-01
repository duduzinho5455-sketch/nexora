/**
 * Chrome de verdade, sem janela, para os testes que precisam de navegador (calls, telas, botões).
 * Fala direto com o protocolo de depuração do Chrome usando o "ws", que já vem com o socket.io-client:
 * nenhuma dependência nova. Sem Chrome instalado, achar() devolve "" e o teste é pulado.
 * Para usar outro navegador: variável CHROME_PATH.
 */
"use strict";
const { spawn } = require("node:child_process");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const WebSocket = require("ws");

function achar() {
  const pf = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const lista = [process.env.CHROME_PATH,
    ...pf.flatMap(p => [path.join(p, "Google", "Chrome", "Application", "chrome.exe"), path.join(p, "Microsoft", "Edge", "Application", "msedge.exe")]),
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
  return lista.find(p => p && fs.existsSync(p)) || "";
}

async function abrir(extra = []) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "auryx-chrome-"));
  const proc = spawn(achar(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + perfil, "--no-first-run", "--no-default-browser-check", "--no-sandbox", "--disable-gpu",
    "--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-pings", "--mute-audio", "--window-size=1280,800",
    "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",              // os testes nunca saem para a internet
    "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--disable-features=WebRtcHideLocalIpsWithMdns", ...extra, "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((ok, no) => {
    let t = "";
    proc.stderr.on("data", d => { t += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(t); if (m) ok(m[1]); });
    proc.on("exit", () => no(new Error("o Chrome não abriu: " + t.slice(-400))));
    setTimeout(() => no(new Error("o Chrome demorou para abrir")), 30000).unref();
  });
  const ws = new WebSocket(url, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
  await new Promise((ok, no) => { ws.on("open", ok); ws.on("error", no); });
  let n = 0;
  const espera = new Map(), sessoes = new Map();
  ws.on("message", d => {
    const m = JSON.parse(d);
    if (m.id) { const e = espera.get(m.id); espera.delete(m.id); if (e) m.error ? e.no(new Error(m.error.message)) : e.ok(m.result); return; }
    const s = m.sessionId && sessoes.get(m.sessionId);
    if (s) s(m.method, m.params);
  });
  const cmd = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; espera.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

  /** Nova aba num perfil separado (outra conta). antes = código que roda na página antes do código do app. */
  async function aba({ antes = "" } = {}) {
    const { browserContextId } = await cmd("Target.createBrowserContext");
    const { targetId } = await cmd("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await cmd("Target.attachToTarget", { targetId, flatten: true });
    const p = { erros: [], logs: [], gesto: true, c: (m, a) => cmd(m, a, sessionId) };      // gesto: false = como se ninguém tivesse clicado na página
    sessoes.set(sessionId, (m, a) => {
      if (m === "Runtime.exceptionThrown") { const x = a.exceptionDetails; p.erros.push((x.exception && (x.exception.description || x.exception.value)) || x.text); }
      if (m === "Runtime.consoleAPICalled") p.logs.push(a.type + ": " + a.args.map(y => y.value ?? y.description ?? "").join(" "));
    });
    await p.c("Page.enable"); await p.c("Runtime.enable");
    if (antes) await p.c("Page.addScriptToEvaluateOnNewDocument", { source: antes });
    p.ir = async url => { await p.c("Page.navigate", { url }); await p.ate(() => document.readyState !== "loading", 15000); };
    /** Roda uma função na página (aceita async) e devolve o resultado. */
    p.js = async (f, ...args) => {
      const r = await p.c("Runtime.evaluate", { expression: typeof f === "string" ? f : `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: p.gesto });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      return r.result.value;
    };
    /** Espera a função devolver algo verdadeiro; devolve esse valor, ou null se o tempo acabar. */
    p.ate = async (f, ms = 10000, ...args) => {
      const fim = Date.now() + ms;
      for (;;) {
        let v = null;
        try { v = await p.js(f, ...args); } catch { /* a página estava trocando: tenta de novo */ }
        if (v) return v;
        if (Date.now() > fim) return null;
        await new Promise(r => setTimeout(r, 120));
      }
    };
    p.clicar = async sel => { if (!(await p.js(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel))) throw new Error("não achei na tela: " + sel); };
    p.foto = async arq => { const r = await p.c("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(arq, Buffer.from(r.data, "base64")); };
    p.fechar = () => cmd("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
    return p;
  }
  return {
    aba,
    async fechar() { try { ws.close(); } catch {} proc.kill(); await new Promise(r => { proc.on("exit", r); setTimeout(r, 3000).unref(); }); try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} }
  };
}
module.exports = { achar, abrir };
