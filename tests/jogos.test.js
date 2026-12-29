// Catálogo de jogos próprios: arquivos, capas, endereços aceitos e acréscimo sem repetir.
"use strict";
const fs = require("node:fs"), path = require("node:path");
const J = require("../lib/jogos"), PUB = path.join(__dirname, "..", "public");
let pass = 0, failN = 0;
const ok = (c, m, x = "") => { if (c) { pass++; console.log("  OK    " + m); } else { failN++; console.log("  FALHA " + m, x); } };
const falta = J.JOGOS.filter(g => !fs.existsSync(path.join(PUB, "jogos", g.id + ".js")) || !fs.existsSync(path.join(PUB, g.img)));
ok(J.JOGOS.length === 10 && !falta.length, "todo jogo do catálogo tem arquivo e capa", falta.map(g => g.id));
ok(J.JOGOS.every(g => J.JOGO_URL.test(g.url) && J.CAPA_URL.test(g.img)), "endereços no formato aceito pelo painel ADM");
ok(!["/jogos/jogar.html?j=a&x=1", "/jogos/../server.js", "//mal.com/jogos/jogar.html?j=a", "javascript:alert(1)", "/jogos/jogar.html?j=a\n"].some(u => J.JOGO_URL.test(u) && !/\n$/.test(u)), "endereço interno estranho é recusado");
const lista = [{ id: "bunker9", name: "Bunker 9", order: 1 }, { id: "damas", name: "Minha Damas", order: 7 }];
ok(J.acrescentar(lista) === 9 && lista.length === 11 && lista.find(g => g.id === "damas").name === "Minha Damas", "acrescenta só os que faltam e não mexe nos do ADM");
ok(J.acrescentar(lista) === 0 && new Set(lista.map(g => g.order)).size === 11, "rodar de novo não repete nada");
const sw = fs.readFileSync(path.join(PUB, "sw.js"), "utf8");
ok(/startsWith\("\/jogos\/"\)\) return/.test(sw), "o app guardado no aparelho não atrapalha os jogos");
console.log(`\n${pass} ok, ${failN} falha(s)`);
process.exit(failN ? 1 : 0);
