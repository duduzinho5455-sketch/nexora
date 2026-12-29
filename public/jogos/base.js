/* Jogos da Auryx Nexos — base comum (placar, recorde, som, toque, tela de início e de fim).
   Cada jogo é um arquivo em /jogos/<id>.js que chama Jogo.registrar({ nome, ajuda, modos, iniciar(j) }).
   A partida recebe "j": tudo o que ela liga (teclas, toques, timers, animação) é desligado sozinho quando acaba. */
"use strict";
const Jogo = (() => {
  const $ = id => document.getElementById(id);
  const id = (new URLSearchParams(location.search).get("j") || "").replace(/[^a-z0-9-]/g, "");
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const SOM_ON = svg('<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'), SOM_OFF = svg('<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>');
  let def = null, atual = null, recorde = null, modo = null, mudo = false, audio = null;

  /* Guarda o recorde. Dentro da Auryx o jogo roda isolado (sem acesso à conta nem ao armazenamento do app),
     então quem guarda é o app; em aba própria, guarda aqui mesmo. */
  const dentro = window.parent !== window;
  const guardar = {
    ler() { if (dentro) parent.postMessage({ ax: "jogo", op: "ler" }, "*"); else try { recorde = JSON.parse(localStorage.getItem("jogo:" + id)); } catch {} },
    gravar(v) { recorde = v; if (dentro) parent.postMessage({ ax: "jogo", op: "gravar", v }, "*"); else try { localStorage.setItem("jogo:" + id, JSON.stringify(v)); } catch {} }
  };
  addEventListener("message", e => {
    if (e.source !== parent || !e.data || e.data.ax !== "jogo") return;
    if (Number.isFinite(e.data.recorde)) { recorde = e.data.recorde; desenharPlacar(); }
  });

  const NOTAS = { toque: [[520, .05]], ponto: [[660, .06], [880, .08]], bom: [[523, .08], [659, .08], [784, .14]], ruim: [[220, .12], [160, .2]], vitoria: [[523, .1], [659, .1], [784, .1], [1047, .25]] };
  function som(nome) {
    if (mudo || !NOTAS[nome]) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      let t = audio.currentTime;
      for (const [f, d] of NOTAS[nome]) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d); t += d * .8;
      }
    } catch {}
  }

  const placar = new Map();
  function desenharPlacar() {
    const itens = [...placar];
    if (def && def.recorde && recorde != null) itens.push([def.recorde.nome || "Recorde", (def.recorde.mostrar || String)(recorde)]);
    $("placar").replaceChildren(...itens.map(([k, v]) => { const s = document.createElement("span"), b = document.createElement("b"); s.textContent = k; b.textContent = v; s.append(b); return s; }));
  }
  function cartao(partes, botoes) {
    const c = $("cartao");
    c.replaceChildren(...partes.filter(Boolean).map(([tag, cls, txt]) => { const n = document.createElement(tag); if (cls) n.className = cls; n.textContent = txt; return n; }));
    const m = document.createElement("div");
    m.className = "modos";
    botoes.forEach(([txt, fn], i) => { const b = document.createElement("button"); b.type = "button"; b.className = "bt" + (i ? "" : " forte"); b.textContent = txt; b.onclick = fn; m.append(b); });
    c.append(m);
    $("cortina").hidden = false;
    m.firstChild.focus({ preventScroll: true });
  }
  function telaInicio() {
    parar();
    placar.clear(); desenharPlacar();
    $("tela").replaceChildren();
    const modos = def.modos || [{ nome: "Jogar" }];
    cartao([["h2", "", def.nome], ["p", "", def.ajuda]], modos.map(m => [m.nome, () => comecar(m)]));
  }
  function parar() { if (atual) { atual.fimDeVez(); atual = null; } }
  function comecar(m) {
    parar();
    modo = m || modo;
    placar.clear();
    $("cortina").hidden = true;
    $("tela").replaceChildren();
    document.activeElement && document.activeElement.blur();
    atual = criarPartida();
    def.iniciar(atual, modo && modo.id);
    desenharPlacar();
  }

  function criarPartida() {
    const ac = new AbortController(), timers = new Set();
    let vivo = true, raf = 0, acabou = false;
    const opt = { signal: ac.signal };
    const j = {
      tela: $("tela"), som,
      get vivo() { return vivo && !acabou; },
      info(nome, valor) { placar.set(nome, valor); desenharPlacar(); },
      ouvir(alvo, ev, fn, o) { alvo.addEventListener(ev, fn, { ...o, ...opt }); },
      depois(fn, ms) { const t = setTimeout(() => { timers.delete(t); if (vivo) fn(); }, ms); timers.add(t); return t; },
      cadaQuadro(fn) {
        let ant = performance.now();
        const passo = agora => { if (!vivo) return; const dt = Math.min(.05, (agora - ant) / 1000); ant = agora; if (!acabou && !document.hidden) fn(dt); raf = requestAnimationFrame(passo); };
        raf = requestAnimationFrame(passo);
      },
      teclas(fn) { j.ouvir(window, "keydown", e => { if (!acabou && !e.ctrlKey && !e.altKey && !e.metaKey && fn(e.key, e) !== false) e.preventDefault(); }); },
      /* setas, WASD ou deslizar o dedo */
      direcao(fn) {
        const D = { ArrowUp: "cima", ArrowDown: "baixo", ArrowLeft: "esq", ArrowRight: "dir", w: "cima", s: "baixo", a: "esq", d: "dir" };
        j.teclas(k => { const d = D[k] || D[k.toLowerCase()]; if (!d) return false; fn(d); });
        let x = 0, y = 0, on = false;
        j.ouvir(j.tela, "pointerdown", e => { on = true; x = e.clientX; y = e.clientY; });
        j.ouvir(window, "pointermove", e => {
          if (!on || acabou) return;
          const dx = e.clientX - x, dy = e.clientY - y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          on = false;
          fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "dir" : "esq") : dy > 0 ? "baixo" : "cima");
        });
        j.ouvir(window, "pointerup", () => { on = false; });
      },
      /* canvas com medida lógica fixa que se ajusta à tela, nítido em telas de alta densidade */
      canvas(w, h) {
        const c = document.createElement("canvas"), g = c.getContext("2d");
        const medir = () => {
          const r = j.tela, k = Math.max(.1, Math.min((r.clientWidth - 20) / w, (r.clientHeight - 20) / h)), d = Math.min(3, devicePixelRatio || 1);
          c.style.width = w * k + "px"; c.style.height = h * k + "px";
          c.width = Math.round(w * k * d); c.height = Math.round(h * k * d);
          g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
        };
        j.tela.append(c); medir();
        const ro = new ResizeObserver(medir); ro.observe(j.tela);
        ac.signal.addEventListener("abort", () => ro.disconnect());
        return { c, g, w, h, ponto: e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * w, y: (e.clientY - r.top) / r.height * h }; } };
      },
      /* tabuleiro quadrado em HTML: devolve o lado em px e avisa quando a tela muda */
      lado(el, { extra = 0, max = 560, razao = 1 } = {}) {
        const medir = () => { const w = Math.min(max, j.tela.clientWidth - 24, (j.tela.clientHeight - 28 - extra) * razao); el.style.width = Math.max(180, w) + "px"; el.style.height = Math.max(180, w) / razao + "px"; el.style.setProperty("--l", Math.max(180, w) + "px"); };
        medir();
        const ro = new ResizeObserver(medir); ro.observe(j.tela);
        ac.signal.addEventListener("abort", () => ro.disconnect());
      },
      /* fim da partida: { titulo, texto, vitoria, pontos, espera } — "pontos" entra na disputa do recorde */
      fim({ titulo, texto, vitoria, pontos, espera = 500 }) {
        if (acabou) return;
        acabou = true;
        som(vitoria ? "vitoria" : "ruim");
        let novo = false;
        if (def.recorde && Number.isFinite(pontos)) {
          novo = recorde == null || (def.recorde.menor ? pontos < recorde : pontos > recorde);
          if (novo) guardar.gravar(pontos);
        }
        desenharPlacar();
        const t = setTimeout(() => {
          if (!vivo) return;
          const f = (def.recorde && def.recorde.mostrar) || String;
          cartao([["h2", "", titulo], Number.isFinite(pontos) && ["div", "pts", f(pontos)], novo && ["p", "rec", "Novo recorde!"], texto && ["p", "", texto]],
            [["Jogar de novo", () => comecar()], ...(def.modos && def.modos.length > 1 ? [["Trocar o modo", telaInicio]] : []), ...(dentro ? [] : [["Jogar com amigos na Auryx", () => { location.href = "/"; }]])]);
        }, espera);
        timers.add(t);
      },
      fimDeVez() { vivo = false; cancelAnimationFrame(raf); for (const t of timers) clearTimeout(t); timers.clear(); ac.abort(); }
    };
    return j;
  }

  $("btSom").innerHTML = SOM_ON;
  $("btSom").onclick = () => { mudo = !mudo; $("btSom").innerHTML = mudo ? SOM_OFF : SOM_ON; $("btSom").setAttribute("aria-label", mudo ? "Ligar o som" : "Desligar o som"); $("btSom").blur(); };
  $("btNovo").innerHTML = svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>');
  $("btNovo").onclick = () => { if (def) (modo && $("cortina").hidden ? comecar() : telaInicio()); };

  $("entrar").hidden = dentro;
  document.body.classList.toggle("dentro", dentro);          // o app já mostra o nome do jogo na barra dele
  if (id) {
    const s = document.createElement("script");
    s.src = "/jogos/" + id + ".js";
    s.onerror = () => cartao([["h2", "", "Jogo não encontrado"], ["p", "", "Esse jogo não existe ou saiu do ar."]], [["Tentar de novo", () => location.reload()]]);
    addEventListener("DOMContentLoaded", () => document.body.append(s));
  }
  return {
    registrar(d) { def = d; $("nome").textContent = d.nome; document.title = d.nome + " · Auryx Nexos"; guardar.ler(); telaInicio(); },
    sortear: n => Math.floor(Math.random() * n),
    embaralhar(a) { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; },
    no(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; },
    css(t) { const s = document.createElement("style"); s.textContent = t; document.head.append(s); },
    tempo: s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")
  };
})();
