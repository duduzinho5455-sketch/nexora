"use strict";
Jogo.css(`.fus{position:relative;border-radius:14px;background:var(--painel);--g:calc(var(--l)*.025);--c:calc((var(--l) - var(--g)*5)/4)}
.fus i,.fus b{position:absolute;width:var(--c);height:var(--c);border-radius:10px;left:calc(var(--g) + var(--x)*(var(--c) + var(--g)));top:calc(var(--g) + var(--y)*(var(--c) + var(--g)))}
.fus i{background:var(--painel2)}.fus b{display:grid;place-items:center;font-size:calc(var(--c)*var(--f));font-weight:800;transition:left .11s,top .11s;background:var(--k);color:var(--t)}
.fus b.novo{animation:nasce .16s ease-out}.fus b.une{animation:une .18s ease-out;z-index:1}@keyframes nasce{from{transform:scale(.3);opacity:0}}@keyframes une{50%{transform:scale(1.12)}}`);
const COR = { 2: "#2c3150", 4: "#39407a", 8: "#4f46b8", 16: "#6d4be0", 32: "#8b5cf6", 64: "#a855f7", 128: "#c04bd8", 256: "#e0559b", 512: "#f0705f", 1024: "#f59e0b", 2048: "#22d3ee" };
Jogo.registrar({
  nome: "Fusão 2048", ajuda: "Deslize ou use as setas para mover tudo de uma vez. Peças iguais se juntam. Chegue ao 2048 — e continue, se conseguir.",
  recorde: {},
  iniciar(j) {
    const box = Jogo.no("div", "fus"), pecas = new Set();
    j.tela.append(box); j.lado(box, { max: 480 });
    for (let i = 0; i < 16; i++) { const n = Jogo.no("i"); n.style.cssText = `--x:${i % 4};--y:${i >> 2}`; box.append(n); }
    let g = Array.from({ length: 4 }, () => Array(4).fill(null)), pontos = 0, ganhou = false;
    const pintar = p => { p.el.textContent = p.v; const s = p.el.style; s.setProperty("--x", p.x); s.setProperty("--y", p.y); s.setProperty("--k", COR[p.v] || "#10b981"); s.setProperty("--t", p.v >= 1024 ? "#0b0c14" : "#fff"); s.setProperty("--f", p.v < 100 ? .46 : p.v < 1000 ? .38 : .3); };
    function nova() {
      const vagas = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (!g[y][x]) vagas.push([x, y]);
      if (!vagas.length) return;
      const [x, y] = vagas[Jogo.sortear(vagas.length)], p = { v: Math.random() < .9 ? 2 : 4, x, y, el: Jogo.no("b", "novo") };
      g[y][x] = p; pecas.add(p); pintar(p); box.append(p.el);
    }
    const podeMover = () => g.some((l, y) => l.some((p, x) => !p || (x < 3 && g[y][x + 1] && g[y][x + 1].v === p.v) || (y < 3 && g[y + 1][x] && g[y + 1][x].v === p.v)));
    function mover(d) {
      let mudou = false, uniu = false;
      const hor = d === "esq" || d === "dir", rev = d === "dir" || d === "baixo";
      const novo = Array.from({ length: 4 }, () => Array(4).fill(null));
      for (let a = 0; a < 4; a++) {
        let linha = []; for (let b = 0; b < 4; b++) { const p = hor ? g[a][b] : g[b][a]; if (p) linha.push(p); }
        if (rev) linha.reverse();
        const sai = [];
        for (const p of linha) {
          const u = sai.at(-1);
          if (u && u.v === p.v && !u.junta) { u.junta = p; } else sai.push(p);
        }
        sai.forEach((p, i) => {
          const b = rev ? 3 - i : i, x = hor ? b : a, y = hor ? a : b;
          if (p.x !== x || p.y !== y || p.junta) mudou = true;
          p.x = x; p.y = y; novo[y][x] = p;
          if (p.junta) { const q = p.junta; delete p.junta; q.x = x; q.y = y; pintar(q); pecas.delete(q); j.depois(() => q.el.remove(), 110); pintar(p); p.v *= 2; pontos += p.v; uniu = true; j.depois(() => { p.el.className = ""; void p.el.offsetWidth; p.el.className = "une"; pintar(p); }, 90); }
          else { p.el.className = ""; pintar(p); }
        });
      }
      if (!mudou) return;
      g = novo; nova();
      j.som(uniu ? "ponto" : "toque"); j.info("Pontos", pontos);
      if (!ganhou && [...pecas].some(p => p.v === 2048)) { ganhou = true; j.som("vitoria"); aviso.textContent = "Você fez 2048! Continue para bater seu recorde."; }
      if (!podeMover()) j.fim({ titulo: ganhou ? "Fim — e com 2048!" : "Sem jogadas", vitoria: ganhou, pontos, espera: 900 });
    }
    const aviso = Jogo.no("div", "aviso"); j.tela.append(aviso);
    j.info("Pontos", 0); nova(); nova(); j.direcao(mover);
  }
});
