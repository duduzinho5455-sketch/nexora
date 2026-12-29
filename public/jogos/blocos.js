"use strict";
Jogo.registrar({
  nome: "Quebra-Blocos", ajuda: "Mova a barra com o mouse, o dedo ou as setas. Não deixe a bola cair. Alguns blocos soltam bônus.",
  recorde: {},
  iniciar(j) {
    const W = 420, H = 560, t = j.canvas(W, H), g = t.g, COR = ["#f472b6", "#a78bfa", "#60a5fa", "#22d3ee", "#34d399", "#fbbf24"];
    let fase = 0, pontos = 0, vidas = 3, blocos = [], bolas = [], itens = [], faiscas = [], bx = W / 2, bw = 84, largo = 0, preso = true, tecla = 0;
    const FASES = [(x, y) => y < 5, (x, y) => (x + y) % 2 === 0, (x, y) => Math.abs(x - 3.5) + y < 6, (x, y) => x % 2 === 0 || y === 0, (x, y) => y < 6 && !(x > 2 && x < 5 && y > 1 && y < 4)];
    function montar() { blocos = []; const f = FASES[fase % FASES.length]; for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) if (f(x, y)) blocos.push({ x: 14 + x * 49.5, y: 50 + y * 24, w: 46, h: 20, c: COR[y], v: y === 0 && fase > 0 ? 2 : 1 }); saque(); }
    function saque() { bolas = [{ x: bx, y: H - 52, vx: 0, vy: 0 }]; preso = true; itens = []; }
    const vel = () => 290 + fase * 26;
    const lancar = () => { if (!preso) return; preso = false; const a = -Math.PI / 2 + (Math.random() - .5) * .7; bolas[0].vx = Math.cos(a) * vel(); bolas[0].vy = Math.sin(a) * vel(); j.som("toque"); };
    const hud = () => { j.info("Pontos", pontos); j.info("Vidas", vidas); j.info("Fase", fase + 1); };
    j.ouvir(window, "pointermove", e => { bx = t.ponto(e).x; }); j.ouvir(j.tela, "pointerdown", e => { bx = t.ponto(e).x; }); j.ouvir(j.tela, "pointerup", lancar);
    j.teclas(k => { if (k === "ArrowLeft" || k === "a") tecla = -1; else if (k === "ArrowRight" || k === "d") tecla = 1; else if (k === " " || k === "ArrowUp") lancar(); else return false; });
    j.ouvir(window, "keyup", e => { if (["ArrowLeft", "a", "ArrowRight", "d"].includes(e.key)) tecla = 0; });
    function quebra(b) {
      if (--b.v) { j.som("toque"); return; }
      blocos.splice(blocos.indexOf(b), 1); pontos += 10 + fase * 2; j.som("ponto");
      for (let i = 0; i < 7; i++) faiscas.push({ x: b.x + b.w / 2, y: b.y + 10, vx: (Math.random() - .5) * 240, vy: (Math.random() - .7) * 240, t: .5, c: b.c });
      if (Math.random() < .14) itens.push({ x: b.x + b.w / 2, y: b.y, k: ["largo", "bolas", "vida"][Math.random() < .12 ? 2 : Jogo.sortear(2)] });
    }
    function passo(dt) {
      bx += tecla * 460 * dt; const w = largo > 0 ? bw * 1.5 : bw; largo -= dt; bx = Math.max(w / 2, Math.min(W - w / 2, bx));
      if (preso) { bolas[0].x = bx; return; }
      for (const b of bolas) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 7) { b.x = 7; b.vx = Math.abs(b.vx); } if (b.x > W - 7) { b.x = W - 7; b.vx = -Math.abs(b.vx); } if (b.y < 7) { b.y = 7; b.vy = Math.abs(b.vy); }
        if (b.vy > 0 && b.y > H - 43 && b.y < H - 28 && Math.abs(b.x - bx) < w / 2 + 7) { const a = -Math.PI / 2 + (b.x - bx) / (w / 2 + 7) * 1.05; b.vx = Math.cos(a) * vel(); b.vy = Math.sin(a) * vel(); b.y = H - 43; j.som("toque"); }
        const h = blocos.find(k => b.x > k.x - 7 && b.x < k.x + k.w + 7 && b.y > k.y - 7 && b.y < k.y + k.h + 7);
        if (h) { const ox = Math.min(b.x - h.x + 7, h.x + h.w + 7 - b.x), oy = Math.min(b.y - h.y + 7, h.y + h.h + 7 - b.y); if (ox < oy) b.vx = b.x < h.x + h.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); else b.vy = b.y < h.y + h.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); quebra(h); hud(); }
      }
      bolas = bolas.filter(b => b.y < H + 10);
      for (const i of itens) { i.y += 130 * dt; if (i.y > H - 48 && i.y < H - 24 && Math.abs(i.x - bx) < w / 2 + 10) { i.y = 999; j.som("bom"); if (i.k === "largo") largo = 12; else if (i.k === "vida") vidas++; else for (const b of bolas.slice(0, 3)) bolas.push({ ...b, vx: -b.vx || 90 }); hud(); } }
      itens = itens.filter(i => i.y < H);
      if (!bolas.length) { vidas--; hud(); if (vidas <= 0) { j.fim({ titulo: "Fim de jogo", pontos, texto: `Você chegou à fase ${fase + 1}.` }); return; } j.som("ruim"); saque(); }
      if (!blocos.length) { fase++; pontos += 100; j.som("bom"); hud(); montar(); }
    }
    j.cadaQuadro(dt => {
      for (let i = 0; i < 3 && j.vivo; i++) passo(dt / 3);
      g.fillStyle = "#0f1120"; g.fillRect(0, 0, W, H);
      for (const b of blocos) { g.fillStyle = b.c; g.globalAlpha = b.v > 1 ? 1 : .88; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 5); g.fill(); if (b.v > 1) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); } } g.globalAlpha = 1;
      for (const f of faiscas) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; g.globalAlpha = Math.max(0, f.t * 2); g.fillStyle = f.c; g.fillRect(f.x, f.y, 4, 4); } g.globalAlpha = 1; faiscas = faiscas.filter(f => f.t > 0);
      g.font = "700 13px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
      for (const i of itens) { g.fillStyle = "#fbbf24"; g.beginPath(); g.arc(i.x, i.y, 11, 0, 7); g.fill(); g.fillStyle = "#111"; g.fillText({ largo: "↔", bolas: "●", vida: "+1" }[i.k], i.x, i.y + 1); }
      const w = largo > 0 ? bw * 1.5 : bw; g.fillStyle = largo > 0 ? "#fbbf24" : "#8b5cf6"; g.beginPath(); g.roundRect(bx - w / 2, H - 36, w, 12, 6); g.fill();
      g.fillStyle = "#fff"; for (const b of bolas) { g.beginPath(); g.arc(b.x, b.y, 7, 0, 7); g.fill(); }
      if (preso) { g.fillStyle = "#9aa0bd"; g.font = "600 15px system-ui"; g.fillText("Toque ou aperte Espaço para lançar", W / 2, H - 100); }
    });
    hud(); montar();
  }
});
