"use strict";
// Sobreposição de jogo: mostra quem está na call e acende quem está falando.
const root = document.getElementById("root");
const MAX = 10;
const svg = d => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:block">${d}</svg>`;
const MIC_OFF = svg('<path d="M2 2l20 20M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.7"/><path d="M17 16.9A7 7 0 0 1 5 12v-2m14 0v2c0 .8-.1 1.5-.4 2.2M12 19v3"/>');
const HEAD_OFF = svg('<path d="M2 2l20 20"/><path d="M3 18v-6a9 9 0 0 1 14.5-7.1M21 12v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>');

// Cada pessoa tem uma linha fixa: só muda o que mudou. O avatar (que pode ser um GIF) nunca é recriado nem movido
// quando alguém começa ou para de falar — quem fala sobe na lista pela propriedade "order" do CSS.
const rows = new Map();                      // id -> { el, av, name, live, icon, avKey }
const mk = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
const head = mk("div", "head"), title = mk("span"), more = mk("div", "more");
head.append(mk("i"), title);

function newRow() {
  const r = { el: mk("div", "p"), av: mk("span", "av"), name: mk("span", "nm"), live: mk("span", "live"), icon: mk("span", "ic"), avKey: null, icKey: "" };
  r.live.textContent = "AO VIVO";
  r.el.append(r.av, r.name, r.live, r.icon);
  return r;
}
function drawAvatar(r, p) {
  const key = (p.av || "") + "|" + (p.name || "");
  if (r.avKey === key) return;
  r.avKey = key;
  const letter = ([...(p.name || "?")][0] || "?").toUpperCase();
  if (/^(https:|data:image\/)/.test(p.av || "")) {
    const img = mk("img");
    img.alt = "";
    img.onerror = () => { r.av.textContent = letter; };       // imagem apagada ou sem internet: mostra a inicial
    img.src = p.av;
    r.av.replaceChildren(img);
  } else r.av.textContent = p.av && !/^(https?:|data:|\/)/.test(p.av) ? p.av : letter;
}
function update(r, p, order, shown) {
  drawAvatar(r, p);
  r.av.style.setProperty("--c", /^#[0-9a-f]{3,8}$/i.test(p.color || "") ? p.color : "#555");
  r.el.classList.toggle("speaking", !!p.speaking);
  r.el.style.order = order;
  r.el.hidden = !shown;
  if (r.name.textContent !== p.name) r.name.textContent = p.name;
  r.live.hidden = !p.live;
  const icon = p.deaf ? HEAD_OFF : p.muted ? MIC_OFF : "";
  if (r.icKey !== icon) { r.icKey = icon; r.icon.innerHTML = icon; }
  r.icon.hidden = !icon;
}
window.auryxOverlay.onState(st => {
  if (!st || !st.on) { rows.clear(); root.replaceChildren(); return; }
  root.className = /r$/.test(st.pos || "") ? "right" : "";
  if (!head.isConnected) root.append(head, more);
  title.textContent = st.title || "Call";
  const people = (st.people || []).slice().sort((a, b) => !!b.speaking - !!a.speaking);
  people.forEach((p, i) => {
    let r = rows.get(p.id);
    if (!r) { r = newRow(); rows.set(p.id, r); root.append(r.el); }
    update(r, p, i + 1, i < MAX);
  });
  const now = new Set(people.map(p => p.id));
  for (const [id, r] of rows) if (!now.has(id)) { r.el.remove(); rows.delete(id); }
  more.hidden = people.length <= MAX;
  more.textContent = `+${people.length - MAX} na call`;
  window.auryxOverlay.size(Math.ceil(root.getBoundingClientRect().height) + 4);
});
