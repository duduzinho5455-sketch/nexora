"use strict";
Jogo.css(`.sud{grid-template-columns:repeat(9,1fr);grid-template-rows:repeat(9,1fr);background:#59608c;gap:1px;border:2px solid #59608c;border-radius:10px;overflow:hidden}.sud button{background:var(--painel);font-size:calc(var(--l)/9*.52);font-weight:600;color:#a5b4fc;display:grid;place-items:center;line-height:1}
.sud .f{color:var(--texto);font-weight:800}.sud .bd{border-right:2px solid #59608c}.sud .bb{border-bottom:2px solid #59608c}.sud .viz{background:#1c2036}.sud .ig{background:#2f3566}.sud .sel{background:#5146a8;color:#fff}.sud .er{color:var(--vermelho)}
.sud small{display:grid;grid-template-columns:repeat(3,1fr);width:90%;height:90%;font-size:calc(var(--l)/9*.23);color:var(--fraco);font-weight:600}.sud small i{font-style:normal;display:grid;place-items:center}
.num{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;width:min(430px,100%)}.num button{height:46px;border-radius:9px;background:var(--painel2);font-size:19px;font-weight:700;touch-action:manipulation}.num .t{font-size:12.5px}.num .on{background:var(--roxo)}.num .fim{opacity:.3}`);
Jogo.registrar({
  nome: "Sudoku", ajuda: "Preencha com números de 1 a 9 sem repetir na linha, na coluna nem no quadrado. Use Notas para marcar possibilidades.",
  modos: [{ id: "facil", nome: "Fácil" }, { id: "medio", nome: "Médio" }, { id: "dificil", nome: "Difícil" }],
  iniciar(j, modo) {
    const N = [...Array(9).keys()], mistura = () => Jogo.embaralhar([0, 1, 2]).flatMap(b => Jogo.embaralhar([0, 1, 2]).map(k => b * 3 + k));
    const l = mistura(), c = mistura(), d = Jogo.embaralhar([1, 2, 3, 4, 5, 6, 7, 8, 9]), sol = l.flatMap(y => c.map(x => d[(y * 3 + (y / 3 | 0) + x) % 9]));
    const par = Array.from({ length: 81 }, (_, i) => { const x = i % 9, y = i / 9 | 0, s = new Set(); for (const k of N) { s.add(y * 9 + k); s.add(k * 9 + x); s.add(((y / 3 | 0) * 3 + (k / 3 | 0)) * 9 + (x / 3 | 0) * 3 + k % 3); } s.delete(i); return [...s]; });
    // conta soluções (para no 2): garante que o desafio tem resposta única
    function conta(t) { let m = -1, op = null; for (let i = 0; i < 81; i++) if (!t[i]) { const u = new Set(par[i].map(k => t[k])), o = []; for (let v = 1; v < 10; v++) if (!u.has(v)) o.push(v); if (!op || o.length < op.length) { m = i; op = o; if (o.length < 2) break; } } if (m < 0) return 1; let n = 0; for (const v of op) { t[m] = v; n += conta(t); if (n > 1) break; } t[m] = 0; return n; }
    const g = sol.slice(); let falta = { facil: 38, medio: 46, dificil: 53 }[modo] || 38;
    for (const i of Jogo.embaralhar([...Array(81).keys()])) { if (!falta) break; const v = g[i]; g[i] = 0; if (conta(g.slice()) === 1) falta--; else g[i] = v; }
    const fixo = g.map(Boolean), notas = g.map(() => new Set()), box = Jogo.no("div", "grade sud"), num = Jogo.no("div", "num"); let sel = 40, nota = false, erros = 0, seg = 0;
    j.tela.append(box, num); j.lado(box, { extra: 118, max: 560 });
    const cel = g.map((_, i) => { const b = Jogo.no("button"); b.type = "button"; const x = i % 9, y = i / 9 | 0; if (x === 2 || x === 5) b.classList.add("bd"); if (y === 2 || y === 5) b.classList.add("bb"); b.setAttribute("aria-label", `Linha ${y + 1}, coluna ${x + 1}`); j.ouvir(b, "click", () => { sel = i; desenhar(); }); box.append(b); return b; });
    const bts = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => { const b = Jogo.no("button", "", v); j.ouvir(b, "click", () => por(v)); return b; }), bN = Jogo.no("button", "t", "Notas"), bA = Jogo.no("button", "t", "Apagar"), bD = Jogo.no("button", "t", "Dica");
    num.append(...bts.slice(0, 5), bN, ...bts.slice(5), bA, bD); num.querySelectorAll("button").forEach(b => { b.type = "button"; });
    j.ouvir(bN, "click", () => { nota = !nota; desenhar(); }); j.ouvir(bA, "click", () => por(0)); j.ouvir(bD, "click", () => { if (!fixo[sel] && g[sel] !== sol[sel]) { nota = false; g[sel] = sol[sel]; fixo[sel] = true; seg += 30; limpar(sel); j.som("bom"); desenhar(); fim(); } });
    const limpar = i => { notas[i].clear(); for (const k of par[i]) notas[k].delete(g[i]); };
    function por(v) {
      if (!j.vivo || fixo[sel]) return;
      if (nota && v) { if (!g[sel]) notas[sel].has(v) ? notas[sel].delete(v) : notas[sel].add(v); }
      else { g[sel] = g[sel] === v ? 0 : v; if (g[sel]) { if (g[sel] === sol[sel]) { limpar(sel); j.som("ponto"); } else { erros++; j.info("Erros", erros); j.som("ruim"); } } }
      desenhar(); fim();
    }
    const fim = () => { if (g.every((v, i) => v === sol[i])) j.fim({ titulo: "Completo!", vitoria: true, texto: `Tempo: ${Jogo.tempo(seg)} · ${erros} ${erros === 1 ? "erro" : "erros"}. Cada dica soma 30 segundos.` }); };
    function desenhar() {
      cel.forEach((b, i) => {
        b.classList.toggle("f", fixo[i]); b.classList.toggle("sel", i === sel); b.classList.toggle("viz", i !== sel && par[sel].includes(i)); b.classList.toggle("ig", i !== sel && !!g[i] && g[i] === g[sel]); b.classList.toggle("er", !!g[i] && g[i] !== sol[i]);
        if (g[i] || !notas[i].size) b.textContent = g[i] || ""; else { const s = Jogo.no("small"); for (let v = 1; v < 10; v++) s.append(Jogo.no("i", "", notas[i].has(v) ? v : "")); b.replaceChildren(s); }
      });
      bts.forEach((b, k) => b.classList.toggle("fim", g.filter((v, i) => v === k + 1 && sol[i] === v).length === 9)); bN.classList.toggle("on", nota);
    }
    j.teclas(k => { const m = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[k]; if (m) { sel = (sel + m + 81) % 81; desenhar(); } else if (/^[1-9]$/.test(k)) por(+k); else if (k === "Backspace" || k === "Delete" || k === "0") por(0); else if (k.toLowerCase() === "n") { nota = !nota; desenhar(); } else return false; });
    j.info("Erros", 0); j.info("Tempo", "0:00"); desenhar();
    j.cadaQuadro(dt => { const a = seg | 0; seg += dt; if ((seg | 0) !== a) j.info("Tempo", Jogo.tempo(seg)); });
  }
});
