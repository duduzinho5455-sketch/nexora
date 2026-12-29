"use strict";
Jogo.css(`.min{gap:3px}.min button{aspect-ratio:1;border-radius:6px;background:var(--painel2);font-weight:800;font-size:calc(var(--l)/var(--n)*.52);line-height:1;display:grid;place-items:center;touch-action:manipulation}
.min button:hover{filter:brightness(1.15)}.min .ab{background:#10121f;cursor:default;filter:none}.min .bum{background:var(--vermelho)}.min .flag{color:var(--ambar)}
.min .n1{color:#60a5fa}.min .n2{color:#34d399}.min .n3{color:#f87171}.min .n4{color:#c084fc}.min .n5{color:#fbbf24}.min .n6{color:#22d3ee}.min .n7{color:#f472b6}.min .n8{color:#e5e7eb}
.minb{display:flex;gap:8px;align-items:center}`);
const FACIL = { facil: [9, 10], medio: [12, 24], dificil: [15, 45] };
Jogo.registrar({
  nome: "Campo Minado", ajuda: "Abra todas as casas sem mina. O número diz quantas minas estão em volta. Marque com o botão direito, segurando o dedo ou ligando a bandeira.",
  modos: [{ id: "facil", nome: "Fácil · 9×9, 10 minas" }, { id: "medio", nome: "Médio · 12×12, 24 minas" }, { id: "dificil", nome: "Difícil · 15×15, 45 minas" }],
  iniciar(j, modo) {
    const [N, M] = FACIL[modo] || FACIL.facil, box = Jogo.no("div", "grade min"), barra = Jogo.no("div", "minb"), bt = Jogo.no("button", "bt", "⚑ Bandeira: desligada");
    box.style.gridTemplateColumns = `repeat(${N},1fr)`; box.style.setProperty("--n", N);
    barra.append(bt); j.tela.append(box, barra); j.lado(box, { extra: 58, max: 600 });
    let minas = null, abertas = 0, marcar = false, seg = 0, flags = 0;
    const cel = Array.from({ length: N * N }, (_, i) => { const b = Jogo.no("button"); b.type = "button"; b.dataset.i = i; b.setAttribute("aria-label", `Casa ${i % N + 1}, ${(i / N | 0) + 1}`); box.append(b); return { b, ab: false, fl: false }; });
    const viz = i => { const x = i % N, y = i / N | 0, r = []; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const a = x + dx, c = y + dy; if ((dx || dy) && a >= 0 && c >= 0 && a < N && c < N) r.push(c * N + a); } return r; };
    const conta = i => viz(i).filter(k => minas.has(k)).length;
    function semear(i) { const fora = new Set([i, ...viz(i)]); minas = new Set(Jogo.embaralhar([...cel.keys()].filter(k => !fora.has(k))).slice(0, M)); }
    function abrir(i) {
      if (cel[i].ab || cel[i].fl) return;
      if (!minas) semear(i);
      if (minas.has(i)) { for (const k of minas) cel[k].b.textContent = "✹"; cel[i].b.classList.add("bum"); j.fim({ titulo: "Bum!", texto: `Faltavam ${N * N - M - abertas} casas.`, espera: 1100 }); return; }
      const fila = [i];
      while (fila.length) {
        const k = fila.pop(), c = cel[k];
        if (c.ab || c.fl) continue;
        c.ab = true; abertas++; c.b.classList.add("ab");
        const n = conta(k);
        if (n) { c.b.textContent = n; c.b.classList.add("n" + n); } else fila.push(...viz(k));
      }
      j.som("toque");
      if (abertas === N * N - M) { for (const k of minas) { cel[k].b.textContent = "⚑"; cel[k].b.classList.add("flag"); } j.fim({ titulo: "Campo limpo!", vitoria: true, texto: `Você terminou em ${Jogo.tempo(seg)}.`, espera: 800 }); }
    }
    function bandeira(i) { const c = cel[i]; if (c.ab) return; c.fl = !c.fl; flags += c.fl ? 1 : -1; c.b.textContent = c.fl ? "⚑" : ""; c.b.classList.toggle("flag", c.fl); j.info("Minas", M - flags); j.som("toque"); }
    // clicar num número já resolvido abre as casas em volta
    function acorde(i) { const v = viz(i); if (v.filter(k => cel[k].fl).length === conta(i)) for (const k of v) if (j.vivo) abrir(k); }
    let seguro = 0, longo = false;
    const de = e => { const b = e.target.closest("[data-i]"); return b ? +b.dataset.i : -1; };
    j.ouvir(box, "pointerdown", e => { const i = de(e); longo = false; clearTimeout(seguro); if (i >= 0 && e.pointerType !== "mouse") seguro = j.depois(() => { longo = true; if (j.vivo) { bandeira(i); navigator.vibrate && navigator.vibrate(20); } }, 380); });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) j.ouvir(box, ev, () => clearTimeout(seguro));
    j.ouvir(box, "click", e => { const i = de(e); if (i < 0 || longo || !j.vivo) return; if (cel[i].ab) acorde(i); else if (marcar) bandeira(i); else abrir(i); });
    j.ouvir(box, "contextmenu", e => { e.preventDefault(); const i = de(e); if (i >= 0 && !longo && j.vivo) bandeira(i); });
    j.ouvir(bt, "click", () => { marcar = !marcar; bt.textContent = `⚑ Bandeira: ${marcar ? "ligada" : "desligada"}`; bt.classList.toggle("forte", marcar); });
    j.info("Minas", M); j.info("Tempo", "0:00");
    j.cadaQuadro(dt => { if (!minas) return; const a = seg | 0; seg += dt; if ((seg | 0) !== a) j.info("Tempo", Jogo.tempo(seg)); });
  }
});
