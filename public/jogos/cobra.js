"use strict";
// Cobra Neon: coma, cresça e não bata. As paredes atravessam no modo Livre.
Jogo.registrar({
  nome: "Cobra Neon", ajuda: "Use as setas, WASD ou deslize o dedo. Coma as luzes para crescer e não encoste em você mesmo.",
  modos: [{ id: "livre", nome: "Livre (atravessa as paredes)" }, { id: "parede", nome: "Clássico (parede mata)" }],
  recorde: {},
  iniciar(j, modo) {
    const N = 20, L = 20, { g } = j.canvas(N * L, N * L), DIR = { cima: [0, -1], baixo: [0, 1], esq: [-1, 0], dir: [1, 0] };
    let corpo = [[8, 10], [7, 10], [6, 10]], dir = "dir", fila = [], comida, especial = null, pontos = 0, acc = 0, t = 0;
    const livre = () => { for (;;) { const p = [Jogo.sortear(N), Jogo.sortear(N)]; if (!corpo.some(c => c[0] === p[0] && c[1] === p[1])) return p; } };
    comida = livre();
    j.info("Pontos", 0);
    const oposto = { cima: "baixo", baixo: "cima", esq: "dir", dir: "esq" };
    j.direcao(d => { const u = fila.at(-1) || dir; if (d !== u && d !== oposto[u] && fila.length < 3) fila.push(d); });
    function passo() {
      if (fila.length) dir = fila.shift();
      let [x, y] = corpo[0]; x += DIR[dir][0]; y += DIR[dir][1];
      if (modo === "parede" && (x < 0 || y < 0 || x >= N || y >= N)) return morreu();
      x = (x + N) % N; y = (y + N) % N;
      const come = x === comida[0] && y === comida[1], bonus = especial && x === especial.p[0] && y === especial.p[1];
      if (!come && !bonus) corpo.pop();
      if (corpo.some(c => c[0] === x && c[1] === y)) return morreu();
      corpo.unshift([x, y]);
      if (come) { pontos++; comida = livre(); j.som("ponto"); if (pontos % 6 === 0) especial = { p: livre(), ate: t + 6 }; }
      if (bonus) { pontos += 3; especial = null; j.som("bom"); }
      if (especial && t > especial.ate) especial = null;
      j.info("Pontos", pontos);
    }
    const morreu = () => j.fim({ titulo: "Bateu!", pontos, texto: `Sua cobra chegou a ${corpo.length} de tamanho.` });
    const luz = ([x, y], cor, r) => { g.shadowColor = cor; g.shadowBlur = 14; g.fillStyle = cor; g.beginPath(); g.arc(x * L + L / 2, y * L + L / 2, r, 0, 7); g.fill(); g.shadowBlur = 0; };
    j.cadaQuadro(dt => {
      t += dt; acc += dt;
      const vel = Math.max(.065, .14 - pontos * .0022);
      while (acc > vel && j.vivo) { acc -= vel; passo(); }
      g.fillStyle = "#0f1120"; g.fillRect(0, 0, N * L, N * L);
      g.fillStyle = "#171a2c"; for (let y = 0; y < N; y++) for (let x = y % 2; x < N; x += 2) g.fillRect(x * L, y * L, L, L);
      luz(comida, "#f472b6", 6 + Math.sin(t * 6));
      if (especial) luz(especial.p, "#fbbf24", 8 + Math.sin(t * 12) * 1.5);
      corpo.forEach(([x, y], i) => { const k = i / corpo.length; g.fillStyle = `hsl(${262 - k * 75} 85% ${68 - k * 14}%)`; g.beginPath(); g.roundRect(x * L + 1, y * L + 1, L - 2, L - 2, 6); g.fill(); });
      const [hx, hy] = corpo[0], [dx, dy] = DIR[dir];
      g.fillStyle = "#0b0c14"; for (const s of [-1, 1]) { g.beginPath(); g.arc(hx * L + 10 + dx * 4 + dy * 4 * s, hy * L + 10 + dy * 4 + dx * 4 * s, 2.2, 0, 7); g.fill(); }
    });
  }
});
