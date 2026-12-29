"use strict";
Jogo.css(`.mem{gap:8px;perspective:900px}.mem button{position:relative;border-radius:12px;transform-style:preserve-3d;transition:transform .28s}.mem button.v{transform:rotateY(180deg)}
.mem s{position:absolute;inset:0;display:grid;place-items:center;border-radius:12px;backface-visibility:hidden;-webkit-backface-visibility:hidden;text-decoration:none;font-size:calc(var(--l)/var(--c)*.46)}
.mem s:first-child{background:linear-gradient(140deg,#2b2f55,#1d2140);border:1px solid var(--linha)}.mem s:first-child::after{content:"";width:34%;aspect-ratio:1;border-radius:30%;border:3px solid #4b5190;transform:rotate(45deg)}
.mem s:last-child{background:var(--painel2);transform:rotateY(180deg)}.mem .ok s:last-child{background:#14392f;box-shadow:inset 0 0 0 2px var(--verde)}`);
Jogo.registrar({
  nome: "Memória", ajuda: "Vire duas cartas por vez e ache todos os pares. No modo de dois, quem acerta joga de novo.",
  modos: [{ id: "8", nome: "Sozinho · 8 pares" }, { id: "15", nome: "Sozinho · 15 pares" }, { id: "2p", nome: "2 jogadores · 15 pares" }],
  iniciar(j, modo) {
    const dois = modo === "2p", P = modo === "8" ? 8 : 15, C = P === 8 ? 4 : 5, R = P === 8 ? 4 : 6;
    const box = Jogo.no("div", "grade mem"), aviso = Jogo.no("div", "aviso");
    box.style.cssText = `grid-template-columns:repeat(${C},1fr);grid-template-rows:repeat(${R},1fr);--c:${C}`;
    j.tela.append(box, aviso); j.lado(box, { extra: 40, razao: C / R, max: 520 });
    const cartas = Jogo.embaralhar(["🚀", "🎮", "🎧", "🐙", "🍕", "⚡", "🌵", "🦊", "🎲", "🛸", "🍉", "🔥", "🐸", "💎", "🌙", "🎸", "🦖", "🍩"]).slice(0, P);
    let ab = [], achou = 0, jogadas = 0, vez = 0; const pts = [0, 0];
    const mostrar = () => { if (dois) { j.info("Jogador 1", pts[0]); j.info("Jogador 2", pts[1]); aviso.textContent = `Vez do Jogador ${vez + 1}`; } else j.info("Jogadas", jogadas); };
    Jogo.embaralhar([...cartas, ...cartas]).forEach((c, i) => {
      const b = Jogo.no("button"); b.type = "button"; b.setAttribute("aria-label", "Carta " + (i + 1)); b.append(Jogo.no("s"), Jogo.no("s", "", c)); box.append(b);
      j.ouvir(b, "click", () => {
        if (!j.vivo || ab.length === 2 || b.classList.contains("v")) return;
        b.classList.add("v"); ab.push({ b, c }); j.som("toque");
        if (ab.length < 2) return;
        jogadas++;
        const [x, y] = ab;
        if (x.c === y.c) {
          achou++; pts[vez]++; x.b.classList.add("ok"); y.b.classList.add("ok"); ab = []; j.som("ponto"); mostrar();
          if (achou === P) j.fim(dois ? { titulo: pts[0] === pts[1] ? "Empate!" : `Jogador ${pts[0] > pts[1] ? 1 : 2} venceu!`, vitoria: true, texto: `${pts[0]} a ${pts[1]}`, espera: 700 } : { titulo: "Todos os pares!", vitoria: true, texto: `Você terminou em ${jogadas} jogadas. O mínimo possível é ${P}.`, espera: 700 });
        } else { vez = dois ? 1 - vez : 0; mostrar(); j.depois(() => { x.b.classList.remove("v"); y.b.classList.remove("v"); ab = []; }, 750); }
      });
    });
    mostrar();
  }
});
