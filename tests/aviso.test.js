// Aviso da atualização: aparece uma vez para cada pessoa, vai por notificação para quem ativou, não repete quando o
// servidor reinicia e não passa por cima de um aviso escrito por um ADM.
"use strict";
const fs = require("node:fs"), path = require("node:path");
const S = require("./servidor"), C = require("./chrome"), { sleep, conectar } = S, { ok, fim } = S.placar();
const PORTA = 4735, ID = "2027-01-estabilidade";

(async () => {
  let s, ch;
  const semAviso = mais => { const d = S.dados(["ana", "bia"], mais); d.migrations = d.migrations.filter(x => x !== ID); return d; };
  const ler = () => JSON.parse(fs.readFileSync(path.join(s.dir, "nexora.json"), "utf8"));
  try {
    console.log("1) Primeira vez que a versão nova liga");
    const db = semAviso({ settings: { regOpen: true, announce: { id: "2026-12-musica-e-tela", title: "A Auryx foi atualizada", text: "antigo", by: "Equipe Auryx", at: 1 } } });
    db.users.u_bia.push = [{ endpoint: "https://fcm.googleapis.com/envio/teste", keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } }];
    s = await S.subir({ porta: PORTA, db });
    let a = await conectar(s, "ana");
    const an = a.pronto.announce || {};
    ok(an.id === ID && an.text.length > 200, "o aviso novo substitui o da atualização passada", an.id);
    ok(!/undefined|null|\$\{/.test(an.title + an.text), "texto sem pedaço quebrado");
    await sleep(1500);
    ok(ler().audit.some(x => /1 notificaç/.test((x.details || {}).reason || "")), "notificação para quem ativou (1 aparelho no teste)");
    a.close(); await s.parar();
    s = await S.subir({ porta: PORTA, dir: s.dir }); a = await conectar(s, "ana");
    ok(a.pronto.announce.at === an.at && ler().audit.filter(x => /janeiro de 2027/.test((x.details || {}).reason || "")).length === 1, "reiniciar não repete o aviso nem a notificação");
    a.close();
    if (C.achar()) {
      ch = await C.abrir();
      const p = await ch.aba({ antes: `if (location.hostname === "127.0.0.1") localStorage["nx:token"] = JSON.stringify(${JSON.stringify(S.tok("ana"))});` });
      await p.c("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
      await p.ir(s.url + "/");
      const t = await p.ate(() => { const m = document.querySelector(".announce-modal"); return m && m.innerText; }, 15000);
      ok(!!t && t.includes(an.title), "a pessoa vê o aviso ao abrir o app");
      const cabe = await p.js(() => { const b = document.querySelector(".announce-modal [data-close]").getBoundingClientRect(), m = document.querySelector(".announce-modal"); return m.getBoundingClientRect().right <= innerWidth + 1 && (b.bottom <= innerHeight || [...m.querySelectorAll("*"), m].some(x => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY))); });
      ok(cabe, "no celular, o texto cabe na largura e dá para chegar no botão Entendi");
      if (process.env.FOTO) { await sleep(600); await p.foto(process.env.FOTO); }
      await p.js(() => [...document.querySelectorAll(".announce-modal [data-close]")].pop().click()); await sleep(400);
      await p.ir(s.url + "/"); await p.ate(() => !!document.querySelector('[data-act="server"]'), 15000); await sleep(2000);
      ok(!(await p.js(() => !!document.querySelector(".announce-modal"))), "e não aparece de novo na próxima vez");
    } else console.log("  (Chrome não encontrado: a parte da tela foi pulada)");
    await s.parar();

    console.log("2) Já existe um aviso escrito por um ADM");
    s = await S.subir({ porta: PORTA, db: semAviso({ settings: { regOpen: true, announce: { id: "a1b2c3", title: "Evento hoje", text: "às 20h", by: "duduzinho5455", at: 5 } } }) });
    a = await conectar(s, "ana");
    ok(a.pronto.announce.id === "a1b2c3", "o aviso do ADM continua no lugar");
    a.close();
  } catch (e) { ok(false, "erro inesperado", (e && e.stack) + "\n" + (s ? s.out.slice(-1000) : "")); }
  if (ch) await ch.fechar();
  if (s) await s.parar("SIGKILL");
  process.exit(fim());
})();
