"use strict";
Jogo.css(`.dam{border-radius:12px;overflow:hidden;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);box-shadow:0 0 0 6px var(--painel2)}
.dam button{position:relative;display:grid;place-items:center;background:#c9c4e6}.dam .e{background:#4b4580}.dam .de{background:#7c6fd0}.dam .ul{background:#5d5599}
.dam .alvo::before{content:"";width:30%;height:30%;border-radius:50%;background:rgba(255,255,255,.55)}.dam .pode b{box-shadow:0 0 0 3px var(--ciano),0 4px 8px rgba(0,0,0,.45)}
.dam b{width:76%;height:76%;border-radius:50%;box-shadow:0 4px 8px rgba(0,0,0,.45);display:grid;place-items:center;font-size:calc(var(--l)/8*.42);line-height:1}.dam .p1{background:radial-gradient(circle at 35% 30%,#fff,#d9dcef 65%);color:#4c1d95}.dam .p2{background:radial-gradient(circle at 35% 30%,#5b5f86,#1b1d30 65%);color:#fbbf24}`);
Jogo.registrar({
  nome: "Damas", ajuda: "Regras brasileiras: capturar é obrigatório, sempre pelo caminho que tira mais peças. A dama anda e captura à distância.",
  modos: [{ id: "facil", nome: "Contra o computador · fácil" }, { id: "dificil", nome: "Contra o computador · difícil" }, { id: "2p", nome: "2 jogadores neste aparelho" }],
  iniciar(j, modo) {
    // tabuleiro: 0 vazio · 1/2 pedra · 3/4 dama (dono = ímpar → 1, par → 2)
    const box = Jogo.no("div", "grade dam"), aviso = Jogo.no("div", "aviso"), DD = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    j.tela.append(box, aviso); j.lado(box, { extra: 48, max: 580 });
    let b = Array.from({ length: 64 }, (_, i) => { const x = i % 8, y = i >> 3; return (x + y) % 2 ? (y < 3 ? 2 : y > 4 ? 1 : 0) : 0; });
    const dono = p => (p ? (p % 2 ? 1 : 2) : 0), ok = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
    function capturas(t, de) {
      const p = t[de], eu = dono(p), dama = p > 2, res = [];
      const andar = (i, comidas, trilha) => {
        const x = i % 8, y = i >> 3; let achou = false;
        for (const [dx, dy] of DD) {
          let a = x + dx, c = y + dy;
          if (dama) while (ok(a, c) && (!t[c * 8 + a] || c * 8 + a === de)) { a += dx; c += dy; }
          if (!ok(a, c)) continue;
          const alvo = c * 8 + a;
          if (!t[alvo] || dono(t[alvo]) === eu || comidas.includes(alvo)) continue;
          let e = a + dx, f = c + dy;
          while (ok(e, f) && (!t[f * 8 + e] || f * 8 + e === de)) { achou = true; andar(f * 8 + e, [...comidas, alvo], [...trilha, f * 8 + e]); if (!dama) break; e += dx; f += dy; }
        }
        if (!achou && comidas.length) res.push({ de, para: i, comidas, trilha });
      };
      andar(de, [], []);
      return res;
    }
    function jogadas(t, eu) {
      let cap = [];
      for (let i = 0; i < 64; i++) if (dono(t[i]) === eu) cap.push(...capturas(t, i));
      if (cap.length) { const m = Math.max(...cap.map(c => c.comidas.length)); return cap.filter(c => c.comidas.length === m); }
      const r = [];
      for (let i = 0; i < 64; i++) {
        if (dono(t[i]) !== eu) continue;
        const x = i % 8, y = i >> 3;
        for (const [dx, dy] of DD) {
          if (t[i] < 3 && dy !== (eu === 1 ? -1 : 1)) continue;
          let a = x + dx, c = y + dy;
          while (ok(a, c) && !t[c * 8 + a]) { r.push({ de: i, para: c * 8 + a, comidas: [], trilha: [c * 8 + a] }); if (t[i] < 3) break; a += dx; c += dy; }
        }
      }
      return r;
    }
    function aplicar(t, m) { const n = t.slice(); let p = n[m.de]; n[m.de] = 0; for (const c of m.comidas) n[c] = 0; const y = m.para >> 3; if (p === 1 && y === 0) p = 3; if (p === 2 && y === 7) p = 4; n[m.para] = p; return n; }
    const nota = t => { let s = 0; for (let i = 0; i < 64; i++) { const p = t[i]; if (!p) continue; const y = i >> 3, x = i % 8, v = p > 2 ? 32 : 10 + (p === 1 ? 7 - y : y) * .4 + (x > 1 && x < 6 ? .4 : 0); s += dono(p) === 2 ? v : -v; } return s; };
    function busca(t, eu, prof, alfa, beta) {
      const js = jogadas(t, eu);
      if (!js.length) return eu === 2 ? -1000 - prof : 1000 + prof;
      if (prof <= 0 && !js[0].comidas.length || prof < -6) return nota(t);
      let m = eu === 2 ? -1e9 : 1e9;
      for (const k of js) { const v = busca(aplicar(t, k), 3 - eu, prof - 1, alfa, beta); if (eu === 2) { m = Math.max(m, v); alfa = Math.max(alfa, v); } else { m = Math.min(m, v); beta = Math.min(beta, v); } if (beta <= alfa) break; }
      return m;
    }
    let vez = 1, legais = jogadas(b, 1), sel = -1, ult = [], semCaptura = 0;
    const cel = b.map((_, i) => { const n = Jogo.no("button", (i % 8 + (i >> 3)) % 2 ? "e" : ""); n.type = "button"; n.setAttribute("aria-label", `Casa ${"abcdefgh"[i % 8]}${8 - (i >> 3)}`); box.append(n); j.ouvir(n, "click", () => toque(i)); return n; });
    function desenhar() {
      const humano = modo === "2p" || vez === 1;
      cel.forEach((n, i) => {
        n.replaceChildren(); n.classList.remove("de", "alvo", "pode", "ul");
        if (ult.includes(i)) n.classList.add("ul");
        if (b[i]) n.append(Jogo.no("b", "p" + dono(b[i]), b[i] > 2 ? "♛" : ""));
        if (humano && j.vivo) { if (i === sel) n.classList.add("de"); if (sel < 0 && legais.some(m => m.de === i)) n.classList.add("pode"); if (legais.some(m => m.de === sel && m.para === i)) n.classList.add("alvo"); }
      });
      const obriga = legais[0] && legais[0].comidas.length ? " — captura obrigatória" : "";
      aviso.textContent = modo === "2p" ? `Vez das ${vez === 1 ? "claras" : "escuras"}${obriga}` : vez === 1 ? "Sua vez" + obriga : "O computador está pensando…";
      j.info("Claras", b.filter(p => dono(p) === 1).length); j.info("Escuras", b.filter(p => dono(p) === 2).length);
    }
    function toque(i) {
      if (!j.vivo || (modo !== "2p" && vez === 2)) return;
      const m = legais.find(k => k.de === sel && k.para === i);
      if (m) return fazer(m);
      sel = legais.some(k => k.de === i) && sel !== i ? i : -1; if (sel >= 0) j.som("toque"); desenhar();
    }
    function fazer(m) {
      semCaptura = m.comidas.length || b[m.de] < 3 ? 0 : semCaptura + 1;
      b = aplicar(b, m); ult = [m.de, m.para]; sel = -1; vez = 3 - vez; legais = jogadas(b, vez); j.som(m.comidas.length ? "ponto" : "toque");
      const venc = legais.length ? 0 : 3 - vez;
      if (venc) { desenhar(); j.fim({ titulo: modo === "2p" ? `As ${venc === 1 ? "claras" : "escuras"} venceram!` : venc === 1 ? "Você venceu!" : "O computador venceu", vitoria: modo === "2p" || venc === 1, espera: 900 }); return; }
      if (semCaptura >= 40) { desenhar(); j.fim({ titulo: "Empate", texto: "20 lances seguidos só de dama, sem captura.", espera: 900 }); return; }
      desenhar();
      if (modo !== "2p" && vez === 2) j.depois(() => {
        let melhor = [], mv = -1e9;
        for (const k of legais) { let v = busca(aplicar(b, k), 1, modo === "facil" ? 0 : 4, -1e9, 1e9); if (modo === "facil") v += Math.random() * 14; if (v > mv + .01) { mv = v; melhor = [k]; } else if (Math.abs(v - mv) <= .01) melhor.push(k); }
        fazer(melhor[Jogo.sortear(melhor.length)]);
      }, 450);
    }
    desenhar();
  }
});
