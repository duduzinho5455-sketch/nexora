"use strict";
Jogo.registrar({
  nome: "Chuva de Meteoros", ajuda: "Mova a nave com o mouse, o dedo ou as setas. Ela atira sozinha. Destrua os meteoros antes que eles acertem você.",
  recorde: {},
  iniciar(j) {
    const W = 420, H = 600, t = j.canvas(W, H), g = t.g;
    let nx = W / 2, ny = H - 80, alvo = null, tiros = [], met = [], itens = [], pf = [], pontos = 0, vidas = 3, rel = 0, prox = 0, arma = 1, invul = 0, T = 0; const k = {};
    const est = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 90 }));
    const hud = () => { j.info("Pontos", pontos); j.info("Vidas", vidas); };
    j.ouvir(window, "pointermove", e => { if (e.pointerType === "mouse" || e.buttons) alvo = t.ponto(e); });
    j.ouvir(j.tela, "pointerdown", e => { alvo = t.ponto(e); });
    j.teclas(key => { const m = { ArrowLeft: "e", a: "e", ArrowRight: "d", d: "d", ArrowUp: "c", w: "c", ArrowDown: "b", s: "b" }[key]; if (!m) return false; k[m] = 1; alvo = null; });
    j.ouvir(window, "keyup", e => { const m = { ArrowLeft: "e", a: "e", ArrowRight: "d", d: "d", ArrowUp: "c", w: "c", ArrowDown: "b", s: "b" }[e.key]; if (m) k[m] = 0; });
    const novo = (x, y, r, vx, vy) => met.push({ x, y, r, vx, vy, a: 0, va: (Math.random() - .5) * 3, v: Math.ceil(r / 12), f: Array.from({ length: 9 }, () => .75 + Math.random() * .35), c: 215 + Jogo.sortear(60) });
    const boom = (x, y, c, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 40 + Math.random() * 190; pf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: .6, c }); } };
    j.cadaQuadro(dt => {
      T += dt; const nivel = 1 + T / 22;
      if (alvo) { const f = Math.min(1, dt * 14); nx += (alvo.x - nx) * f; ny += (alvo.y - 34 - ny) * f; }
      nx += ((k.d || 0) - (k.e || 0)) * 330 * dt; ny += ((k.b || 0) - (k.c || 0)) * 330 * dt; nx = Math.max(16, Math.min(W - 16, nx)); ny = Math.max(60, Math.min(H - 24, ny));
      if ((rel -= dt) <= 0) { rel = Math.max(.13, .24 - arma * .02); for (let i = 0; i < arma; i++) tiros.push({ x: nx + (i - (arma - 1) / 2) * 13, y: ny - 20, vx: (i - (arma - 1) / 2) * 36 }); }
      if ((prox -= dt) <= 0) { prox = Math.max(.24, 1.05 - nivel * .1) * (.6 + Math.random() * .8); const r = 14 + Math.random() * Math.min(26, 10 + nivel * 4); novo(r + Math.random() * (W - r * 2), -r, r, (Math.random() - .5) * 70, 70 + Math.random() * 50 + nivel * 13); }
      for (const s of tiros) { s.y -= 560 * dt; s.x += s.vx * dt; } tiros = tiros.filter(s => s.y > -10 && !s.x0);
      invul -= dt;
      for (const m of [...met]) {
        m.x += m.vx * dt; m.y += m.vy * dt; m.a += m.va * dt; if (m.x < m.r || m.x > W - m.r) m.vx = m.x < m.r ? Math.abs(m.vx) : -Math.abs(m.vx);
        for (const s of tiros) if (!s.x0 && Math.hypot(s.x - m.x, s.y - m.y) < m.r + 3) {
          s.x0 = 1; m.v--; boom(s.x, s.y, "#fbbf24", 2);
          if (m.v <= 0) { met.splice(met.indexOf(m), 1); pontos += Math.round(40 - m.r / 1.4); j.som("ponto"); hud(); boom(m.x, m.y, `hsl(${m.c} 60% 65%)`, 12); if (m.r > 25) for (const d of [-1, 1]) novo(m.x + d * 8, m.y, m.r * .55, d * 70, m.vy); if (Math.random() < .07) itens.push({ x: m.x, y: m.y, k: Math.random() < .3 ? "vida" : "arma" }); break; }
        }
        if (invul <= 0 && Math.hypot(nx - m.x, ny - m.y) < m.r + 11 && met.includes(m)) { met.splice(met.indexOf(m), 1); vidas--; invul = 1.8; arma = Math.max(1, arma - 1); boom(nx, ny, "#f87171", 24); hud(); if (vidas <= 0) { j.fim({ titulo: "Nave destruída", pontos, texto: `Você resistiu por ${Jogo.tempo(T)}.`, espera: 900 }); break; } j.som("ruim"); }
      }
      met = met.filter(m => m.y < H + m.r);
      for (const i of itens) { i.y += 95 * dt; if (Math.hypot(i.x - nx, i.y - ny) < 26) { i.y = 999; j.som("bom"); if (i.k === "vida") vidas = Math.min(5, vidas + 1); else arma = Math.min(5, arma + 1); hud(); } } itens = itens.filter(i => i.y < H);
      g.fillStyle = "#0b0d1a"; g.fillRect(0, 0, W, H); g.fillStyle = "#8b93c4"; for (const s of est) { s.y += s.v * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } g.globalAlpha = s.v / 130; g.fillRect(s.x, s.y, 2, 2); } g.globalAlpha = 1;
      g.fillStyle = "#67e8f9"; for (const s of tiros) g.fillRect(s.x - 1.5, s.y - 8, 3, 12);
      for (const m of met) { g.save(); g.translate(m.x, m.y); g.rotate(m.a); g.fillStyle = `hsl(${m.c} 28% 38%)`; g.strokeStyle = `hsl(${m.c} 45% 62%)`; g.lineWidth = 2; g.beginPath(); m.f.forEach((f, i) => { const a = i / 9 * Math.PI * 2; g.lineTo(Math.cos(a) * m.r * f, Math.sin(a) * m.r * f); }); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      g.font = "800 12px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; for (const i of itens) { g.fillStyle = i.k === "vida" ? "#34d399" : "#fbbf24"; g.beginPath(); g.arc(i.x, i.y, 12, 0, 7); g.fill(); g.fillStyle = "#111"; g.fillText(i.k === "vida" ? "+1" : "▲", i.x, i.y + 1); }
      for (const p of pf) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = Math.max(0, p.t * 1.6); g.fillStyle = p.c; g.fillRect(p.x, p.y, 3, 3); } g.globalAlpha = 1; pf = pf.filter(p => p.t > 0);
      if (vidas > 0 && (invul <= 0 || Math.floor(T * 12) % 2)) { g.fillStyle = "#f59e0b"; g.beginPath(); g.moveTo(nx - 5, ny + 11); g.lineTo(nx, ny + 19 + Math.random() * 8); g.lineTo(nx + 5, ny + 11); g.fill(); g.fillStyle = "#a78bfa"; g.beginPath(); g.moveTo(nx, ny - 18); g.lineTo(nx + 14, ny + 13); g.lineTo(nx, ny + 7); g.lineTo(nx - 14, ny + 13); g.closePath(); g.fill(); g.fillStyle = "#22d3ee"; g.beginPath(); g.arc(nx, ny - 2, 3.5, 0, 7); g.fill(); }
    });
    hud();
  }
});
