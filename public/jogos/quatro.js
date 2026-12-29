"use strict";
Jogo.css(`.qua{position:relative;gap:calc(var(--l)*.016);padding:calc(var(--l)*.02);border-radius:16px;background:#2b3fae;grid-template-columns:repeat(7,1fr);grid-template-rows:repeat(6,1fr)}
.qua button{border-radius:50%;background:#0f1120;box-shadow:inset 0 3px 6px rgba(0,0,0,.5);overflow:hidden}.qua button::after{content:"";display:block;width:100%;height:100%;border-radius:50%}
.qua .j1::after{background:radial-gradient(circle at 35% 30%,#fda4af,#f43f5e 60%);animation:cai .32s cubic-bezier(.5,0,.9,.6)}.qua .j2::after{background:radial-gradient(circle at 35% 30%,#fde68a,#f59e0b 60%);animation:cai .32s cubic-bezier(.5,0,.9,.6)}
.qua .g{box-shadow:0 0 0 3px #fff}@keyframes cai{from{transform:translateY(-160%)}}@media(hover:hover){.qua button:not(.j1):not(.j2):hover{background:#1c2040}}`);
Jogo.registrar({
  nome: "Quatro em Linha", ajuda: "Solte as fichas nas colunas e alinhe quatro na horizontal, na vertical ou na diagonal antes do adversário.",
  modos: [{ id: "facil", nome: "Contra o computador · fácil" }, { id: "dificil", nome: "Contra o computador · difícil" }, { id: "2p", nome: "2 jogadores neste aparelho" }],
  iniciar(j, modo) {
    const C = 7, R = 6, box = Jogo.no("div", "grade qua"), aviso = Jogo.no("div", "aviso"), cel = [];
    j.tela.append(box, aviso); j.lado(box, { extra: 40, razao: C / R, max: 600 });
    const b = Array(C * R).fill(0), LIN = [];
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (x + dx * 3 >= 0 && x + dx * 3 < C && y + dy * 3 < R) LIN.push([0, 1, 2, 3].map(k => (y + dy * k) * C + x + dx * k));
    const cai = c => { for (let y = R - 1; y >= 0; y--) if (!b[y * C + c]) return y * C + c; return -1; }, venceu = () => LIN.find(l => b[l[0]] && l.every(i => b[i] === b[l[0]])), ORDEM = [3, 2, 4, 1, 5, 0, 6];
    let vez = 1;
    const nome = p => (modo === "2p" ? `Jogador ${p}` : p === 1 ? "Você" : "Computador");
    const dizer = () => { aviso.textContent = modo === "2p" ? `Vez do Jogador ${vez} (${vez === 1 ? "vermelho" : "amarelo"})` : vez === 1 ? "Sua vez" : "O computador está pensando…"; };
    function nota() { let s = 0; for (const l of LIN) { let a = 0, h = 0; for (const i of l) { if (b[i] === 2) a++; else if (b[i] === 1) h++; } if (a && !h) s += [0, 1, 6, 30][a] || 0; if (h && !a) s -= [0, 1, 6, 34][h] || 0; } for (let y = 0; y < R; y++) { if (b[y * C + 3] === 2) s += 4; else if (b[y * C + 3] === 1) s -= 4; } return s; }
    function busca(p, alfa, beta, prof) {
      if (venceu()) return p === 2 ? -10000 - prof : 10000 + prof;
      if (!prof || b.every(Boolean)) return prof ? 0 : nota();
      let m = p === 2 ? -1e9 : 1e9;
      for (const c of ORDEM) { const i = cai(c); if (i < 0) continue; b[i] = p; const v = busca(3 - p, alfa, beta, prof - 1); b[i] = 0; if (p === 2) { m = Math.max(m, v); alfa = Math.max(alfa, v); } else { m = Math.min(m, v); beta = Math.min(beta, v); } if (beta <= alfa) break; }
      return m;
    }
    function pensar() {
      if (!j.vivo) return;
      const ops = ORDEM.filter(c => cai(c) >= 0), prof = modo === "facil" ? 1 : 6;
      let melhor = ops[0], mv = -1e9;
      for (const c of ops) { const i = cai(c); b[i] = 2; let v = busca(1, -1e9, 1e9, prof); b[i] = 0; if (modo === "facil") v += Math.random() * 40; if (v > mv) { mv = v; melhor = c; } }
      jogar(melhor);
    }
    function jogar(c) {
      const i = cai(c);
      if (i < 0 || !j.vivo) return;
      b[i] = vez; cel[i].classList.add("j" + vez); j.som("toque");
      const l = venceu();
      if (l) { l.forEach(k => cel[k].classList.add("g")); aviso.textContent = `${nome(vez)} venceu!`; j.fim({ titulo: modo !== "2p" && vez === 1 ? "Você venceu!" : `${nome(vez)} venceu!`, vitoria: modo === "2p" || vez === 1, espera: 1300 }); return; }
      if (b.every(Boolean)) { j.fim({ titulo: "Empate!", texto: "O tabuleiro encheu.", espera: 900 }); return; }
      vez = 3 - vez; dizer();
      if (modo !== "2p" && vez === 2) j.depois(pensar, 420);
    }
    for (let i = 0; i < C * R; i++) { const n = Jogo.no("button"); n.type = "button"; n.setAttribute("aria-label", `Coluna ${i % C + 1}`); cel.push(n); box.append(n); j.ouvir(n, "click", () => { if (modo === "2p" || vez === 1) jogar(i % C); }); }
    j.teclas(k => { if (k < "1" || k > "7" || k.length > 1) return false; if (modo === "2p" || vez === 1) jogar(+k - 1); });
    dizer();
  }
});
