/* =====================================================================
   Auryx Nexos — cliente
   Sem frameworks: renderização com delegação de eventos e agendamento
   por requestAnimationFrame. Voz/vídeo/tela via WebRTC em malha P2P.
   ===================================================================== */
"use strict";
(() => {

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */
const MD = window.AuryxMidia;                       // regras de mídia (midia.js): codecs, buffer, quadros por segundo
if (!MD) {
  // a cópia guardada misturou o app novo com a página antiga: limpa e recarrega (uma vez)
  const again = () => location.reload();
  try { if (sessionStorage.getItem("nx:semMidia")) return; sessionStorage.setItem("nx:semMidia", "1"); } catch { return; }
  if (window.caches) caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).then(again, again); else again();
  return;
}
try { sessionStorage.removeItem("nx:semMidia"); } catch {}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC[c]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const IS_IMG = s => typeof s === "string" && (s.startsWith("data:image/") || s.startsWith("/f/"));
const store = {
  get(k, d) { try { const v = localStorage.getItem("nx:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("nx:" + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem("nx:" + k); } catch {} }
};
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const P = {
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/>',
  micOff: '<path d="M2 2l20 20M9 9v1a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.8M19 10a7 7 0 0 1-1.2 3.9M5 10a7 7 0 0 0 11.3 5.5M12 17v4M8 21h8"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3z"/>',
  headOff: '<path d="M3 18v-6a9 9 0 0 1 15-6.7M21 12v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3zM2 2l20 20"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  monitorUp: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M9 10l3-3 3 3M12 7v6"/>',
  camera: '<path d="m23 7-7 5 7 5z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
  cameraOff: '<path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.7 0H14a2 2 0 0 1 2 2v3.3l1 1L23 7v10M1 1l22 22"/>',
  phoneOff: '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-3.6-2.9M5.2 13.4A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.4 2.1L8 9.7M22 2 2 22"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  reply: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  focus: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 15h18"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  fileSearch: '<path d="M21 6H3M10 12H3M10 18H3"/><circle cx="17" cy="15" r="3"/><path d="m21 19-1.9-1.9"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.8a1 1 0 0 1 1 .8v11a1 1 0 0 1-.4.8 6 6 0 0 1-3.6 1.2c-3 0-5-2-7.33-2q-2 0-3.67.8"/>',
  crown: '<path d="m2 7 5 5 5-8 5 8 5-5-2 12H4z"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.9 17.9A10.5 10.5 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2M1 1l22 22"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  arrowRight: '<path d="M5 12h14M13 5l7 7-7 7"/>',
  arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  arrowDown: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  play: '<path d="m6 3 14 9-14 9z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  gamepad: '<path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/><rect x="2" y="6" width="20" height="12" rx="6"/>',
  pointer: '<path d="m4 4 7 17 2.5-7.5L21 11z"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="m17 11 2 2 4-4"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  steam: '<circle cx="12" cy="12" r="10"/><circle cx="15.5" cy="9.5" r="2.5"/><path d="m2.5 14 5 2a3 3 0 1 0 1.6-3.9l3.7-2.6"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M11 3 8 9l4 12 4-12-3-6M2 9h20"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  receipt: '<path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  clip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  brush: '<path d="m9.1 11.3 9.4-9.4a2.1 2.1 0 0 1 3 3l-9.4 9.4M7 14a3 3 0 0 0-3 3c0 1.3-1 2-2 2 1 1.5 3 2.5 5 2.5a4.5 4.5 0 0 0 4.5-4.5 3 3 0 0 0-3-3"/>',
  grid3: '<path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  speaker: '<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><path d="M12 6h.01"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>',
  skip: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
  pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  minimize: '<path d="M5 12h14"/>',
  volumeX: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>'
};
const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;
// cada logo ganha um id de degradê próprio (um logo escondido não "apaga" os outros)
let logoN = 0;
const LOGO = () => { const id = "axg" + (++logoN); return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a63ff"/><stop offset="1" stop-color="#22c7f0"/></linearGradient></defs><path d="M12.5 37.5 24 10.5l11.5 27" fill="none" stroke="url(#${id})" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 23v10M20.6 26v4.2M27.4 26v4.2" fill="none" stroke="url(#${id})" stroke-width="2.4" stroke-linecap="round"/></svg>`; };

const DESKTOP = window.nexoraDesktop || null;
const ANDROID = window.AuryxAndroid || null;   // ponte do app Android (tela nativa, chamada em segundo plano, avisos)
const PLAN_FOREVER = Date.UTC(2090, 0, 1);   // vencimento depois disso = plano permanente
const ANDROID_URL = "https://github.com/duduzinho5455-sketch/nexora/releases/download/android/Auryx-Nexos.apk";
const DESKTOP_URL = "https://github.com/duduzinho5455-sketch/nexora/releases/latest/download/Auryx-Nexos-Setup.exe";
let installPrompt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; });
window.addEventListener("appinstalled", () => { installPrompt = null; });
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const COLORS = ["#7c5cff", "#22d3ee", "#f472b6", "#34d399", "#fbbf24", "#f87171", "#60a5fa", "#a78bfa", "#fb923c", "#2dd4bf"];
const STATUS = { online: "Disponível", idle: "Ausente", dnd: "Não perturbe", invisible: "Invisível", offline: "Offline" };
const EMOJIS = "😀 😂 🤣 😊 😍 🥰 😎 🤩 🥳 😅 😭 😤 😡 🤯 😱 🤔 🫡 😴 🙄 😏 🤡 💀 👻 👽 🤖 💩 👍 👎 👏 🙌 🙏 🤝 💪 👀 🫶 ❤️ 🧡 💛 💚 💙 💜 🖤 💯 🔥 ✨ ⚡ 🎉 🎮 🏆 🎧 🍕 🍔 ☕ 🍺 🚀 ✅ ❌ ⭐ 🌙".split(" ");
const QUICK = ["👍", "😂", "❤️"];
const SYS = { ocreate: "abriu este pedido. A equipe vai conferir se o Pix caiu na conta.", oreview: "colocou o pedido em análise. 🔎", oapprove: "aprovou o pagamento e liberou o plano! 🎉", oreject: "recusou o pedido.", oexpire: "— o pedido expirou depois de 7 dias sem resposta. Se você pagou, avise aqui que a equipe confere.", join: "entrou no servidor. Deem as boas-vindas! 🎉", gcreate: "criou o grupo. 🎉", gjoin: "entrou no grupo. 👋", gleave: "saiu do grupo.", gname: "mudou o nome do grupo." };
const QUALITY = {
  "720": { label: "720p", sub: "30 FPS · leve", w: 1280, h: 720, fps: 30, br: 3500000 },
  "720-60": { label: "720p", sub: "60 FPS · jogo leve", w: 1280, h: 720, fps: 60, br: 6000000, tag: "COOP" },
  "1080": { label: "1080p", sub: "30 FPS · nítido", w: 1920, h: 1080, fps: 30, br: 6000000 },
  "1080-60": { label: "1080p", sub: "60 FPS · fluido", w: 1920, h: 1080, fps: 60, br: 10000000, tag: "GAMES" },
  "src": { label: "Fonte", sub: "até 1440p · 60 FPS", w: 2560, h: 1440, fps: 60, br: 16000000, tag: "MÁX" }
};
const TEMPLATES = {
  friends: { name: "Amigos", icon: "🎉", desc: "Bate-papo, memes e call" },
  gaming: { name: "Jogos", icon: "🎮", desc: "Squads, clipes e LFG" },
  study: { name: "Estudos", icon: "📚", desc: "Foco, dúvidas e materiais" },
  community: { name: "Comunidade", icon: "🌐", desc: "Avisos e conversa geral" }
};

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */
const DEFAULTS = {
  theme: "dark", accent: "#7c5cff", reduceMotion: false, sounds: true, notify: false,
  noise: true, nsMode: "ai", nsGate: true, echo: true, agc: true, inputId: "", outputId: "", sensitivity: 0.06,
  shareQuality: "1080", shareMode: "auto", shareV: 0, shareAudio: true, overlay: true, overlayPos: "tl"
};
const S = {
  token: store.get("token", null), socket: null, me: null, ice: [],
  users: new Map(), servers: new Map(), voice: new Map(),
  serverId: null, channelId: null, view: "home",
  msgs: new Map(), drafts: {}, typing: new Map(),
  lastRead: store.get("lastRead", {}), mentions: new Map(Object.entries(store.get("mentions", {}))),
  replyTo: null, editing: null, mention: null, newMarker: null, stick: true,
  showMembers: store.get("showMembers", true),
  settings: Object.assign({}, DEFAULTS, store.get("settings", {})),
  muted: store.get("muted", false), deaf: store.get("deaf", false),
  volumes: store.get("volumes", {}), localMute: {}, order: store.get("order", []),
  pendingInvite: null, voiceLimit: 12, ready: false,
  friends: new Map(), dms: new Map(), friendsTab: "online", steamAuto: false,
  orders: new Map(), tickets: new Map(), plans: [], adminTab: "dash", adminFilter: "open",
  acts: new Map(), clockOff: 0
};
if (!S.settings.shareV) { S.settings.shareMode = "auto"; S.settings.shareV = 1; }   // o modo automático passa a ser o padrão de todos
const V = {
  channelId: null, serverId: null, joining: false, early: [],
  mic: null, screen: null, screenCfg: null, cam: null,
  peers: new Map(), ctx: null, sink: null, meters: new Map(), speaking: new Set(),
  loop: null, statsTimer: null, ping: null, watching: new Set(), viewers: new Set(), focus: null,
  granted: new Map(),   // quem pode controlar meu PC: sock -> { uid, mode }
  padUsed: new Set(),   // vagas de controle virtual (0–3) ocupadas no meu PC
  padPlayer: new Map(), // vaga -> número do jogador no Windows (1–4) que o controle virtual pegou
  padBusy: null,        // vagas esperando resposta de "Aplicar ordem"
  padOrder: [],         // ordem escolhida na aba Controles: "uid|nº do controle"
  controlling: null     // PC que eu controlo: { uid, sock, mode, kb }
};

const srv = () => S.servers.get(S.serverId);
function chan(cid = S.channelId) {
  if (isTicket(cid)) {
    const o = S.orders.get(cid.slice(2));
    if (!o) return null;
    let t = S.tickets.get(cid);
    if (!t) S.tickets.set(cid, (t = { id: cid, type: "text", ticket: true, last: o.last || null }));
    t.order = o;
    t.name = `Pedido ${o.plan}`;
    t.topic = `${fmtMoney(o.amount)} · ${ORDER_STATUS[o.status][0]}`;
    return t;
  }
  const d = S.dms.get(cid);
  if (d) { d.type = "text"; d.dm = true; if (!d.group) d.name = user(d.userId).username; d.topic = ""; return d; }
  for (const s of S.servers.values()) { const c = s.channels.find(x => x.id === cid); if (c) return c; }
  return null;
}
const isDm = cid => typeof cid === "string" && (cid.startsWith("d.") || cid.startsWith("g."));
const isTicket = cid => typeof cid === "string" && cid.startsWith("t.");
const fmtMoney = c => "R$ " + (c / 100).toFixed(2).replace(".", ",");
const ORDER_STATUS = { pending: ["Pendente", "st-pend"], review: ["Em análise", "st-rev"], approved: ["Aprovado", "st-ok"], rejected: ["Recusado", "st-bad"], expired: ["Expirado", "st-bad"] };
const PLAN_RANK = { plus: 1, pro: 2, max: 3 };
const PLAN_NAME = { plus: "VIP", pro: "Pro", max: "Max" };
const myRank = () => (S.me && PLAN_RANK[S.me.plan]) || 0;
const groupTitle = d => d.name || d.members.filter(id => !S.me || id !== S.me.id).map(id => user(id).username).slice(0, 4).join(", ") || "Grupo";
const dmTitle = d => (d.group ? groupTitle(d) : user(d.userId).username);
function groupAvatar(d, size = 32) {
  if (d.icon && IS_IMG(d.icon)) return `<span class="av" style="--c:#5865f2;--s:${size}px"><img src="${esc(d.icon)}" alt=""></span>`;
  const others = d.members.filter(id => !S.me || id !== S.me.id).slice(0, 2).map(user);
  return `<span class="av-stack" style="--s:${size}px">${others.map(u => avatar(u, Math.round(size * 0.68))).join("")}</span>`;
}
function serverOf(cid) { for (const s of S.servers.values()) if (s.channels.some(c => c.id === cid)) return s; return null; }
const user = id => S.users.get(id) || (id === "aury" ? AURY : null) || { id, username: "Usuário removido", color: "#4b5068", avatar: "", status: "offline", about: "", created: 0 };
function userByName(n) { n = n.toLowerCase(); for (const u of S.users.values()) if (u.username.toLowerCase() === n) return u; return null; }
const isOwner = s => !!(s && S.me && s.ownerId === S.me.id);
const peerByUser = uid => { for (const p of V.peers.values()) if (p.userId === uid) return p; return null; };
const isUnread = c => !!(c && c.type === "text" && c.last && S.me && c.last.a !== S.me.id && c.last.ts > (S.lastRead[c.id] || 0));
const initials = n => (n || "?").split(/\s+/).filter(Boolean).slice(0, 3).map(w => [...w][0]).join("").toUpperCase() || "?";

/* ------------------------------------------------------------------ */
/* Formatação                                                          */
/* ------------------------------------------------------------------ */
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const fmtTime = ts => new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const fmtFull = ts => new Date(ts).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" });
function fmtDay(ts) {
  const now = new Date(), y = new Date(); y.setDate(now.getDate() - 1);
  if (sameDay(ts, now)) return "Hoje";
  if (sameDay(ts, y)) return "Ontem";
  return new Date(ts).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}
function fmtStamp(ts) {
  const d = fmtDay(ts);
  return (d === "Hoje" || d === "Ontem" ? d + " às " : new Date(ts).toLocaleDateString("pt-BR") + " ") + fmtTime(ts);
}

function avatar(u, size = 40, status = false, attrs = "") {
  const name = u.username || "?";
  const inner = IS_IMG(u.avatar) ? `<span class="av-im"><img src="${esc(u.avatar)}" alt="" decoding="async"${u.ap ? ` style="${bpImgStyle({ x: 50, y: 50, z: 100, ...u.ap })}"` : ""}></span>`
    : u.avatar ? `<span class="av-emoji">${esc(u.avatar)}</span>` : esc(([...name][0] || "?").toUpperCase());
  // moldura animada (Pro/Max): só em avatares de tamanho médio para cima, para não pesar em listas grandes
  const ring = u.ring && size >= 30 ? ` frame fr-${esc(u.ring)}` : "";
  const t = u.theme || [u.color || "#7c5cff", "#22d3ee"];
  return `<span class="av${ring}" style="--c:${esc(u.color || "#555")};--s:${size}px${ring ? `;--n1:${esc(t[0])};--n2:${esc(t[1])}` : ""}" ${attrs}>${inner}${status ? `<i class="st st-${esc(u.status || "offline")}"></i>` : ""}</span>`;
}
/* Redesenha um pedaço da tela reaproveitando as imagens que já estavam nele: criar outra <img> com o mesmo
   endereço faz o GIF do avatar voltar ao começo. A cada redesenho, a imagem antiga ocupa o lugar da nova. */
const LIVE_IMG = ".av-im > img, .tile-bn > img";
function keepImages(root, draw) {
  const old = new Map();
  for (const n of root.querySelectorAll(LIVE_IMG)) { const k = n.getAttribute("src"); old.has(k) ? old.get(k).push(n) : old.set(k, [n]); }
  draw();
  if (!old.size) return;
  for (const n of root.querySelectorAll(LIVE_IMG)) {
    const o = (old.get(n.getAttribute("src")) || []).shift();
    if (o && o !== n) { o.style.cssText = n.style.cssText; n.replaceWith(o); }
  }
}
/* Perfil Turbo: nome com efeito, status personalizado e insígnias */
function nameHTML(u) {
  const t = u.theme || [u.color || "#7c5cff", "#22d3ee"];
  // assinantes: nome na cor do perfil (sem efeito) para se destacar no chat e na lista
  return `<span class="nm${u.fx ? " fx-" + esc(u.fx) : ""}${u.plan && !u.fx ? " nm-vip" : ""}" style="--n1:${esc(t[0])};--n2:${esc(t[1])}">${esc(u.username)}</span>`;
}
const staffTag = u => (u.staff === "owner" ? `<span class="staff-tag supreme" data-tip="Fundador e ADM Supremo da Auryx Nexos">ADM</span>` : u.staff === "adm" ? `<span class="staff-tag" data-tip="Equipe da Auryx Nexos">ADM</span>` : u.staff === "mod" ? `<span class="staff-tag mod" data-tip="Equipe Auryx Nexos — edição de vídeos, bugs, divulgação e backups">MOD</span>` : "");
const csText = u => (u.cs ? `${u.cs.e ? esc(u.cs.e) + " " : ""}${esc(u.cs.t || "")}` : "");
function badges(u) {
  const b = [];
  if (u.plan) b.push([{ plus: "💠", pro: "💎", max: "👑" }[u.plan] || "💠", `Assinante ${PLAN_NAME[u.plan] || ""}`]);
  if (u.created && u.created < Date.UTC(2027, 0, 1)) b.push(["⭐", "Fundador — chegou no começo da Auryx Nexos"]);
  if ([...S.servers.values()].some(s => s.ownerId === u.id)) b.push(["🏰", "Dono de servidor"]);
  if (u.steam) b.push(["🎮", "Steam conectada"]);
  return b.length ? `<div class="badges">${b.map(([e, t]) => `<span data-tip="${esc(t)}">${e}</span>`).join("")}</div>` : "";
}
function bannerStyle(u) {
  // banner em GIF: com "reduzir animações" mostra o 1º quadro (e ele também fica por baixo, enquanto o GIF carrega)
  if (u.banner && u.banner.startsWith("/f/")) {
    const still = u.bannerStill && u.bannerStill.startsWith("/f/") ? u.bannerStill : "";
    const img = still && S.settings.reduceMotion ? `url('${esc(still)}')` : still ? `url('${esc(u.banner)}'), url('${esc(still)}')` : `url('${esc(u.banner)}')`;
    return `background-image:${img};background-size:cover;background-position:center`;
  }
  const t = u.theme || [u.banner && u.banner.startsWith("#") ? u.banner : u.color || "#7c5cff", null];
  return `background:linear-gradient(135deg, ${esc(t[0])}, ${esc(t[1] || `color-mix(in srgb, ${t[0]} 30%, #000)`)})`;
}
/* Banner do perfil (imagem ou GIF) como <img>: a pessoa escolhe a altura, o zoom e o ponto que fica no centro.
   Antes era um fundo com "cover" numa faixa de 300×64 — um GIF 4:3 mostrava só ~1/4 da altura.
   O 1º quadro (still) fica por baixo só até o GIF carregar (classe "ld"), para não aparecer atrás de GIFs transparentes. */
const BANNER_H = { s: 64, m: 100, l: 140 };
const bpOf = u => ({ x: 50, y: 50, z: 100, h: "m", ...(u.bp || {}) });
const bpImgStyle = bp => `object-position:${bp.x}% ${bp.y}%;transform-origin:${bp.x}% ${bp.y}%;transform:scale(${bp.z / 100})`;
// banner (VIP) no fundo do quadro da call, atrás do avatar — GIF animado continua animado
function tileBanner(u) {
  const bp = bpOf(u), still = u.bannerStill && u.bannerStill.startsWith("/f/") ? u.bannerStill : "";
  const src = still && S.settings.reduceMotion ? still : u.banner;
  return `<div class="tile-bn"><img src="${esc(src)}" alt="" decoding="async" draggable="false" style="${bpImgStyle(bp)}"></div>`;
}
function bannerHTML(u) {
  if (!(u.banner && u.banner.startsWith("/f/"))) return `<div class="pb" style="${bannerStyle(u)}"></div>`;
  const bp = bpOf(u), still = u.bannerStill && u.bannerStill.startsWith("/f/") ? u.bannerStill : "";
  const src = still && S.settings.reduceMotion ? still : u.banner;
  return `<div class="pb pb-img" style="--bh:${BANNER_H[bp.h] || BANNER_H.m}px${still ? `;background-image:url('${esc(still)}')` : ""}"><img src="${esc(src)}" alt="" decoding="async" draggable="false" style="${bpImgStyle(bp)}"></div>`;
}
document.addEventListener("load", e => { const t = e.target; if (t.tagName === "IMG" && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains("pb-img")) t.parentNode.classList.add("ld"); }, true);
document.addEventListener("error", e => { const t = e.target; if (t.tagName === "IMG" && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains("pb-img")) t.style.display = "none"; }, true);
function uploadBlob(file, kind) {
  return new Promise((resolve, reject) => {
    if (LOCAL) return reject(new Error("Disponível na versão online da Auryx Nexos."));
    if (file.size > [8, 15, 25, 50][kind === "receipt" ? 0 : myRank()] * 1024 * 1024) return reject(new Error("Arquivo muito grande para o seu plano."));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.setRequestHeader("authorization", "Bearer " + S.token);
    if (kind === "receipt") xhr.setRequestHeader("x-private", "receipt");
    xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name || "imagem"));
    xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
    xhr.onload = () => { let j = {}; try { j = JSON.parse(xhr.responseText); } catch {} if (xhr.status === 200 && j.url) resolve(j); else reject(new Error(j.error || "Falha no envio.")); };
    xhr.onerror = () => reject(new Error("Falha na conexão."));
    xhr.send(file);
  });
}
function serverIcon(s, cls = "") {
  const v = s.icon || "";
  if (IS_IMG(v)) return `<div class="srv-icon ${cls}" style="--c:${esc(s.color)}"><img src="${esc(v)}" alt=""></div>`;
  if (v) return `<div class="srv-icon ${/\p{Extended_Pictographic}/u.test(v) ? "emoji" : ""} ${cls}" style="--c:${esc(s.color)}">${esc(v)}</div>`;
  return `<div class="srv-icon ${cls}" style="--c:${esc(s.color)}">${esc(initials(s.name))}</div>`;
}

const URL_RE = /\bhttps?:\/\/[^\s<>"]+[^\s<>".,:;'")\]!?*_~|]/g;
const IMG_EXT = /\.(png|jpe?g|gif|webp|avif)(\?[^\s]*)?$/i;
const JUMBO = /^(?:\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*|[\u{1F1E6}-\u{1F1FF}]{2}|\s)+$/u;

function inlineFormat(raw, images) {
  const keep = [];
  const hold = html => `\u0001${keep.push(html) - 1}\u0001`;
  let s = raw.replace(URL_RE, url => {
    if (IMG_EXT.test(url) && images.length < 3) images.push(url);
    return hold(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(url)}</a>`);
  });
  s = s.replace(/(^|[^\p{L}\p{N}_.-])@([\p{L}\p{N}_.-]{2,24})/gu, (all, pre, name) => {
    const trimmed = name.replace(/[._-]+$/, "");
    const u = userByName(name) || userByName(trimmed);
    if (u) return pre + hold(`<span class="mention" data-act="profile" data-uid="${esc(u.id)}">@${esc(u.username)}</span>`) + name.slice(u.username.length);
    if (/^(everyone|todos|here)$/i.test(trimmed)) return pre + hold(`<span class="mention">@${esc(trimmed)}</span>`) + name.slice(trimmed.length);
    return all;
  });
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/__(.+?)__/g, "<u>$1</u>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>")
    .replace(/\|\|(.+?)\|\|/g, '<span class="spoiler">$1</span>')
    .replace(/(^|[^*\p{L}\p{N}])\*(?=\S)(.+?)(?<=\S)\*(?![*\p{L}\p{N}])/gu, "$1<i>$2</i>")
    .replace(/(^|[^_\p{L}\p{N}])_(?=\S)(.+?)(?<=\S)_(?![_\p{L}\p{N}])/gu, "$1<i>$2</i>")
    .replace(/^&gt; (.*)$/gm, '<span class="quote">$1</span>');
  return s.replace(/\u0001(\d+)\u0001/g, (_, i) => keep[+i]);
}
function renderText(raw) {
  const images = [];
  const jumbo = raw.length <= 40 && JUMBO.test(raw);
  const parts = raw.split(/```(?:[\w+-]*\n)?([\s\S]*?)```/);
  let html = "";
  parts.forEach((p, i) => {
    if (i % 2) { html += `<pre><code>${esc(p.replace(/\n$/, ""))}</code></pre>`; return; }
    html += p.split(/(`[^`\n]+`)/).map((seg, j) => (j % 2 ? `<code>${esc(seg.slice(1, -1))}</code>` : inlineFormat(seg, images))).join("");
  });
  return { html, images, jumbo };
}
function mentionsMe(m) {
  if (!S.me || m.sys || m.a === S.me.id) return false;
  if (m.re && m.re.a === S.me.id) return true;
  if (m.dm) return true;
  const t = m.t.toLowerCase(), n = "@" + S.me.username.toLowerCase();
  if (/(^|\s)@(everyone|todos|here)\b/.test(t)) return true;
  for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) {
    const before = i ? t[i - 1] : " ", after = t[i + n.length] || " ";
    if (!/[\p{L}\p{N}_.-]/u.test(before) && !/[\p{L}\p{N}_]/u.test(after)) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Agendador de renderização                                           */
/* ------------------------------------------------------------------ */
const dirty = new Set();
let rafId = 0;
function schedule(...parts) {
  for (const p of parts) dirty.add(p);
  if (rafId) return;
  // Em segundo plano o navegador pausa requestAnimationFrame; o timer garante título e contadores certos.
  rafId = requestAnimationFrame(flushRender);
  rafTimer = setTimeout(flushRender, 300);
}
let rafTimer = 0;
function flushRender() {
  cancelAnimationFrame(rafId); clearTimeout(rafTimer);
  rafId = 0;
  const list = [...dirty]; dirty.clear();
  for (const p of list) try { RENDER[p] && RENDER[p](); } catch (e) { console.error("render", p, e); }
}
const RENDER = {
  rail: () => renderRail(), side: () => renderSide(), top: () => renderTop(), members: () => renderMembers(),
  user: () => renderUserPanel(), vpanel: () => renderVoicePanel(), stage: () => renderStage(),
  home: () => { if (S.view === "home") renderHome(); if (S.view === "friends") renderFriends(); }, title: () => renderTitle(), typing: () => renderTyping()
};
const renderAll = () => schedule("rail", "side", "top", "members", "user", "vpanel", "stage", "home", "title");

/* ------------------------------------------------------------------ */
/* Render: trilho de servidores                                        */
/* ------------------------------------------------------------------ */
function sortedServers() {
  const idx = id => { const i = S.order.indexOf(id); return i < 0 ? 1e9 : i; };
  return [...S.servers.values()].sort((a, b) => idx(a.id) - idx(b.id) || a.created - b.created);
}
function serverUnread(s) {
  let mentions = 0, unread = false;
  for (const c of s.channels) { mentions += S.mentions.get(c.id) || 0; if (isUnread(c)) unread = true; }
  return { mentions, unread };
}
function renderRail() {
  const inServer = (S.view === "chat" || S.view === "stage") && !isDm(S.channelId);
  $("#serverList").innerHTML = sortedServers().map(s => {
    const { mentions, unread } = serverUnread(s);
    const flag = mentions ? `<b class="badge">${mentions > 99 ? "99+" : mentions}</b>` : V.serverId === s.id ? `<span class="vc-dot">${ic("volume")}</span>` : "";
    return `<div class="rail-item${inServer && s.id === S.serverId ? " on" : ""}${unread ? " unread" : ""}" data-act="server" data-id="${s.id}" data-tip="${esc(s.name)}" role="button" tabindex="0" draggable="true"><span class="pill"></span>${serverIcon(s)}${flag}</div>`;
  }).join("");
  const premView = S.view === "premium" || (S.view === "chat" && isTicket(S.channelId) && !(S.me && S.me.admin));
  $('.rail-item[data-act="premium"]').classList.toggle("on", premView);
  const admBtn = $('.rail-item[data-act="admin"]');
  admBtn.classList.toggle("hidden", !(S.me && (S.me.admin || S.me.mod)));
  admBtn.classList.toggle("on", S.view === "admin" || (S.view === "chat" && isTicket(S.channelId) && !!(S.me && S.me.admin)));
  let tkPings = 0;
  for (const [cid, n] of S.mentions) if (isTicket(cid)) tkPings += n;
  for (const b of [$('.rail-item[data-act="premium"]'), admBtn]) { const ob = b.querySelector(".badge"); if (ob) ob.remove(); }
  if (tkPings) (S.me && S.me.admin ? admBtn : $('.rail-item[data-act="premium"]')).insertAdjacentHTML("beforeend", `<b class="badge">${tkPings}</b>`);
  const home = $(".rail-item.home");
  const inHome = S.view === "home" || S.view === "friends" || ((S.view === "chat" || S.view === "stage") && isDm(S.channelId));
  home.classList.toggle("on", inHome);
  let dmPings = 0;
  for (const d of S.dms.values()) dmPings += S.mentions.get(d.id) || 0;
  const pending = [...S.friends.values()].filter(v => v === "in").length;
  const total = dmPings + pending;
  const old = home.querySelector(".badge");
  if (old) old.remove();
  if (total) home.insertAdjacentHTML("beforeend", `<b class="badge">${total > 99 ? "99+" : total}</b>`);
  $('.rail-item[data-act="discover"]').classList.toggle("on", S.view === "discover");
  $('.rail-item[data-act="games"]').classList.toggle("on", S.view === "games");
  $('.rail-item[data-act="ai"]').classList.toggle("on", S.view === "ai");
}

/* ------------------------------------------------------------------ */
/* Render: barra lateral                                               */
/* ------------------------------------------------------------------ */
let lastSideKey = "";
function vcUser(v) {
  const u = user(v.userId);
  const flags = (v.screen ? '<b class="live-tag">AO VIVO</b>' : "") + (v.cam ? ic("camera", "xs") : "") + (v.deaf ? ic("headOff", "xs") : v.muted ? ic("micOff", "xs") : "");
  return `<div class="vc-user${V.speaking.has(v.userId) ? " speaking" : ""}" data-voice-user="${v.userId}" data-act="profile" data-uid="${v.userId}">${avatar(u, 24)}<span class="name">${esc(u.username)}</span><span class="flags">${flags}</span></div>`;
}
function renderSide() { keepImages($("#sideBody"), drawSide); }
function drawSide() {
  const head = $("#sideHead"), body = $("#sideBody");
  const s = srv();
  const homeLike = S.view === "home" || S.view === "friends" || ((S.view === "chat" || S.view === "stage") && isDm(S.channelId));
  const key = homeLike ? "home" : (S.view === "chat" || S.view === "stage") && s ? s.id : S.view;
  const anim = key !== lastSideKey;
  lastSideKey = key;
  body.classList.toggle("anim", anim);
  if (anim) setTimeout(() => body.classList.remove("anim"), 500);

  if (!(S.view === "chat" || S.view === "stage") || !s) {
    head.className = "side-head";
    head.style.cssText = "";
    delete head.dataset.act;
    if (S.view === "premium" || S.view === "admin" || (S.view === "chat" && isTicket(S.channelId))) {
      const adm = S.me.admin && S.view !== "premium";
      head.innerHTML = `<span class="title">${adm ? "Painel ADM" : "Premium"}</span>`;
      const list = [...S.orders.values()].filter(o => (adm ? true : o.uid === S.me.id)).sort((a, b) => ((b.last && b.last.ts) || b.created) - ((a.last && a.last.ts) || a.created)).slice(0, 40);
      body.innerHTML = (adm
        ? `<div class="ch${S.view === "admin" ? " on" : ""}" data-act="admin" role="button" tabindex="0">${ic("shield")}<span class="ch-name">Painel ADM</span></div><div class="ch" data-act="premium" role="button" tabindex="0">${ic("gem")}<span class="ch-name">Ver planos</span></div>`
        : `<div class="ch${S.view === "premium" ? " on" : ""}" data-act="premium" role="button" tabindex="0">${ic("gem")}<span class="ch-name">Planos</span></div>`) +
        `<div class="cat"><span>${adm ? "Atendimentos" : "Meus atendimentos"}</span></div>` +
        (list.length ? list.map(o => { const n = S.mentions.get("t." + o.id) || 0; return `<div class="dm-item${S.channelId === "t." + o.id ? " on" : ""}${n ? " unread" : ""}" data-act="open-ticket" data-id="${o.id}" role="button" tabindex="0"><span class="av" style="--c:${{ plus: "#22d3ee", pro: "#7c5cff", max: "#f59e0b" }[o.tier]};--s:32px">${ic("gem", "sm")}</span><div class="who"><b>${adm && o.user ? esc(o.user.username) + " · " : ""}${esc(o.plan)}</b><small>${ORDER_STATUS[o.status][0]} · ${fmtMoney(o.amount)}</small></div>${n ? `<b class="badge">${n}</b>` : ""}</div>`; }).join("")
          : `<p style="padding:0 8px;color:var(--muted);font-size:13px;margin:0">${adm ? "Abra o painel para carregar os pedidos." : "Nenhum pedido ainda."}</p>`);
      return;
    }
    if (S.view === "ai") {
      head.innerHTML = `<span class="title">Aury · IA</span>`;
      body.innerHTML = `<div class="ch on" role="button" tabindex="0">${ic("sparkles")}<span class="ch-name">Conversa com a Aury</span></div>` +
        (AIS.tier && AIS.msgs.length ? `<div class="ch" data-act="ai-clear" role="button" tabindex="0">${ic("trash")}<span class="ch-name">Apagar conversa</span></div>` : "") +
        `<div class="cat">Sobre</div><p style="padding:0 8px;color:var(--muted);font-size:13.5px;margin:0">A Aury é uma IA exclusiva do VIP. Ela também responde no atendimento de pagamento enquanto a equipe confere seu pedido.</p>`;
      return;
    }
    if (S.view === "games") {
      head.innerHTML = `<span class="title">Jogos</span>`;
      const cats = gameCats();
      body.innerHTML = `<div class="cat">Categorias</div>` + ["", ...cats].map(c => `<div class="ch${(S.gameCat || "") === c ? " on" : ""}" data-act="games-cat" data-cat="${esc(c)}" role="button" tabindex="0">${ic(c ? "gamepad" : "grid")}<span class="ch-name">${esc(c || "Todos os jogos")}</span></div>`).join("") +
        (GP.game ? `<div class="cat">Jogando agora</div><div class="ch" data-act="game-resume" role="button" tabindex="0">${ic("play")}<span class="ch-name">${esc(GP.game.name)}</span></div>` : "") +
        `<div class="cat">Dica</div><p style="padding:0 8px;color:var(--muted);font-size:13.5px;margin:0">Chame os amigos para uma call e joguem juntos. O jogo continua rodando se você minimizar.</p>`;
      return;
    }
    if (S.view === "discover") {
      head.innerHTML = `<span class="title">Explorar</span>`;
      body.innerHTML = `<div class="cat">Descobrir</div><div class="ch on">${ic("compass")}<span class="ch-name">Comunidades</span></div><div class="cat">Dica</div><p style="padding:0 8px;color:var(--muted);font-size:13.5px;margin:0">Torne seu servidor público em <b>Configurações do servidor</b> para ele aparecer aqui.</p>`;
      return;
    }
    head.innerHTML = `<button class="side-search" data-act="switcher">${ic("search", "sm")}Buscar conversa</button>`;
    const pending = [...S.friends.values()].filter(v => v === "in").length;
    const dms = [...S.dms.values()].sort((a, b) => ((b.last && b.last.ts) || b.created || 0) - ((a.last && a.last.ts) || a.created || 0));
    body.innerHTML = `<div class="ch${S.view === "home" ? " on" : ""}" data-act="home" role="button" tabindex="0">${ic("compass")}<span class="ch-name">Início</span></div>
      <div class="ch${S.view === "friends" ? " on" : ""}" data-act="friends" role="button" tabindex="0">${ic("users")}<span class="ch-name">Amigos</span>${pending ? `<b class="badge">${pending}</b>` : ""}</div>
      <div class="cat"><span>Mensagens diretas</span><button data-act="new-group" data-tip="Novo grupo">${ic("plus", "sm")}</button></div>` +
      (dms.length ? dms.map(d => {
        const n = S.mentions.get(d.id) || 0;
        if (d.group) return `<div class="dm-item${S.view === "chat" && S.channelId === d.id ? " on" : ""}${n ? " unread" : ""}" data-act="open-dm" data-id="${d.id}" data-group="${d.id}" role="button" tabindex="0">${groupAvatar(d)}<div class="who"><b>${esc(groupTitle(d))}</b><small>${d.members.length} membros</small></div>${dmCallTag(d.id)}${n ? `<b class="badge">${n}</b>` : ""}</div>`;
        const u = user(d.userId);
        const sub = u.game ? `${ic("gamepad", "xs")} ${esc(u.game.name)}` : csText(u) || esc(u.about || "");
        return `<div class="dm-item${S.view === "chat" && S.channelId === d.id ? " on" : ""}${n ? " unread" : ""}" data-act="open-dm" data-id="${d.id}" data-uid="${u.id}" role="button" tabindex="0">${avatar(u, 32, true)}<div class="who"><b>${esc(u.username)}</b>${sub ? `<small>${sub}</small>` : ""}</div>${dmCallTag(d.id)}${n ? `<b class="badge">${n}</b>` : ""}</div>`;
      }).join("") : `<p style="padding:0 8px;color:var(--muted);font-size:13px;margin:0">Nenhuma conversa ainda. Adicione amigos e mande um oi! 👋</p>`);
    return;
  }

  // servidor personalizado: banner (imagem) ou faixa na cor temática no topo da lista de canais
  head.className = "side-head clickable" + (s.banner ? " banner has-img" : s.accent ? " banner" : "");
  head.style.cssText = s.banner ? `--c:${esc(s.accent || s.color || "#7c5cff")};--bimg:url('${esc(s.banner)}')` : s.accent ? `--c:${esc(s.accent)}` : "";
  head.dataset.act = "server-menu";
  head.innerHTML = `<span class="title">${esc(s.name)}</span>${ic("chevron", "chev")}`;
  const owner = canDo(s, "channels");
  const tools = id => (owner ? `<span class="ch-tools"><i data-act="ch-settings" data-id="${id}" data-tip="Editar canal">${ic("settings", "sm")}</i></span>` : "");
  const chIcon = (c, def) => (c.emoji ? `<span class="ch-emo">${esc(c.emoji)}</span>` : ic(def));
  const textRow = c => {
    const m = S.mentions.get(c.id) || 0;
    return `<div class="ch${S.view === "chat" && c.id === S.channelId ? " on" : ""}${isUnread(c) ? " unread" : ""}" data-act="open-ch" data-id="${c.id}" role="button" tabindex="0">${chIcon(c, "hash")}<span class="ch-name">${esc(c.name)}</span>${m ? `<b class="badge">${m}</b>` : ""}${tools(c.id)}</div>`;
  };
  const voiceRow = c => {
    const people = [...S.voice.values()].filter(v => v.channelId === c.id).sort((a, b) => a.at - b.at);
    const live = people.some(p => p.screen);
    const act = S.acts.get(c.id);
    return `<div class="ch${S.view === "stage" && c.id === S.channelId ? " on" : ""}${live ? " live" : ""}" data-act="open-ch" data-id="${c.id}" role="button" tabindex="0">${chIcon(c, "volume")}<span class="ch-name">${esc(c.name)}</span>${act ? `<span class="act-dot" data-tip="${esc(ACT_NAMES[act] || "Atividade")}">${ic({ music: "music", board: "brush", ttt: "grid3" }[act] || "rocket", "xs")}</span>` : ""}${people.length ? `<span class="count">${people.length}/${S.voiceLimit}</span>` : ""}${tools(c.id)}</div>${people.length ? `<div class="vc-users">${people.map(vcUser).join("")}</div>` : ""}`;
  };
  const row = c => (c.type === "voice" ? voiceRow(c) : textRow(c));
  // canais sem categoria ficam nos grupos padrão; as categorias criadas pelo dono vêm depois, na ordem dos canais
  const text = s.channels.filter(c => c.type === "text" && !c.cat), voiceCh = s.channels.filter(c => c.type === "voice" && !c.cat);
  const cats = [...new Set(s.channels.map(c => c.cat).filter(Boolean))];
  const collapsed = store.get("catFold", {});
  const catHead = (name, key, add) => `<div class="cat${collapsed[key] ? " folded" : ""}" data-act="cat-fold" data-key="${esc(key)}" role="button" tabindex="0"><span>${ic("chevron", "xs")}${esc(name)}</span>${add || ""}</div>`;
  let h = "";
  if (text.length || !cats.length) h += catHead("Canais de texto", s.id + ":t", owner ? `<button data-act="new-channel" data-type="text" data-tip="Criar canal">${ic("plus", "sm")}</button>` : "") + (collapsed[s.id + ":t"] ? text.filter(c => c.id === S.channelId).map(textRow).join("") : text.map(textRow).join(""));
  if (voiceCh.length || !cats.length) h += catHead("Salas de voz", s.id + ":v", owner ? `<button data-act="new-channel" data-type="voice" data-tip="Criar sala de voz">${ic("plus", "sm")}</button>` : "") + (collapsed[s.id + ":v"] ? voiceCh.filter(c => c.id === S.channelId || [...S.voice.values()].some(v => v.channelId === c.id)).map(voiceRow).join("") : voiceCh.map(voiceRow).join(""));
  for (const cat of cats) {
    const key = s.id + ":c:" + cat, list = s.channels.filter(c => c.cat === cat);
    h += catHead(cat, key, owner ? `<button data-act="new-channel" data-type="text" data-cat="${esc(cat)}" data-tip="Criar canal em ${esc(cat)}">${ic("plus", "sm")}</button>` : "") + (collapsed[key] ? list.filter(c => c.id === S.channelId).map(row).join("") : list.map(row).join(""));
  }
  body.innerHTML = h;
}

/* ------------------------------------------------------------------ */
/* Render: topo, membros, painel do usuário                            */
/* ------------------------------------------------------------------ */
function renderTop() {
  const icon = $("#topIcon"), title = $("#topTitle"), topic = $("#topTopic"), actions = $("#topActions");
  const c = chan();
  const search = `<button class="icon-btn" data-act="switcher" data-tip="Ir para… (Ctrl+K)">${ic("search")}</button>`;
  // conversa de texto: mensagens fixadas e pesquisa no histórico inteiro
  const convo = c ? `<button class="icon-btn" data-act="pins" data-tip="Mensagens fixadas">${ic("pin")}</button><button class="icon-btn" data-act="msg-search" data-tip="Pesquisar nesta conversa">${ic("fileSearch")}</button>` : "";
  if (S.view === "chat" && c && c.ticket) {
    const o = c.order, st = ORDER_STATUS[o.status];
    icon.innerHTML = ic("gem");
    title.textContent = `Pedido ${o.plan} · ${fmtMoney(o.amount)}`;
    topic.innerHTML = `<span class="ost ${st[1]}">${st[0]}</span>${S.me.admin && o.user ? ` · ${esc(o.user.username)}` : " · Atendimento com a equipe"}`;
    const open = o.status === "pending" || o.status === "review";
    actions.innerHTML = (S.me.admin && open ? `${o.status === "pending" ? `<button class="btn sm" data-act="order-review" data-id="${o.id}">Em análise</button>` : ""}<button class="btn sm green" data-act="order-approve" data-id="${o.id}">Aprovar</button><button class="btn sm danger" data-act="order-reject" data-id="${o.id}">Recusar</button>` : "") + `<button class="icon-btn" data-act="premium" data-tip="Central de Pagamentos">${ic("gem")}</button>${search}`;
  } else if (S.view === "chat" && c && c.dm && c.group) {
    icon.innerHTML = ic("users");
    title.textContent = groupTitle(c);
    topic.textContent = `${c.members.length} membros`;
    actions.innerHTML = callBtn(c.id) + `<button class="icon-btn" data-act="group-add" data-id="${c.id}" data-tip="Adicionar pessoas">${ic("userPlus")}</button><button class="icon-btn${S.showMembers ? " on" : ""}" data-act="toggle-members" data-tip="Membros">${ic("users")}</button><button class="icon-btn" data-act="group-menu" data-id="${c.id}" data-tip="Opções do grupo">${ic("settings")}</button>${convo}${search}`;
  } else if (S.view === "chat" && c && c.dm) {
    const u = user(c.userId), f = S.friends.get(u.id);
    icon.innerHTML = ic("at");
    title.textContent = u.username;
    topic.textContent = u.game ? `🎮 Jogando ${u.game.name}` : STATUS[u.status] || "";
    actions.innerHTML = callBtn(c.id) + `${f === "friend" ? "" : `<button class="icon-btn" data-act="add-friend" data-uid="${u.id}" data-tip="${f === "out" ? "Pedido enviado" : "Adicionar amigo"}">${ic(f === "out" ? "userCheck" : "userPlus")}</button>`}<button class="icon-btn" data-act="profile" data-uid="${u.id}" data-tip="Perfil">${ic("users")}</button>${convo}${search}`;
  } else if (S.view === "chat" && c) {
    icon.innerHTML = ic("hash");
    title.textContent = c.name;
    topic.textContent = c.topic || "";
    actions.innerHTML = `<button class="icon-btn" data-act="invite" data-tip="Convidar pessoas">${ic("userPlus")}</button><button class="icon-btn${S.showMembers ? " on" : ""}" data-act="toggle-members" data-tip="Lista de membros">${ic("users")}</button>${convo}${search}`;
  } else if (S.view === "stage" && c && c.dm) {
    const n = [...S.voice.values()].filter(v => v.channelId === c.id).length;
    icon.innerHTML = ic("phone");
    title.textContent = c.group ? groupTitle(c) : user(c.userId).username;
    topic.textContent = n ? `Chamada privada · ${n} ${n === 1 ? "pessoa" : "pessoas"}` : "Chamada privada";
    actions.innerHTML = `<button class="icon-btn" data-act="open-dm" data-id="${c.id}" data-tip="Voltar para as mensagens">${ic("message")}</button>${search}`;
  } else if (S.view === "stage" && c) {
    const n = [...S.voice.values()].filter(v => v.channelId === c.id).length;
    icon.innerHTML = ic("volume");
    title.textContent = c.name;
    topic.textContent = n ? `${n} ${n === 1 ? "pessoa" : "pessoas"} na sala` : "Sala vazia";
    actions.innerHTML = `<button class="icon-btn" data-act="invite" data-tip="Convidar pessoas">${ic("userPlus")}</button>${search}`;
  } else if (S.view === "discover") {
    icon.innerHTML = ic("compass"); title.textContent = "Explorar"; topic.textContent = "Comunidades públicas"; actions.innerHTML = search;
  } else if (S.view === "friends") {
    icon.innerHTML = ic("users"); title.textContent = "Amigos"; topic.textContent = ""; actions.innerHTML = search;
  } else if (S.view === "premium") {
    icon.innerHTML = ic("gem"); title.textContent = "Central de Pagamentos"; topic.textContent = "Planos VIP, Pro e Max"; actions.innerHTML = search;
  } else if (S.view === "ai") {
    icon.innerHTML = ic("sparkles"); title.textContent = "Aury"; topic.textContent = "Sua IA exclusiva do VIP"; actions.innerHTML = search;
  } else if (S.view === "games") {
    icon.innerHTML = ic("gamepad"); title.textContent = "Jogos"; topic.textContent = "Jogue com os amigos sem sair da Auryx"; actions.innerHTML = search;
  } else if (S.view === "admin") {
    icon.innerHTML = ic("shield"); title.textContent = "Painel ADM"; topic.textContent = "Pagamentos, planos e histórico"; actions.innerHTML = search;
  } else {
    icon.innerHTML = ic("users"); title.textContent = "Início"; topic.textContent = ""; actions.innerHTML = search;
  }
}

/* ------------------------------------------------------------------ */
/* Cargos e permissões dos servidores                                  */
/* ------------------------------------------------------------------ */
const PERM_INFO = [
  ["admin", "Administrador", "Pode tudo, menos excluir o servidor. Dê só para quem você confia muito."],
  ["server", "Editar o servidor", "Nome, ícone, cor, descrição e se é público."],
  ["channels", "Gerenciar canais", "Criar, editar, mover e excluir canais e salas de voz."],
  ["roles", "Gerenciar cargos", "Criar cargos e dar cargos (só abaixo do próprio)."],
  ["kick", "Expulsar membros", "Tirar alguém do servidor (pode voltar com convite)."],
  ["ban", "Banir membros", "Tirar e impedir de voltar. Também desbane."],
  ["messages", "Gerenciar mensagens", "Apagar mensagens de outras pessoas."]
];
const ROLE_COLORS = ["#99aab5", "#f87171", "#fb923c", "#fbbf24", "#34d399", "#22d3ee", "#60a5fa", "#7c5cff", "#c084fc", "#f472b6", "#e11d48", "#16a34a"];
const sRoles = s => (s && s.roles) || [];                                   // do mais alto para o mais baixo
const userRoles = (s, uid) => { const ids = (s && s.memberRoles && s.memberRoles[uid]) || []; return sRoles(s).filter(r => ids.includes(r.id)); };
function canDo(s, p, uid = S.me && S.me.id) {
  if (!s || !uid) return false;
  if (s.ownerId === uid) return true;
  return userRoles(s, uid).some(r => r.perms.includes("admin") || r.perms.includes(p));
}
const canManage = s => PERM_INFO.some(([p]) => canDo(s, p));
function myTopPos(s, uid = S.me && S.me.id) { if (s.ownerId === uid) return Infinity; const r = userRoles(s, uid); return r.length ? Math.max(...r.map(x => x.pos)) : -1; }
// cor do nome = cargo mais alto que tem cor
function roleColor(s, uid) { const r = userRoles(s, uid).find(x => x.color && x.color !== "#99aab5"); return r ? r.color : ""; }
function onServerRoles({ serverId, roles, memberRoles }) {
  const s = S.servers.get(serverId);
  if (!s) return;
  s.roles = roles; s.memberRoles = memberRoles;
  schedule("side", "members", "chat", "rail");
  if (S.view === "chat" && S.serverId === serverId) rerenderVisible && rerenderVisible();
  const p = document.querySelector(".settings-wrap [data-roles-root]");
  if (p && p._redraw) p._redraw();
}
const roleChip = r => `<span class="role-chip" style="--rc:${esc(r.color)}"><i></i>${r.icon ? esc(r.icon) + " " : ""}${esc(r.name)}</span>`;

function rolesSection(s, sid) {
  return {
    id: "roles", name: "Cargos",
    render: () => `<div data-roles-root></div>`,
    mount(p) {
      const root = p.querySelector("[data-roles-root]");
      let editing = null;
      const draw = () => {
        const srv = S.servers.get(sid) || s, top = myTopPos(srv), roles = sRoles(srv);
        const count = r => Object.values(srv.memberRoles || {}).filter(ids => ids.includes(r.id)).length;
        if (editing) {
          const r = editing === "new" ? { name: "", color: "#7c5cff", perms: [], hoist: true } : roles.find(x => x.id === editing);
          if (!r) { editing = null; draw(); return; }
          root.innerHTML = `<button class="btn ghost sm" data-back>← Voltar aos cargos</button>
            <div class="role-edit"><div class="role-prev">${roleChip({ name: r.name || "Novo cargo", color: r.color, icon: r.icon })}</div>
            <label class="field"><span>Nome do cargo</span><input data-rname maxlength="32" value="${esc(r.name)}" placeholder="Ex.: Moderador, VIP, Amigos"></label>
            <span class="label">Cor</span><div class="swatches" style="margin:8px 0 16px">${ROLE_COLORS.map(c => `<button type="button" class="swatch${c === r.color ? " on" : ""}" style="--c:${c}" data-rcolor="${c}"></button>`).join("")}<label class="swatch custom" data-tip="Outra cor" style="--c:${esc(r.color)}"><input type="color" data-rcustom value="${esc(r.color)}"></label></div>
            <span class="label">Ícone do cargo</span><div class="row-btns" style="margin:8px 0 16px"><button type="button" class="btn emo-pick" data-ricon>${r.icon ? esc(r.icon) : "＋"}</button>${r.icon ? `<button type="button" class="btn sm ghost" data-ricon-clear>Tirar ícone</button>` : ""}<small class="hint">Aparece ao lado do nome no chat e na lista de membros</small></div>
            <div class="toggle-row"><span><b>Mostrar separado na lista de membros</b><small>Quem tem esse cargo aparece num grupo próprio</small></span><label class="switch"><input type="checkbox" data-rhoist ${r.hoist ? "checked" : ""}><i></i></label></div>
            <span class="label" style="display:block;margin-top:16px">Permissões</span>
            <div class="perm-list">${PERM_INFO.map(([k, t, d]) => { const mine = canDo(srv, k); return `<label class="perm${mine ? "" : " locked"}" ${mine ? "" : 'data-tip="Você não tem essa permissão para poder dar"'}><span><b>${t}</b><small>${d}</small></span><label class="switch"><input type="checkbox" data-perm="${k}" ${r.perms.includes(k) ? "checked" : ""} ${mine ? "" : "disabled"}><i></i></label></label>`; }).join("")}</div>
            <div class="modal-foot" style="justify-content:space-between">${editing !== "new" ? `<button class="btn danger" data-rdel>Apagar cargo</button>` : "<span></span>"}<button class="btn primary" data-rsave>${editing === "new" ? "Criar cargo" : "Salvar"}</button></div></div>`;
          const prev = () => { root.querySelector(".role-prev").innerHTML = roleChip({ name: root.querySelector("[data-rname]").value || "Novo cargo", color: r.color, icon: r.icon }); };
          root.querySelector("[data-rname]").addEventListener("input", prev);
          root.querySelector("[data-rcustom]").addEventListener("input", e => { r.color = e.target.value; $$("[data-rcolor]", root).forEach(b => b.classList.remove("on")); prev(); });
          root.onclick = async e => {
            if (e.target.closest("[data-back]")) { editing = null; draw(); return; }
            const c = e.target.closest("[data-rcolor]");
            if (c) { r.color = c.dataset.rcolor; $$("[data-rcolor]", root).forEach(b => b.classList.toggle("on", b === c)); prev(); return; }
            const ri = e.target.closest("[data-ricon]");
            if (ri) { emojiPicker(ri, v => { r.icon = v; ri.textContent = v; prev(); }); return; }
            if (e.target.closest("[data-ricon-clear]")) { r.icon = ""; root.querySelector("[data-ricon]").textContent = "＋"; prev(); return; }
            if (e.target.closest("[data-rsave]")) {
              const perms = $$("[data-perm]", root).filter(x => x.checked).map(x => x.dataset.perm);
              const res = await emit("role:save", { serverId: sid, roleId: editing === "new" ? undefined : editing, name: root.querySelector("[data-rname]").value, color: r.color, icon: r.icon || "", perms, hoist: root.querySelector("[data-rhoist]").checked });
              if (res.error) { toast(res.error, "error"); return; }
              toast("Cargo salvo.", "ok"); editing = null; setTimeout(draw, 150);
            }
            if (e.target.closest("[data-rdel]")) {
              if (!(await confirmBox({ title: "Apagar cargo", html: `Apagar o cargo <b>${esc(r.name)}</b>? Quem tem esse cargo perde ele.`, ok: "Apagar" }))) return;
              const res = await emit("role:delete", { serverId: sid, roleId: editing });
              if (res.error) { toast(res.error, "error"); return; }
              editing = null; setTimeout(draw, 150);
            }
          };
          return;
        }
        root.innerHTML = `<p style="color:var(--muted);margin-top:-8px">Cargos dão cor ao nome e permissões. Quem está mais acima na lista manda em quem está abaixo. O dono (👑) está acima de todos.</p>
          <button class="btn primary" data-rnew ${canDo(srv, "roles") ? "" : "disabled"}>${ic("plus", "sm")}Criar cargo</button>
          <div class="role-list">${roles.length ? roles.map((r, i) => { const can = r.pos < top; return `<div class="role-row${can ? "" : " locked"}"><span class="role-dot" style="--rc:${esc(r.color)}"></span><div class="who"><b>${esc(r.name)}</b><small>${count(r)} ${count(r) === 1 ? "membro" : "membros"} · ${r.perms.includes("admin") ? "Administrador" : r.perms.length ? r.perms.length + " permiss" + (r.perms.length === 1 ? "ão" : "ões") : "só a cor"}</small></div>${can ? `<button class="icon-btn" data-rup="${r.id}" data-tip="Subir" ${i === 0 ? "disabled" : ""}>${ic("arrowUp", "sm")}</button><button class="icon-btn" data-rdown="${r.id}" data-tip="Descer" ${i === roles.length - 1 ? "disabled" : ""}>${ic("arrowDown", "sm")}</button><button class="btn sm" data-redit="${r.id}">Editar</button>` : `<small class="role-lock">${ic("shield", "xs")} acima de você</small>`}</div>`; }).join("") : `<div class="empty" style="padding:24px">${ic("shield")}<p>Nenhum cargo ainda. Crie um "Moderador" para ter ajuda com o servidor.</p></div>`}</div>`;
        root.onclick = async e => {
          if (e.target.closest("[data-rnew]")) { editing = "new"; draw(); return; }
          const ed = e.target.closest("[data-redit]"), up = e.target.closest("[data-rup]"), dn = e.target.closest("[data-rdown]");
          if (ed) { editing = ed.dataset.redit; draw(); return; }
          if (up || dn) { const res = await emit("role:move", { serverId: sid, roleId: (up || dn).dataset[up ? "rup" : "rdown"], dir: up ? 1 : -1 }); if (res.error) toast(res.error, "error"); else setTimeout(draw, 150); }
        };
      };
      root._redraw = () => { if (!editing) draw(); };
      draw();
    }
  };
}
function memberRolesMenu(sid, uid, at, after) {
  const s = S.servers.get(sid);
  if (!s) return;
  const top = myTopPos(s), cur = new Set(userRoles(s, uid).map(r => r.id));
  const items = sRoles(s).filter(r => r.pos < top).map(r => ({ label: `${cur.has(r.id) ? "✓ " : ""}${r.name}`, icon: "shield", run: async () => {
    cur.has(r.id) ? cur.delete(r.id) : cur.add(r.id);
    const res = await emit("member:roles", { serverId: sid, userId: uid, roleIds: [...cur] });
    if (res.error) toast(res.error, "error"); else { toast("Cargos atualizados.", "ok"); after && setTimeout(after, 150); }
  } }));
  if (!items.length) { toast("Nenhum cargo que você possa dar. Crie um em Configurações › Cargos.", "info"); return; }
  menu(at, items);
}
function banModal(sid, u, after) {
  modal({
    title: "Banir membro", sub: esc(u.username),
    body: `<p style="color:var(--text-2)">A pessoa sai do servidor e <b>não consegue voltar</b> nem com convite, até alguém desbanir.</p><label class="field"><span>Motivo (opcional)</span><textarea data-r maxlength="200" placeholder="Ex.: spam, ofensas"></textarea></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>Banir</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-go]").onclick = async () => {
        const r = await emit("server:ban", { serverId: sid, userId: u.id, reason: m.querySelector("[data-r]").value });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast(`${u.username} foi banido(a).`, "ok"); after && setTimeout(after, 150);
      };
    }
  });
}
function membersSection(s, sid) {
  return {
    id: "members", name: "Membros",
    render: () => `<div data-mem-root></div>`,
    mount(p) {
      const root = p.querySelector("[data-mem-root]");
      let q = "";
      const draw = () => {
        const srv = S.servers.get(sid) || s, top = myTopPos(srv);
        const list = srv.members.map(user).filter(u => !q || u.username.toLowerCase().includes(q)).sort((a, b) => myTopPos(srv, b.id) - myTopPos(srv, a.id) || a.username.localeCompare(b.username));
        root.innerHTML = `<div class="mem-head"><input data-mq placeholder="Buscar membro…" value="${esc(q)}"><small>${srv.members.length} ${srv.members.length === 1 ? "membro" : "membros"}</small></div>` +
          list.map(u => {
            const mine = u.id === S.me.id, below = !mine && u.id !== srv.ownerId && myTopPos(srv, u.id) < top;
            return `<div class="member-row">${avatar(u, 36, true)}<div class="who"><b style="color:${esc(roleColor(srv, u.id) || "inherit")}">${esc(u.username)}${u.id === srv.ownerId ? " 👑" : ""}</b><div class="mr-roles">${userRoles(srv, u.id).map(roleChip).join("") || `<small style="color:var(--muted)">sem cargo</small>`}</div></div>
              <div class="ao-acts">${canDo(srv, "roles") && (below || (mine && srv.ownerId === S.me.id)) ? `<button class="btn sm" data-mroles="${u.id}">${ic("shield", "sm")}Cargos</button>` : ""}${below && canDo(srv, "kick") ? `<button class="btn sm" data-mkick="${u.id}">Expulsar</button>` : ""}${below && canDo(srv, "ban") ? `<button class="btn sm danger" data-mban="${u.id}">Banir</button>` : ""}${srv.ownerId === S.me.id && !mine ? `<button class="btn sm ghost" data-mtransfer="${u.id}" data-tip="Tornar dono">👑</button>` : ""}</div></div>`;
          }).join("");
        const inp = root.querySelector("[data-mq]");
        inp.oninput = () => { q = inp.value.trim().toLowerCase(); const pos = inp.selectionStart; draw(); const n = root.querySelector("[data-mq]"); n.focus(); n.setSelectionRange(pos, pos); };
      };
      root.addEventListener("click", async e => {
        const srv = S.servers.get(sid) || s;
        const rb = e.target.closest("[data-mroles]"), k = e.target.closest("[data-mkick]"), b = e.target.closest("[data-mban]"), t = e.target.closest("[data-mtransfer]");
        if (rb) memberRolesMenu(sid, rb.dataset.mroles, rb, draw);
        if (k) {
          const u = user(k.dataset.mkick);
          if (await confirmBox({ title: "Expulsar membro", html: `Expulsar <b>${esc(u.username)}</b> de ${esc(srv.name)}? A pessoa pode voltar com um novo convite.`, ok: "Expulsar" })) {
            const r = await emit("server:kick", { serverId: sid, userId: u.id });
            if (r.error) toast(r.error, "error"); else { toast(`${u.username} foi expulso(a).`, "ok"); setTimeout(draw, 150); }
          }
        }
        if (b) banModal(sid, user(b.dataset.mban), draw);
        if (t) {
          const u = user(t.dataset.mtransfer);
          if (await confirmBox({ title: "Transferir posse", html: `Tornar <b>${esc(u.username)}</b> dono(a) de ${esc(srv.name)}? Você perderá as permissões de dono.`, ok: "Transferir" })) {
            const r = await emit("server:transfer", { serverId: sid, userId: u.id });
            if (r.error) toast(r.error, "error"); else { toast("Posse transferida.", "ok"); closeTop(); }
          }
        }
      });
      root._redraw = draw;
      root.setAttribute("data-roles-root", "");
      draw();
    }
  };
}
function bansSection(sid) {
  return {
    id: "bans", name: "Banidos",
    render: () => `<div data-bans><p style="color:var(--muted)">Carregando…</p></div>`,
    mount(p) {
      const root = p.querySelector("[data-bans]");
      const draw = async () => {
        const r = await emit("server:bans", { serverId: sid });
        if (r.error) { root.innerHTML = esc(r.error); return; }
        root.innerHTML = r.bans.length ? r.bans.map(b => `<div class="member-row">${avatar(b.user, 36)}<div class="who"><b>${esc(b.user.username)}</b><small>Banido em ${fmtDate(b.at)} por ${esc(b.by)}${b.reason ? " · " + esc(b.reason) : ""}</small></div><button class="btn sm" data-unban="${b.user.id}">Desbanir</button></div>`).join("") : `<div class="empty" style="padding:24px">${ic("shield")}<p>Ninguém banido.</p></div>`;
      };
      root.addEventListener("click", async e => {
        const u = e.target.closest("[data-unban]");
        if (!u) return;
        const r = await emit("server:unban", { serverId: sid, userId: u.dataset.unban });
        if (r.error) toast(r.error, "error"); else { toast("Desbanido(a). A pessoa já pode voltar com um convite.", "ok"); draw(); }
      });
      draw();
    }
  };
}
function logSection(sid) {
  const NAMES = { kick: "expulsou", ban: "baniu", unban: "desbaniu", "role:create": "criou o cargo", "role:edit": "editou o cargo", "role:delete": "apagou o cargo", "member:roles": "mudou os cargos de" };
  return {
    id: "log", name: "Registro",
    render: () => `<div data-slog><p style="color:var(--muted)">Carregando…</p></div>`,
    mount(p) {
      const root = p.querySelector("[data-slog]");
      emit("server:log", { serverId: sid }).then(r => {
        if (r.error) { root.innerHTML = esc(r.error); return; }
        root.innerHTML = r.log.length ? `<div class="audit">${r.log.map(x => `<div class="au-row"><small>${new Date(x.at).toLocaleString("pt-BR")}</small><b>${esc(x.byName)}</b><span>${esc(NAMES[x.action] || x.action)} ${x.role ? `<b>${esc(x.role)}</b>` : ""}${x.targetName ? `<b>${esc(x.targetName)}</b>` : ""}${x.reason ? ` — ${esc(x.reason)}` : ""}</span></div>`).join("")}</div>` : `<div class="empty" style="padding:24px">${ic("receipt")}<p>Nada registrado ainda. Expulsões, banimentos e mudanças de cargo aparecem aqui.</p></div>`;
      });
    }
  };
}

function renderMembers() { keepImages($("#members"), drawMembers); }
function drawMembers() {
  const el = $("#members"), app = $("#app"), gc = S.view === "chat" ? chan() : null;
  const s = gc && gc.group ? { members: gc.members, ownerId: gc.ownerId, id: gc.id } : srv();
  const show = S.view === "chat" && s;
  app.classList.toggle("no-members", !(show && S.showMembers));
  if (!show) { el.innerHTML = ""; app.classList.remove("show-members"); return; }
  // assinantes primeiro (Max, Pro, VIP) e com destaque; depois por nome
  const all = s.members.map(user).sort((a, b) => (PLAN_RANK[b.plan] || 0) - (PLAN_RANK[a.plan] || 0) || a.username.localeCompare(b.username, "pt-BR"));
  const on = all.filter(u => u.status !== "offline"), off = all.filter(u => u.status === "offline");
  const row = u => {
    const v = S.voice.get(u.id);
    const sub = v && v.serverId === s.id ? `<small>${ic("volume", "xs")} ${esc(chan(v.channelId)?.name || "Em chamada")}${v.screen ? " · ao vivo" : ""}</small>`
      : u.game ? `<small class="playing">${ic("gamepad", "xs")} Jogando <b>${esc(u.game.name)}</b></small>`
      : u.cs ? `<small>${csText(u)}</small>`
      : u.about ? `<small>${esc(u.about)}</small>` : "";
    const rc = s.roles ? roleColor(s, u.id) : "";
    const ricon = s.roles ? userRoles(s, u.id).map(r => r.icon).find(Boolean) : "";
    return `<div class="member${u.status === "offline" ? " off" : ""}${V.speaking.has(u.id) ? " speaking" : ""}${u.plan ? " vip vip-" + esc(u.plan) : ""}" data-act="profile" data-uid="${u.id}" data-voice-user="${u.id}"${rc && !u.plan ? ` style="--rc:${esc(rc)}"` : ""}>${avatar(u, 34, true)}<div class="who"><b>${nameHTML(u)}${ricon ? `<span class="role-ico">${esc(ricon)}</span>` : ""}${u.plan ? `<span class="plan-chip" data-tip="Assinante ${esc(PLAN_NAME[u.plan])}">${{ plus: "💠", pro: "💎", max: "👑" }[u.plan]}</span>` : ""}${staffTag(u)}${u.id === s.ownerId ? `<span data-tip="Dono do servidor">${ic("crown", "xs")}</span>` : ""}</b>${sub}</div></div>`;
  };
  const hoisted = sRoles(s).filter(r => r.hoist);
  const groupOf = u => hoisted.find(r => userRoles(s, u.id).includes(r));
  let html = "";
  for (const r of hoisted) { const g = on.filter(u => groupOf(u) === r); if (g.length) html += `<div class="cat" style="color:${esc(r.color)}">${esc(r.name)} — ${g.length}</div>${g.map(row).join("")}`; }
  const rest = on.filter(u => !groupOf(u));
  if (rest.length) html += `<div class="cat">Online — ${rest.length}</div>${rest.map(row).join("")}`;
  if (off.length) html += `<div class="cat">Offline — ${off.length}</div>${off.map(row).join("")}`;
  el.innerHTML = html;
}

function renderUserPanel() {
  if (!S.me) return;
  const pref = S.me.statusPref || "online";
  const shown = { ...S.me, status: pref === "invisible" ? "offline" : pref };
  const micOff = S.muted || S.deaf;
  $("#userPanel").innerHTML = `<div class="me-card" data-act="status-menu" data-tip="Definir status">${avatar(shown, 34, true)}<div class="who"><b>${nameHTML(S.me)}</b><small>${csText(S.me) || esc(S.me.about || STATUS[pref])}</small></div></div>
    <button class="icon-btn${micOff ? " bad" : ""}" data-act="mute" data-tip="${micOff ? "Ativar microfone" : "Silenciar"} (Ctrl+Shift+M)">${ic(micOff ? "micOff" : "mic")}</button>
    <button class="icon-btn${S.deaf ? " bad" : ""}" data-act="deafen" data-tip="${S.deaf ? "Ativar áudio" : "Desativar áudio"} (Ctrl+Shift+D)">${ic(S.deaf ? "headOff" : "headphones")}</button>
    <button class="icon-btn" data-act="settings" data-tip="Configurações do usuário">${ic("settings")}</button>`;
}

function renderVoicePanel() {
  const el = $("#voicePanel");
  if (!V.channelId) { el.classList.add("hidden"); el.innerHTML = ""; return; }
  const c = chan(V.channelId), s = S.servers.get(V.serverId);
  const peers = [...V.peers.values()];
  const lost = peers.some(p => p.lost), failed = peers.some(p => peerState(p) === "retry");
  const waiting = V.joining || peers.some(p => !p.lost && !["connected", "closed"].includes(p.pc.connectionState));
  el.classList.remove("hidden");
  el.innerHTML = `<div class="vp-row"><div class="vp-status"><b class="${failed || waiting || lost ? "wait" : ""}" data-ping data-tip="${V.ping != null ? `Latência: ${V.ping} ms` : "Medindo latência…"}">${ic("signal", "sm")}${failed ? "Reconectando…" : waiting ? "Conectando…" : lost ? (peers.every(p => p.lost) ? "Sem conexão" : "Conexão parcial") : "Voz conectada"}</b><small data-act="open-ch" data-id="${V.channelId}">${c && c.dm ? `📞 Chamada privada · ${esc(dmTitle(c))}` : `${esc(c?.name || "")} / ${esc(s?.name || "")}`}</small></div><button class="icon-btn" data-act="voice-leave" data-tip="Desconectar">${ic("phoneOff")}</button></div>
    <div class="vp-actions"><button class="btn${V.cam ? " on" : ""}" data-act="cam">${ic(V.cam ? "camera" : "cameraOff", "sm")}Câmera</button>${canFlipCam() ? `<button class="btn" data-act="cam-flip" data-tip="Trocar entre câmera frontal e traseira">${ic("refresh", "sm")}Virar</button>` : ""}<button class="btn${V.screen ? " on" : ""}" data-act="share">${ic("monitorUp", "sm")}${V.screen ? "Ao vivo" : "Tela"}</button></div>`;
}

function renderTitle() {
  let m = 0, u = false;
  for (const s of S.servers.values()) { const r = serverUnread(s); m += r.mentions; u = u || r.unread; }
  const talk = $('.tabbar [data-act="drawer"]');
  if (talk) talk.classList.toggle("has", m > 0);
  document.title = (m ? `(${m}) ` : u ? "• " : "") + "Auryx Nexos";
}

/* ------------------------------------------------------------------ */
/* Navegação                                                           */
/* ------------------------------------------------------------------ */
const VIEWS = { chat: "#chatView", stage: "#stageView", home: "#homeView", discover: "#discoverView", friends: "#friendsView", premium: "#premiumView", admin: "#adminView", games: "#gamesView", ai: "#aiView" };
function setView(view) {
  if (S.view === "chat" && S.channelId) S.drafts[S.channelId] = $("#input").value;
  const changed = S.view !== view;
  S.view = view;
  $("#app").dataset.view = view;
  for (const [k, sel] of Object.entries(VIEWS)) $(sel).classList.toggle("hidden", k !== view);
  const el = $(VIEWS[view]);
  // a animação só toca quando a tela muda de verdade: trocar de canal ou re-desenhar não pisca a tela
  if (changed) {
    el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("enter"), 260);
  }
  $("#app").classList.remove("drawer", "show-members");
  closeMention();
  setTimeout(applyAccent, 0);   // a cor temática acompanha o servidor aberto
}
function goHome() {
  setView("home");
  S.serverId = null; S.channelId = null;
  store.set("last", { view: "home" });
  renderHome(); renderAll(); updateMini();
  if (!S.games && !LOCAL) loadGames().then(ok => { if (ok && S.view === "home") renderHome(); });
}
function goDiscover() {
  setView("discover");
  S.serverId = null; S.channelId = null;
  loadDiscover(); renderAll(); updateMini();
}
function goFriends(tab) {
  if (tab) S.friendsTab = tab;
  setView("friends");
  S.serverId = null; S.channelId = null;
  renderFriends(); renderAll(); updateMini();
  if (S.friendsTab === "add") setTimeout(() => $("#addFriendInput")?.focus(), 80);
}
function openDM(id) {
  const d = S.dms.get(id) || (isTicket(id) ? chan(id) : null);
  if (!d) return;
  if (S.view === "chat" && S.channelId) S.drafts[S.channelId] = $("#input").value;
  S.serverId = null;
  S.channelId = id;
  setView("chat");
  cancelReply(); cancelEdit();
  openText(chan(id));
  renderRail(); renderSide(); renderTop(); renderMembers(); updateMini();
}
async function startDM(userId) {
  for (const d of S.dms.values()) if (d.userId === userId) { openDM(d.id); return; }
  const r = await emit("dm:open", { userId });
  if (r.error) { toast(r.error, "error"); return; }
  if (r.user) S.users.set(r.user.id, r.user);
  if (!S.dms.has(r.dm.id)) S.dms.set(r.dm.id, r.dm);
  openDM(r.dm.id);
}
/* ------------------------------------------------------------------ */
/* Central de Pagamentos: planos, Pix, comprovante e atendimento       */
/* O plano só é liberado quando um ADM confere o Pix e aprova.         */
/* ------------------------------------------------------------------ */
const statusTag = s => { const st = ORDER_STATUS[s] || ["?", ""]; return `<span class="ost ${st[1]}">${st[0]}</span>`; };
const fmtDate = ts => new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
function onOrderUpdate(o) {
  const prev = S.orders.get(o.id);
  S.orders.set(o.id, o);
  if (prev && prev.status !== o.status && o.uid === S.me.id) {
    if (o.status === "approved") { toast(`Pagamento aprovado! Plano ${o.plan} liberado. 🎉`, "ok", 6000); confetti(); sfx("live"); }
    if (o.status === "rejected") toast(`Seu pedido do plano ${o.plan} foi recusado: ${o.reason}`, "warn", 8000);
    if (o.status === "review") toast(`Seu pedido do plano ${o.plan} está em análise.`, "info");
    if (o.status === "approved") loadPlans().then(() => S.view === "premium" && renderPremium());
  }
  if (S.view === "premium") renderPremium();
  if (S.view === "admin") renderAdmin(true);
  if (S.view === "chat" && S.channelId === "t." + o.id) renderTop();
  schedule("side");
}
async function loadPlans() {
  const r = await emit("plans:get", {});
  if (r.error) { toast(r.error, "error"); return false; }
  S.plans = r.plans; S.pixKey = r.pixKey || "";
  S.planMine = r.mine; S.planLast = r.last || null; S.planLog = r.log || []; S.ads = r.ads || null;
  for (const o of r.orders) S.orders.set(o.id, o);
  return true;
}
async function goPremium() {
  setView("premium");
  S.serverId = null; S.channelId = null;
  $("#premiumView").innerHTML = `<div class="page"><div class="hero"><h1>Carregando planos…</h1></div></div>`;
  renderAll(); updateMini();
  if (LOCAL) { $("#premiumView").innerHTML = `<div class="page"><div class="empty">${ic("gem")}<p>Os planos Premium funcionam na versão online da Auryx Nexos.</p></div></div>`; return; }
  if (await loadPlans()) renderPremium();
}
function renderPremium() {
  const root = $("#premiumView");
  if (!root || !S.plans.length) return;
  const mine = S.planMine || S.me.planInfo, last = S.planLast, log = S.planLog || [];
  const myOrders = [...S.orders.values()].filter(o => o.uid === S.me.id).sort((a, b) => b.created - a.created);
  const pending = myOrders.find(o => o.status === "pending" || o.status === "review");
  const day = 86400e3, left = mine ? Math.max(0, Math.ceil((mine.until - Date.now()) / day)) : 0;
  const span = mine && mine.since ? Math.max(day, mine.until - mine.since) : 30 * day;
  const pct = mine ? Math.max(4, Math.min(100, Math.round(((mine.until - Date.now()) / span) * 100))) : 0;
  const EMO = { plus: "💠", pro: "💎", max: "👑" };
  const ad = S.ads && S.ads.on ? S.ads : null, hm = t => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const hrs = n => `${n} ${n === 1 ? "hora" : "horas"}`;
  const adNote = { day: "Você já viu todos os anúncios de hoje. O limite volta à meia-noite.", full: `Você já juntou ${ad ? hrs(ad.max) : ""}, que é o máximo.`, email: "Confirme o seu e-mail em Configurações para usar." };
  const adBox = !ad || ad.why === "paid" ? "" : `<div class="ad-box"><div><b>VIP grátis por anúncio</b><p>Assista a ${ad.pack > 1 ? ad.pack + " anúncios" : "um anúncio"} até o fim e ganhe ${hrs(ad.hours)} de VIP. ${adNote[ad.why] || `Hoje você ainda pode ver ${ad.left}.`}${ad.pack > 1 ? ` Você já viu <b>${ad.seen} de ${ad.pack}</b>.` : ""}</p></div><button class="btn primary" data-act="ad-vip" ${ad.why ? "disabled" : ""}>Ganhar ${hrs(ad.hours)}</button></div>`;
  const sub = mine && mine.ad
    ? `<div class="sub-card sub-plus"><div class="sub-top"><span class="sub-emo">💠</span><div><small>VIP grátis, ganho com anúncios</small><b>Ativo até ${hm(mine.until)}</b></div></div><p>Nele a Aury responde até 15 mensagens por dia. Assinando, são 60 e o VIP dura o mês inteiro.</p></div>`
    : mine
    ? `<div class="sub-card sub-${esc(mine.tier)}"><div class="sub-top"><span class="sub-emo">${EMO[mine.tier] || "💠"}</span><div><small>Sua assinatura</small><b>${esc(PLAN_NAME[mine.tier] || "")} <span class="ost st-ok">ativa</span></b></div>${mine.until > PLAN_FOREVER ? "" : `<div class="sub-left"><b>${left}</b><small>${left === 1 ? "dia restante" : "dias restantes"}</small></div>`}</div>
        <div class="sub-bar"><i style="width:${pct}%"></i></div>
        <div class="sub-dates"><span>Ativada em <b>${mine.since ? fmtDate(mine.since) : "—"}</b></span><span>${mine.until > PLAN_FOREVER ? "<b>Permanente</b>" : `Vence em <b>${fmtDate(mine.until)}</b>`}</span></div>
        ${left <= 3 ? `<div class="sub-warn">${ic("info", "sm")} Vence logo! Renove para não perder os benefícios — os dias novos somam aos que faltam.</div>` : ""}
        ${mine.until > PLAN_FOREVER ? "" : `<div class="sub-acts"><button class="btn primary" data-act="buy-plan" data-tier="${esc(mine.tier)}" data-cycle="m">${ic("gem", "sm")}Renovar +30 dias</button><button class="btn" data-act="buy-plan" data-tier="${esc(mine.tier)}" data-cycle="q">+90 dias (trimestral)</button><small>Sem cobrança automática: o plano só renova quando você paga. Para cancelar, é só não renovar.</small></div>`}</div>`
    : `<div class="sub-card sub-none"><div class="sub-top"><span class="sub-emo">✨</span><div><small>Sua assinatura</small><b>${last ? `${esc(PLAN_NAME[last.tier] || "")} <span class="ost st-bad">vencida em ${fmtDate(last.until)}</span>` : "Você ainda não assina"}</b></div></div><p>${last ? "Seus benefícios estão pausados, mas nada foi apagado: renove e tudo volta como estava." : "Escolha um plano abaixo. A partir de <b>R$ 5,99 por mês</b>, sem fidelidade."}</p></div>`;
  root.innerHTML = `<div class="page premium">
    <div class="hero prem-hero"><h1>${ic("gem", "lg")} Auryx VIP</h1><p>Apoie a Auryx Nexos e ganhe insígnia, perfil turbinado, a Aury (IA) e arquivos maiores. Pagamento por Pix, sem cartão e sem renovação automática.</p></div>
    ${pending ? `<div class="prem-alert">${ic("info")}<span>Você tem um pedido <b>${esc(pending.plan)}</b> ${statusTag(pending.status)}. A equipe confere o Pix e responde no atendimento.</span><button class="btn sm" data-act="open-ticket" data-id="${pending.id}">Abrir atendimento</button></div>` : ""}
    ${sub}
    ${adBox}
    <div class="cycle-pick" role="tablist"><button class="${S.cycle !== "q" ? "on" : ""}" data-act="plan-cycle" data-c="m">Mensal</button><button class="${S.cycle === "q" ? "on" : ""}" data-act="plan-cycle" data-c="q">Trimestral <span class="save-tag">economize até ${Math.max(...S.plans.map(p => p.price3 ? Math.round((1 - p.price3 / (p.price * 3)) * 100) : 0))}%</span></button></div>
    <div class="plans">${S.plans.map(p => {
      const q = S.cycle === "q" && p.price3, active = mine && !mine.ad && mine.tier === p.tier, feat = p.tier === "plus";
      const days = q ? 90 : 30, price = q ? p.price3 : p.price;
      const off = q ? Math.round((1 - p.price3 / (p.price * 3)) * 100) : 0;
      const change = mine && !mine.ad && !active ? `<small class="plan-note">Os dias que faltam do seu plano atual viram dias deste, pelo valor.</small>` : "";
      return `<div class="plan plan-${p.tier}${feat ? " featured" : ""}${active ? " current" : ""}">${feat ? `<span class="plan-flag">Oficial · mais escolhido</span>` : ""}${active ? `<span class="plan-flag cur">Seu plano</span>` : ""}
        <div class="plan-emo">${EMO[p.tier] || "💠"}</div><h3>${esc(p.name)}</h3><div class="price"><b>${fmtMoney(price)}</b><small>${q ? "/3 meses" : "/mês"}</small></div>
        ${q ? `<div class="price-sub"><s>${fmtMoney(p.price * 3)}</s> <span class="save-tag">-${off}%</span> · ${fmtMoney(Math.round(p.price3 / 3))}/mês</div>` : `<div class="price-sub">ou ${fmtMoney(p.price3)} no trimestral</div>`}
        <ul>${p.benefits.map(b => `<li>${ic("check", "sm")}${esc(b)}</li>`).join("")}</ul>
        <button class="btn ${feat || active ? "primary" : ""} big" data-act="buy-plan" data-tier="${p.tier}" data-cycle="${q ? "q" : "m"}">${active ? `Renovar +${days} dias` : `Assinar ${esc(p.name)}${q ? " · 3 meses" : ""}`}</button>${change}</div>`;
    }).join("")}</div>
    <div class="section-title">${ic("receipt", "sm")} Pagamentos</div>
    ${myOrders.length ? `<div class="orders">${myOrders.map(o => `<div class="order-row"><div class="or-main"><b>Plano ${esc(o.plan)}</b><small>${fmtMoney(o.amount)} · ${fmtDate(o.created)}${o.status === "rejected" && o.reason ? ` · Motivo: ${esc(o.reason)}` : ""}${o.status === "expired" ? " · ficou 7 dias sem resposta — chame no atendimento se você pagou" : ""}${o.decidedBy ? ` · por ${esc(o.decidedBy)}` : ""}</small></div>${statusTag(o.status)}<button class="btn sm" data-act="open-ticket" data-id="${o.id}">${ic("message", "sm")}Atendimento</button></div>`).join("")}</div>` : `<div class="empty" style="padding:24px">${ic("receipt")}<p>Nenhum pagamento ainda.</p></div>`}
    ${log.length ? `<div class="section-title">${ic("gem", "sm")} Histórico da assinatura</div><div class="orders">${log.map(x => `<div class="order-row"><div class="or-main"><b>${esc(x.name)} · +${x.days} dias</b><small>${new Date(x.at).toLocaleString("pt-BR")}${x.from && x.from !== x.tier ? ` · trocou de ${esc(PLAN_NAME[x.from] || x.from)}${x.credit ? ` (+${Math.round(x.credit / 24)} dias convertidos)` : ""}` : ""}${x.order ? "" : " · liberado pela equipe"}</small></div></div>`).join("")}</div>` : ""}
    <div class="prem-how"><b>Como funciona</b><ol><li>Escolha o plano e pague pelo Pix (QR Code ou link oficial do Nubank).</li><li>Envie o comprovante aqui no app.</li><li>Um ADM confere se o valor caiu na conta e libera na hora — você acompanha pelo atendimento, e a Aury (IA) tira dúvidas enquanto isso.</li></ol></div>
  </div>`;
}
let qrLib = null;
function loadQr() {
  if (window.qrcode) return Promise.resolve();
  if (qrLib) return qrLib;
  qrLib = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/vendor/qrcode/qrcode.js"; s.onload = res; s.onerror = () => { qrLib = null; rej(new Error("qr")); }; document.head.append(s); });
  return qrLib;
}
function buyModal(tier, cycle = "m") {
  const base = S.plans.find(x => x.tier === tier);
  if (!base) return;
  // trimestral: mesmo fluxo, com o valor e o link do ciclo de 3 meses; sem link, paga pela chave Pix da equipe
  const q = cycle === "q" && !!base.price3;
  const p = { ...base, price: q ? base.price3 : base.price, link: q ? base.link3 : base.link };
  const pix = !p.link && S.pixKey ? S.pixKey : "";
  if (!p.link && !pix) { toast("O pagamento deste plano ainda não foi configurado pela equipe. Tente o mensal ou fale com um ADM.", "warn", 6000); return; }
  let receipt = null, step = 1, sending = false;
  modal({
    title: `Assinar ${esc(p.name)}${q ? " · Trimestral" : ""}`, sub: `${fmtMoney(p.price)} por ${q ? "90 dias (3 meses)" : "30 dias"}`, cls: "wide",
    body: `<div class="buy"></div>`,
    onMount(m, close) {
      const box = m.querySelector(".buy");
      let draw = () => {
        box.innerHTML = `<div class="steps-bar">${["Pagar", "Comprovante", "Pronto"].map((s, i) => `<span class="${i + 1 === step ? "on" : i + 1 < step ? "done" : ""}"><b>${i + 1 < step ? "✓" : i + 1}</b>${s}</span>`).join("")}</div>` +
          (step === 1 && pix ? `<div class="pay-box"><div class="pay-amount">${fmtMoney(p.price)}</div><p>Pague <b>exatamente esse valor</b> pelo Pix usando a chave abaixo (no app do seu banco: Pix › Pagar › Chave).</p>
              <div class="pix-key"><code>${esc(pix)}</code><button class="btn sm" type="button" data-copypix>${ic("copy", "sm")}Copiar chave</button></div>
              <small>Depois de pagar, volte aqui e clique em <b>Já paguei</b>.</small></div>
              <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-next>Já paguei →</button></div>`
          : step === 1 ? `<div class="pay-box"><div class="pay-amount">${fmtMoney(p.price)}</div><p>Pague <b>exatamente esse valor</b> pelo Pix no link oficial de cobrança. Ele abre no seu navegador ou no app do banco.</p>
              <div class="pay-qr"><div class="qr-box" data-qr><small>Gerando QR Code…</small></div><div class="qr-side"><b>No celular</b><small>Aponte a câmera para o QR Code: abre a cobrança oficial do Nubank, onde dá para pagar pelo app do seu banco (QR ou Pix copia e cola).</small><b>Neste aparelho</b><a class="btn primary" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer" data-paylink>${ic("arrowRight", "sm")}Abrir cobrança Pix</a><button class="btn sm" type="button" data-copylink>${ic("copy", "sm")}Copiar link de pagamento</button></div></div>
              <small>Depois de pagar, volte aqui e clique em <b>Já paguei</b>.</small></div>
              <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-next>Já paguei →</button></div>`
          : step === 2 ? `<p style="margin-top:0;color:var(--text-2)">Envie o comprovante do Pix (print ou PDF). Ele fica <b>privado</b>: só você e a equipe ADM conseguem ver.</p>
              <label class="receipt-drop${receipt ? " has" : ""}">${receipt ? (receipt.preview ? `<img src="${receipt.preview}" alt="">` : ic("file", "lg")) + `<b>${esc(receipt.name)}</b><small>${fmtSize(receipt.size)} · clique para trocar</small>` : `${ic("receipt", "lg")}<b>Escolher comprovante</b><small>PNG, JPG, WEBP ou PDF · até 8 MB</small>`}<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden></label>
              <label class="field" style="margin-top:14px"><span>Observação (opcional)</span><textarea data-note maxlength="500" placeholder="Ex.: paguei pela conta do meu irmão, nome João Silva"></textarea></label>
              <div class="modal-foot"><button class="btn ghost" data-back>← Voltar</button><button class="btn primary" data-send ${receipt && receipt.id ? "" : "disabled"}>${sending ? "Enviando…" : "Enviar pedido"}</button></div>`
          : `<div class="pay-done">${ic("check", "lg")}<h3>Pedido enviado!</h3><p>Status: ${statusTag("pending")}</p><p>A equipe vai conferir se o Pix caiu na conta. Você recebe aviso quando o plano for liberado — e pode conversar com a equipe no atendimento.</p></div>
              <div class="modal-foot"><button class="btn ghost" data-close>Fechar</button><button class="btn primary" data-ticket>Abrir atendimento</button></div>`);
      };
      const drawQr = () => {
        const box = m.querySelector("[data-qr]");
        if (!box) return;
        loadQr().then(() => {
          const q = qrcode(0, "M"); q.addData(p.link); q.make();
          box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true, alt: "QR Code da cobrança Pix" });
        }).catch(() => { box.innerHTML = "<small>Não deu para gerar o QR. Use o botão ao lado.</small>"; });
      };
      const draw0 = draw;
      draw = () => { draw0(); if (step === 1 && !pix) drawQr(); };
      draw();
      m.addEventListener("click", e => {
        if (e.target.closest("[data-copypix]")) { navigator.clipboard.writeText(pix).then(() => toast("Chave Pix copiada.", "ok")).catch(() => {}); return; }
        if (e.target.closest("[data-copylink]")) { navigator.clipboard.writeText(p.link).then(() => toast("Link de pagamento copiado.", "ok")).catch(() => {}); return; }
        if (e.target.closest("[data-next]")) { step = 2; draw(); }
        if (e.target.closest("[data-back]")) { step = 1; draw(); }
        if (e.target.closest("[data-ticket]") && box._order) { close(); openTicket(box._order.id); }
      });
      m.addEventListener("change", async e => {
        if (!e.target.matches('input[type="file"]')) return;
        const f = e.target.files[0];
        if (!f) return;
        if (f.size > 8 * 1024 * 1024) { toast("O comprovante passa de 8 MB.", "warn"); return; }
        if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(f.type)) { toast("Envie uma imagem (PNG, JPG, WEBP) ou PDF.", "warn"); return; }
        receipt = { name: f.name, size: f.size, preview: /^image\//.test(f.type) ? URL.createObjectURL(f) : "" };
        draw();
        try { const r = await uploadBlob(f, "receipt"); receipt.id = r.id; }
        catch (err) { toast(err.message, "error"); receipt = null; }
        draw();
      });
      m.addEventListener("click", async e => {
        if (!e.target.closest("[data-send]") || sending || !receipt || !receipt.id) return;
        sending = true; draw();
        const r = await emit("order:create", { tier, cycle: q ? "q" : "m", receipt: receipt.id, note: (m.querySelector("[data-note]") || {}).value || "" });
        sending = false;
        if (r.error) { toast(r.error, "error"); draw(); return; }
        S.orders.set(r.order.id, r.order);
        box._order = r.order;
        step = 3; draw();
        if (S.view === "premium") renderPremium();
      });
    }
  });
}
function openTicket(orderId) {
  const o = S.orders.get(orderId);
  if (!o) { emit("order:get", { id: orderId }).then(r => { if (r.order) { S.orders.set(r.order.id, r.order); openDM("t." + orderId); } else toast(r.error || "Pedido não encontrado.", "error"); }); return; }
  openDM("t." + orderId);
}

/* --- painel ADM --- */
function admAds(a) {
  const days = Object.entries(a.days || {}).sort().slice(-7), total = days.reduce((n, d) => n + d[1], 0);
  return `<div class="sys-card" data-ads><h3>${ic("gem", "sm")} VIP por anúncio</h3>
    <p class="hint">A pessoa assiste a anúncios do Google AdSense e ganha horas de VIP. Você recebe pelo AdSense. Os dois IDs aparecem na sua conta, em Anúncios.</p>
    <div class="toggle-row"><span><b>Ligado para todo mundo</b><small>Só ligue depois que o Google aprovar o site</small></span><label class="switch"><input type="checkbox" data-ad="on" ${a.on ? "checked" : ""}><i></i></label></div>
    <div class="toggle-row"><span><b>Modo de teste</b><small>Mostra anúncio de teste e não gera ganho. Desligue para valer</small></span><label class="switch"><input type="checkbox" data-ad="test" ${a.test !== false ? "checked" : ""}><i></i></label></div>
    <label class="field" style="margin-top:12px"><span>ID de editor</span><input data-ad="client" maxlength="30" placeholder="pub-0000000000000000" value="${esc(a.client || "")}"></label>
    <label class="field"><span>ID do bloco com recompensa</span><input data-ad="slot" inputmode="numeric" maxlength="14" placeholder="só números" value="${esc(a.slot || "")}"></label>
    <div class="row-2"><label class="field"><span>Anúncios para ganhar</span><input data-ad="pack" type="number" min="1" max="10" value="${+a.pack || 1}"></label><label class="field"><span>Horas de VIP que ganha</span><input data-ad="hours" type="number" min="1" max="24" value="${+a.hours || 1}"></label></div>
    <div class="row-2"><label class="field"><span>Anúncios por dia</span><input data-ad="daily" type="number" min="1" max="10" value="${+a.daily || 5}"></label></div>
    <label class="field"><span>E-mail de contato (aparece na página de privacidade)</span><input data-ad="contact" type="email" maxlength="120" value="${esc(a.contact || "")}"></label>
    <small class="hint" style="display:block;margin:-4px 0 12px">Anúncios vistos nos últimos 7 dias: ${total}. Páginas: <a href="/vip-gratis" target="_blank" rel="noopener">VIP grátis</a>, <a href="/privacidade" target="_blank" rel="noopener">Privacidade</a>${a.client ? `, <a href="/ads.txt" target="_blank" rel="noopener">ads.txt</a>` : ""}.</small>
    <button class="btn primary" data-act="sys-save" data-part="ads">Salvar anúncios</button></div>`;
}
// E-mail: remetente, último envio, motivo exato da última falha (com o que fazer) e botão de teste
function admMail(d, on) {
  const ok = (b, t) => `<span class="ost ${b ? "st-ok" : "st-bad"}">${t}</span>`;
  if (!d) return ok(on, on ? "ligado" : "desligado");
  if (!d.on) return ok(false, "desligado") + `<small style="display:block;color:var(--muted)">Falta a RESEND_API_KEY no Render: sem ela nenhum código de confirmação ou de "Esqueci a senha" é enviado.</small>`;
  const when = t => new Date(t).toLocaleString("pt-BR");
  const bad = d.lastErr && (!d.lastOk || d.lastErr.at > d.lastOk.at);
  return ok(!bad && !d.testSender, bad ? "falhando" : d.testSender ? "remetente de teste" : "ligado") +
    `<small style="display:block;color:var(--muted);margin-top:4px">Remetente: ${esc(d.from)}${d.lastOk ? `<br>Último envio ok: ${when(d.lastOk.at)} (${esc(d.lastOk.to)})` : ""}</small>` +
    (bad ? `<small style="display:block;color:var(--red);margin-top:4px">Última falha (${when(d.lastErr.at)}, para ${esc(d.lastErr.to)}): Resend ${d.lastErr.status || "sem resposta"} — ${esc(d.lastErr.text)}</small>` : "") +
    (bad || d.testSender ? `<small style="display:block;margin-top:4px">👉 ${esc(bad ? d.lastErr.hint : "O remetente onboarding@resend.dev é o de TESTE do Resend e só entrega para o dono da conta Resend. Verifique o domínio auryxnexos.com.br em resend.com › Domains e defina MAIL_FROM no Render (ex.: Auryx Nexos <nao-responda@auryxnexos.com.br>).")}</small>` : "") +
    `<button class="btn sm" style="margin-top:8px" data-act="admin-mail-test">${ic("send", "sm")}Enviar e-mail de teste para mim</button>`;
}
// Monitoramento ao vivo: banco, gravação, lentidão, memória, tempo de resposta, erros e alertas
function admHealth(h) {
  if (!h) return "";
  const ok = (b, t) => `<span class="ost ${b ? "st-ok" : "st-bad"}">${t}</span>`;
  const ago = t => { if (!t) return "nunca"; const s = Math.round((Date.now() - t) / 1000); return s < 60 ? `há ${s} s` : s < 3600 ? `há ${Math.round(s / 60)} min` : `há ${Math.round(s / 3600)} h`; };
  const memPct = h.mem.rss / h.mem.limit * 100;
  return `<div class="section-title">${ic("signal", "sm")} Saúde do servidor (medida a cada minuto)</div>
    ${h.alerts.length ? `<div class="prem-alert" style="border-color:var(--red)">${ic("info")}<span>${h.alerts.map(a => `⚠️ ${esc(a.text)} <small>(desde ${new Date(a.since).toLocaleTimeString("pt-BR")})</small>`).join("<br>")}</span></div>` : ""}
    <div class="svc-list">
      <div><b>Banco respondendo</b>${h.db.kind !== "PostgreSQL" ? ok(true, "arquivo local") : h.db.at ? ok(h.db.ok, h.db.ok ? `sim · ${h.db.ms} ms` : "NÃO — " + esc(h.db.err)) : ok(true, "medindo…")}</div>
      <div><b>Última gravação</b>${ok(!h.save.fails, h.save.fails ? `${h.save.fails} falhas seguidas — ${esc(h.save.err)}` : h.save.last ? `${ago(h.save.last)} (${h.save.ms} ms)` : "nada mudou desde que ligou")}</div>
      <div><b>Mensagens</b>${ok(true, h.db.msgTable ? "tabela própria (histórico completo)" : "formato antigo")}</div>
      <div><b>Lentidão do servidor</b>${ok(h.loop.p99 < 200, `atraso de até ${h.loop.p99} ms (média ${h.loop.mean} ms)`)}</div>
      <div><b>Tempo de resposta</b>${ok(h.http.p95 < 1000, h.http.n ? `metade em até ${h.http.p50} ms · 95% em até ${h.http.p95} ms` : "sem dados ainda")}</div>
      <div><b>Memória</b>${ok(memPct < 85, `${Math.round(h.mem.rss / 1048576)} MB de ${Math.round(h.mem.limit / 1048576)} MB (${memPct.toFixed(0)}%)`)}</div>
      <div><b>Proteção contra scripts (observando)</b>${ok(true, h.csp && h.csp.length ? `${h.csp.length} tipo(s) de aviso` : "nenhum aviso")}${h.csp && h.csp.length ? `<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--muted)">O que seria bloqueado</summary><small style="display:block;color:var(--muted);white-space:pre-wrap">${h.csp.map(c => `${c.n}× ${esc(c.what)}`).join("\n")}</small></details>` : ""}</div>
      <div><b>Erros na última hora</b>${ok(h.errorsHour < 10, String(h.errorsHour))}${h.errors.length ? `<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--muted)">Ver os últimos erros</summary><small style="display:block;color:var(--muted);white-space:pre-wrap">${h.errors.map(e => `${new Date(e.at).toLocaleString("pt-BR")} — ${esc(e.text)}`).join("\n")}</small></details>` : ""}</div>
    </div>`;
}
async function goAdmin() {
  if (!S.me || !(S.me.admin || S.me.mod)) { toast("Apenas a equipe.", "warn"); return; }
  setView("admin");
  S.serverId = null; S.channelId = null;
  renderAll(); updateMini();
  renderAdmin();
}
async function renderAdmin(soft) {
  const root = $("#adminView");
  if (!root || !(S.me.admin || S.me.mod)) return;
  const sup = !!S.me.supreme, modOnly = !S.me.admin;
  if (modOnly && S.adminTab !== "team") S.adminTab = "backup";
  if (!sup && !modOnly && (S.adminTab === "system" || S.adminTab === "backup")) S.adminTab = "dash";
  const tab = S.adminTab;
  clearInterval(S.admLive); S.admLive = null;
  const tabs = [["dash", "Visão geral"], ["orders", "Solicitações"], ["reports", "Denúncias"], ["users", "Usuários e planos"], ["servers", "Servidores"], ["team", "Equipe"], ["games", "Jogos"], sup && ["system", "⚙️ Sistema"], sup && ["backup", "Backups"], ["audit", "Histórico"]].filter(Boolean).filter(t => !modOnly || t[0] === "backup" || t[0] === "team");
  const head = `<div class="page admin"><div class="hero adm-hero"><h1>${ic("shield", "lg")} ${modOnly ? "Painel do Moderador" : "Painel ADM"} ${sup ? `<span class="supreme-tag">ADM Supremo</span>` : ""}</h1><p>${modOnly ? "Você é <b>Moderador</b>: faça o backup e guarde no Drive do dono. O arquivo tem os dados de todo mundo — não compartilhe com ninguém." : sup ? "Acesso total: equipe, sistema, versão do app, desconexão geral e backups." : "Confira no extrato do banco se o Pix caiu antes de aprovar. Toda decisão fica registrada com o seu nome."}</p>${modOnly ? "" : `<button class="btn adm-announce" data-act="admin-broadcast">📢 Aviso geral</button>`}</div><div class="tabs-row">${tabs.map(([k, n]) => `<button class="tab${k === tab ? " on" : ""}" data-act="admin-tab" data-tab="${k}">${n}</button>`).join("")}</div><div class="adm-body"></div></div>`;
  if (!soft || !root.querySelector(".adm-body")) root.innerHTML = head;
  else root.querySelectorAll(".tabs-row .tab").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  const body = root.querySelector(".adm-body");
  if (tab === "dash") {
    const r = await emit("admin:stats", {});
    if (r.error) { body.innerHTML = esc(r.error); return; }
    const card = (ic_, v, t, sub, cls = "") => `<div class="dash-card ${cls}"><span class="dash-ic">${ic(ic_)}</span><b>${v}</b><small>${t}</small>${sub ? `<em>${sub}</em>` : ""}</div>`;
    const dur = s => s < 3600 ? Math.round(s / 60) + " min" : s < 86400 ? Math.round(s / 3600) + " h" : Math.round(s / 86400) + " dias";
    const ok = (b, t) => `<span class="ost ${b ? "st-ok" : "st-bad"}">${t}</span>`;
    const ap = r.apps || {};
    body.innerHTML = `<div class="live-row"><span class="live-dot"></span><b>Ao vivo</b><span data-live>${r.online} online · ${r.sockets} conexões · ${r.msgsMin} msg/min · ${r.msgsHour} msg na última hora</span><small>Site ${ap.web || 0} · Android ${ap.android || 0} · PC ${ap.desktop || 0}</small></div>
    ${(r.series || []).length > 1 ? `<div class="spark-wrap"><div><span class="label">Online — últimas 24 h</span>${sparkline(r.series.map(x => x.on), "var(--green)")}</div><div><span class="label">Mensagens a cada 5 min</span>${sparkline(r.series.map(x => x.m), "var(--accent)")}</div></div>` : `<p class="hint" style="margin:0 0 14px">Os gráficos aparecem depois de alguns minutos com o servidor ligado (um ponto a cada 5 min).</p>`}
    ${r.settings && (r.settings.maintenance || !r.settings.regOpen || r.settings.minApp) ? `<div class="prem-alert">${ic("info")}<span>${[r.settings.maintenance && "🛠️ Modo manutenção ligado", !r.settings.regOpen && "🚫 Cadastros fechados", r.settings.minApp && `📲 App mínimo: Android ${esc(r.settings.minApp.android || "—")} · PC ${esc(r.settings.minApp.desktop || "—")}${r.settings.minApp.since > Date.now() ? ` (exigido em ${Math.ceil((r.settings.minApp.since - Date.now()) / 60000)} min)` : " (exigido)"}`].filter(Boolean).join(" · ")}</span>${sup ? `<button class="btn sm" data-act="admin-tab" data-tab="system">Sistema</button>` : ""}</div>` : ""}
    <div class="dash-grid">
      ${card("users", r.users, "Contas", `+${r.newDay} hoje · +${r.newWeek} na semana`)}
      ${card("signal", r.online, "Online agora", `${r.voiceNow} em call · ${r.rooms} salas`, "green")}
      ${card("message", r.msgsDay, "Mensagens nas últimas 24 h", `${r.msgs} guardadas no total`)}
      ${card("grid", r.servers, "Servidores", `${r.publicServers} públicos · ${r.blocked} bloqueados`)}
      ${card("gem", r.subs.plus + r.subs.pro + r.subs.max, "Assinantes ativos", `VIP ${r.subs.plus} · Pro ${r.subs.pro} · Max ${r.subs.max}`, "violet")}
      ${card("receipt", fmtMoney(r.revenueMonth), "Recebido este mês", `${fmtMoney(r.revenueTotal)} no total · ${r.paidCount} pagamentos`, "gold")}
      ${card("info", r.pending, "Pedidos esperando", r.pending ? "Abra Solicitações" : "Tudo em dia", r.pending ? "warn" : "")}
      ${card("shield", r.banned, "Contas suspensas", `${r.verified} com e-mail confirmado`)}
      ${card("flag", r.reportsOpen || 0, "Denúncias abertas", r.reportsOpen ? "Abra Denúncias" : "Nenhuma esperando", r.reportsOpen ? "warn" : "")}
    </div>
    ${admHealth(r.health)}
    <div class="section-title">${ic("settings", "sm")} Estado dos serviços</div>
    <div class="svc-list">
      <div><b>Banco de dados</b>${ok(true, r.db)}</div>
      ${r.storage && r.storage.total ? `<div><b>Espaço usado</b>${ok(r.storage.total < 0.8 * r.storage.limit, fmtSize(r.storage.total) + " de " + fmtSize(r.storage.limit) + " (" + (r.storage.total / r.storage.limit * 100).toFixed(1) + "%)")}<small style="display:block;color:var(--muted)">Mensagens e contas ${fmtSize(r.storage.state)} · Arquivos ${fmtSize(r.storage.files)} (${r.storage.nFiles}) · Backups ${fmtSize(r.storage.backups)}${r.storage.gc && r.storage.gc.removed ? ` · Limpeza já apagou ${r.storage.gc.removed} arquivos sem uso (${fmtSize(r.storage.gc.bytes)})` : ""}</small></div>` : ""}
      <div><b>Último backup</b>${r.lastBackup ? ok(Date.now() - r.lastBackup < 2 * 86400e3, new Date(r.lastBackup).toLocaleString("pt-BR")) : ok(false, "nenhum ainda")}</div>
      <div><b>E-mail (Resend)</b>${admMail(r.mailDiag, r.mail)}</div>
      <div><b>Aury (IA)</b>${ok(r.ai, r.ai ? (r.aiName || "ligada") : "sem chave")}</div>
      ${r.aiStatus && (r.aiStatus.lastError || r.aiStatus.lastOk) ? `<div class="ai-diag"><b>Aury · diagnóstico</b><small>${r.aiStatus.lastOk ? `✅ Última resposta: ${esc(r.aiStatus.lastOk.provider)} em ${new Date(r.aiStatus.lastOk.at).toLocaleString("pt-BR")}` : "Nenhuma resposta desde que o servidor ligou"}${r.aiStatus.lastError ? `<br>⚠️ Último erro (${esc(r.aiStatus.lastError.provider)}, ${new Date(r.aiStatus.lastError.at).toLocaleString("pt-BR")}): ${esc(r.aiStatus.lastError.msg)}` : ""}${Object.keys(r.aiStatus.cooldown || {}).length ? `<br>⏸️ Pausado por 15 min (conta/créditos): ${esc(Object.keys(r.aiStatus.cooldown).join(", "))}` : ""}</small></div>` : ""}
      <div><b>Servidor TURN (voz em 4G)</b>${ok(r.turn, r.turn ? "ligado" : "não configurado")}</div>
      <div><b>Servidor ligado há</b><span class="ost st-rev">${dur(r.uptime)} · ${r.mem} MB</span></div>
    </div>`;
    // números ao vivo: atualiza sozinho a cada 5 s enquanto a aba está aberta
    S.admLive = setInterval(async () => {
      if (S.view !== "admin" || S.adminTab !== "dash" || document.hidden) return;
      const x = await emit("admin:stats", {});
      const el = $("#adminView [data-live]");
      if (!x.error && el) el.textContent = `${x.online} online · ${x.sockets} conexões · ${x.msgsMin} msg/min · ${x.msgsHour} msg na última hora`;
    }, 5000);
  } else if (tab === "reports") {
    const want = S.repTab || "open";
    const r = await emit("admin:reports", { status: want });
    if (r.error) { body.innerHTML = esc(r.error); return; }
    const when = t => new Date(t).toLocaleString("pt-BR");
    const st = { open: ["aberta", "st-pend"], removed: ["mensagem apagada", "st-bad"], dismissed: ["sem problema", "st-ok"] };
    body.innerHTML = `<div class="tabs-row" style="margin-bottom:12px">${[["open", `Abertas (${r.open})`], ["done", "Resolvidas"], ["all", "Todas"]].map(([k, n]) => `<button class="tab${k === want ? " on" : ""}" data-act="admin-rep-tab" data-tab="${k}">${n}</button>`).join("")}</div>` +
      (r.reports.length ? r.reports.map(x => `<div class="adm-user" style="align-items:flex-start">${x.author ? avatar(x.author, 36) : ""}<div class="who" style="flex:1;min-width:0"><b>${esc(x.author ? x.author.username : "Conta apagada")} <span class="ost ${st[x.status][1]}">${st[x.status][0]}</span>${x.authorBanned ? ` <span class="ost st-bad">conta suspensa</span>` : ""}${x.against > 1 ? ` <span class="ost st-bad">${x.against} denúncias contra</span>` : ""}</b>
        <small>${esc(x.kindName)} · ${esc(x.where)} · denunciado por ${esc(x.reporter ? x.reporter.username : "?")} em ${when(x.at)}</small>
        <div class="msg-text" style="background:var(--bg-3);border-radius:10px;padding:8px 10px;margin:6px 0">${x.msg.t ? renderText(x.msg.t).html : ""}${x.msg.f ? `<small>📎 ${x.msg.f.map(f => esc(f.n)).join(", ")}</small>` : ""}</div>
        ${x.note ? `<small>Detalhes: ${esc(x.note)}</small>` : ""}${x.decidedByName ? `<small>Resolvida por ${esc(x.decidedByName)} em ${when(x.decidedAt)}${x.decision ? " — " + esc(x.decision) : ""}</small>` : ""}</div>
        <div class="ao-acts">${x.status === "open" ? `<button class="btn sm danger" data-act="admin-rep" data-id="${x.id}" data-do="delete">Apagar mensagem</button><button class="btn sm" data-act="admin-rep" data-id="${x.id}" data-do="dismiss">Sem problema</button>` : ""}${x.author && !x.authorBanned ? `<button class="btn sm" data-act="admin-user" data-uid="${x.author.id}">Ver conta</button>` : ""}</div></div>`).join("")
        : `<div class="empty">${ic("flag")}<p>${want === "open" ? "Nenhuma denúncia esperando. 🎉" : "Nada por aqui."}</p></div>`);
  } else if (tab === "team") {
    const r = await emit("admin:admins", {});
    if (r.error) { body.innerHTML = esc(r.error); return; }
    body.innerHTML = `<p class="hint" style="margin-top:0">${sup ? "Você é o <b>ADM Supremo</b>: só você nomeia ou tira ADMs, mexe no Sistema, baixa backups e desconecta todo mundo. Para nomear alguém, abra <b>Usuários e planos</b> e clique em <b>Tornar ADM</b>." : "A equipe que modera a Auryx Nexos. Só o ADM Supremo nomeia ou tira ADMs."}</p>` +
      r.admins.map(a => `<div class="adm-user">${avatar(a, 36)}<div class="who"><b>${esc(a.username)} ${a.supreme ? `<span class="supreme-tag">ADM Supremo</span>` : `<span class="ost st-rev">ADM</span>`}</b><small>${a.online ? "🟢 online agora" : "offline"}${a.env ? " · definido no Render (ADMIN_USERS)" : ""}</small></div><div class="ao-acts">${sup && !a.supreme && !a.env ? `<button class="btn sm danger" data-act="admin-adm-set" data-uid="${a.id}" data-on="0" data-name="${esc(a.username)}">Tirar ADM</button>` : ""}</div></div>`).join("") +
      `<h3 style="margin:18px 0 8px">Moderadores</h3><p class="hint" style="margin-top:0">Equipe de edição de vídeos, verificação de bugs, divulgação e backups (baixam e guardam no seu Drive) e ganham a etiqueta <span class="staff-tag mod">MOD</span>.</p>` +
      (sup ? `<form class="add-box" data-modadd style="max-width:340px;margin-bottom:10px"><input placeholder="Nome de usuário"><button class="btn primary">Tornar MOD</button></form>` : "") +
      ((r.mods || []).length ? r.mods.map(a => `<div class="adm-user">${avatar(a, 36)}<div class="who"><b>${esc(a.username)} <span class="staff-tag mod">MOD</span></b><small>${a.online ? "🟢 online agora" : "offline"}</small></div><div class="ao-acts">${sup ? `<button class="btn sm danger" data-act="admin-mod-set" data-uid="${a.id}" data-name="${esc(a.username)}">Tirar MOD</button>` : ""}</div></div>`).join("") : `<small class="hint">Nenhum Moderador ainda.</small>`);
  } else if (tab === "system") {
    const r = await emit("admin:settings", {});
    if (r.error) { body.innerHTML = esc(r.error); return; }
    const st = r.settings, mi = st.minApp || {};
    const linkRow = (tier, c, name) => `<label class="field"><span>${name}</span><input data-link="${tier}_${c}" placeholder="${esc(st.defaults[tier + "_" + c] || "sem link — usa a chave Pix")}" value="${esc(st.links[tier + "_" + c] || "")}"></label>`;
    body.innerHTML = `<div class="sys-grid">
      <div class="sys-card"><h3>🛠️ Acesso</h3>
        <div class="toggle-row"><span><b>Cadastros abertos</b><small>Desligue para ninguém novo criar conta</small></span><label class="switch"><input type="checkbox" data-sys="regOpen" ${st.regOpen !== false ? "checked" : ""}><i></i></label></div>
        <label class="field" style="margin-top:12px"><span>Modo manutenção (só a equipe entra)</span><input data-sys="maintenance" maxlength="300" placeholder="Vazio = desligado. Ex.: Voltamos às 22h!" value="${esc(st.maintenance || "")}"></label>
        <button class="btn primary" data-act="sys-save" data-part="access">Salvar acesso</button></div>
      <div class="sys-card"><h3>📲 Versão mínima do app</h3>
        <p class="hint">Apps de Android/PC mais antigos que isso recebem o aviso para atualizar e, passado o prazo, só entram baixando a versão nova. O site sempre usa a versão mais nova.</p>
        <div class="row-2"><label class="field"><span>Android</span><input data-min="android" placeholder="ex.: 3.0.0" value="${esc(mi.android || "")}"></label><label class="field"><span>PC (Windows)</span><input data-min="desktop" placeholder="ex.: 3.0.0" value="${esc(mi.desktop || "")}"></label></div>
        <label class="field"><span>Prazo para atualizar (minutos)</span><input data-min="grace" type="number" min="0" max="4320" value="${mi.since && mi.since > Date.now() ? Math.ceil((mi.since - Date.now()) / 60000) : 0}"></label>
        <small class="hint" style="display:block;margin:-6px 0 12px">${mi.android || mi.desktop ? (mi.since > Date.now() ? `Exigido a partir de ${new Date(mi.since).toLocaleString("pt-BR")}.` : "Já está sendo exigido.") : "Nenhuma versão mínima no momento."}</small>
        <div class="row-btns"><button class="btn primary" data-act="sys-save" data-part="min">Salvar versão</button><button class="btn ghost" data-act="sys-save" data-part="min-off">Não exigir</button></div></div>
      <div class="sys-card"><h3>💸 Pagamentos</h3>
        <label class="field"><span>Chave Pix (usada quando o plano não tem link)</span><input data-sys="pixKey" maxlength="140" placeholder="e-mail, telefone, CPF/CNPJ ou chave aleatória" value="${esc(st.pixKey || "")}"></label>
        <details><summary>Links de cobrança por plano</summary>${["plus", "pro", "max"].map(t => linkRow(t, "m", `${PLAN_NAME[t]} · mensal`) + linkRow(t, "q", `${PLAN_NAME[t]} · trimestral`)).join("")}</details>
        <button class="btn primary" data-act="sys-save" data-part="pay">Salvar pagamentos</button></div>
      ${admAds(st.ads || {})}
      <div class="sys-card danger-card"><h3>📢 Aviso fixado</h3>
        ${st.announce ? `<p><b>${esc(st.announce.title)}</b><br><small class="hint">por ${esc(st.announce.by || "?")} em ${new Date(st.announce.at).toLocaleString("pt-BR")} — aparece uma vez para cada pessoa ao entrar.</small></p><button class="btn" data-act="sys-ann-clear">Tirar o aviso fixado</button>` : `<p class="hint">Nenhum aviso fixado. Use <b>📢 Aviso geral</b> com a opção "fixar".</p>`}
        <h3 style="margin-top:20px">🔐 Desconexão geral</h3>
        <p class="hint">Encerra a sessão de <b>todas as contas em todos os aparelhos</b> (menos este). Todo mundo precisa entrar de novo.</p>
        <button class="btn danger" data-act="sys-logout-all">Desconectar todo mundo</button></div>
    </div>`;
  } else if (tab === "orders") {
    const r = await emit("order:list", { status: S.adminFilter });
    if (r.error) { body.innerHTML = `<p>${esc(r.error)}</p>`; return; }
    for (const o of r.orders) S.orders.set(o.id, o);
    const filters = [["open", "Abertas"], ["pending", "Pendentes"], ["review", "Em análise"], ["approved", "Aprovadas"], ["rejected", "Recusadas"], ["all", "Todas"]];
    body.innerHTML = `<div class="chips" style="margin-bottom:14px">${filters.map(([k, n]) => `<button class="chip${S.adminFilter === k ? " on" : ""}" data-act="admin-filter" data-f="${k}">${n}</button>`).join("")}</div>` +
      (r.orders.length ? r.orders.map(o => {
        const open = o.status === "pending" || o.status === "review";
        const rc = o.receipt;
        const recUrl = rc ? fileHref(rc) : "";
        return `<div class="adm-order"><div class="ao-user">${o.user ? avatar(o.user, 40) : ""}<div><b>${esc(o.user ? o.user.username : "?")}</b><small>${esc(o.userEmail || "sem e-mail")}</small></div></div>
          <div class="ao-plan"><b>${esc(o.plan)}</b><small>${fmtMoney(o.amount)}</small></div>
          <div class="ao-date"><small>${new Date(o.created).toLocaleString("pt-BR")}</small>${statusTag(o.status)}${o.decidedBy ? `<small>por <b>${esc(o.decidedBy)}</b>${o.reason ? ` — ${esc(o.reason)}` : ""}</small>` : ""}${o.note ? `<small class="ao-note">“${esc(o.note)}”</small>` : ""}</div>
          <div class="ao-acts">${rc ? (/^image\//.test(rc.t) ? `<button class="btn sm" data-act="receipt-view" data-src="${esc(recUrl)}">${ic("eye", "sm")}Comprovante</button>` : `<a class="btn sm" href="${esc(recUrl)}" target="_blank" rel="noopener">${ic("file", "sm")}Comprovante (PDF)</a>`) : ""}<button class="btn sm" data-act="open-ticket" data-id="${o.id}">${ic("message", "sm")}Atendimento</button>${open && o.status === "pending" ? `<button class="btn sm" data-act="order-review" data-id="${o.id}">Em análise</button>` : ""}${open ? `<button class="btn sm green" data-act="order-approve" data-id="${o.id}">Aprovar</button><button class="btn sm danger" data-act="order-reject" data-id="${o.id}">Recusar</button>` : ""}</div></div>`;
      }).join("") : `<div class="empty">${ic("receipt")}<p>Nenhuma solicitação aqui.</p></div>`);
  } else if (tab === "users") {
    body.innerHTML = `<form class="add-box" data-usearch style="margin-bottom:14px"><input placeholder="Buscar por nome ou e-mail (ou “premium”)" value="${esc(S.adminQ || "")}"><button class="btn primary">Buscar</button></form><div data-ulist></div>`;
    const list = body.querySelector("[data-ulist]");
    const r = await emit("admin:users", { q: S.adminQ || "" });
    if (r.error) { list.innerHTML = esc(r.error); return; }
    list.innerHTML = r.users.map(u => `<div class="adm-user">${avatar(u, 36)}<div class="who" data-act="admin-user" data-uid="${u.id}" role="button" tabindex="0" style="cursor:pointer" data-tip="Ver ficha completa"><b>${esc(u.username)}${u.admin ? ` <span class="ost st-rev">ADM</span>` : ""}</b><small>${esc(u.email || "sem e-mail")}${u.email && !u.emailVerified ? " (não confirmado)" : ""}</small></div><div>${u.plan ? `<span class="ost st-ok">${esc(PLAN_NAME[u.plan])}</span><small style="display:block;color:var(--muted)">${u.until > PLAN_FOREVER ? "permanente" : "até " + fmtDate(u.until)}</small>` : `<small style="color:var(--muted)">sem plano</small>`}</div><div class="ao-acts">${u.banned ? `<span class="ost st-bad" data-tip="${esc(u.banned.reason || "sem motivo")}">Suspensa</span>` : ""}${u.admin ? "" : `<button class="btn sm" data-act="admin-pass" data-uid="${u.id}" data-name="${esc(u.username)}">🔑 Senha</button>`}${sup && !u.admin && !u.banned ? `<button class="btn sm" data-act="admin-adm-set" data-uid="${u.id}" data-on="1" data-name="${esc(u.username)}">🛡️ Tornar ADM</button>` : ""}<button class="btn sm" data-act="admin-grant" data-uid="${u.id}" data-name="${esc(u.username)}">Dar plano</button>${u.plan ? `<button class="btn sm danger" data-act="admin-revoke" data-uid="${u.id}" data-name="${esc(u.username)}">Revogar</button>` : ""}${u.admin ? "" : u.banned ? `<button class="btn sm green" data-act="admin-unban" data-uid="${u.id}" data-name="${esc(u.username)}">Reativar conta</button>` : `<button class="btn sm danger" data-act="admin-ban" data-uid="${u.id}" data-name="${esc(u.username)}">Suspender</button>`}</div></div>`).join("") || `<p style="color:var(--muted)">Ninguém encontrado.</p>`;
  } else if (tab === "servers") {
    const f = S.adminSrvF || "active";
    body.innerHTML = `<div class="adm-games-head"><div class="chips"><button class="chip${f === "active" ? " on" : ""}" data-act="admin-srv-f" data-f="active">Ativos</button><button class="chip${f === "blocked" ? " on" : ""}" data-act="admin-srv-f" data-f="blocked">🔒 Bloqueados <b data-bcount></b></button></div><form class="add-box" data-ssearch style="flex:1;max-width:380px"><input placeholder="Buscar servidor ou dono" value="${esc(S.adminSrvQ || "")}"><button class="btn primary">Buscar</button></form></div><div data-slist><p style="color:var(--muted)">Carregando…</p></div>`;
    const r = await emit("admin:servers", { q: S.adminSrvQ || "", filter: f === "blocked" ? "blocked" : "active" });
    const list = body.querySelector("[data-slist]");
    if (!list) return;
    if (r.error) { list.innerHTML = esc(r.error); return; }
    body.querySelector("[data-bcount]").textContent = r.blocked ? `(${r.blocked})` : "";
    list.innerHTML = r.servers.length ? r.servers.map(x => `<div class="adm-user adm-srv${x.blocked ? " is-blocked" : ""}">${serverIcon(x)}<div class="who"><b>${esc(x.name)}${x.public ? ` <span class="ost st-rev">Público</span>` : ""}</b><small>Dono: <span class="ow">${esc(x.owner)}</span> · ${x.members} membro${x.members === 1 ? "" : "s"} (${x.online} online) · ${x.channels} canais · criado em ${fmtDate(x.created)}</small>${x.blocked ? `<small class="ao-note">🔒 Bloqueado por ${esc(x.blocked.by)} em ${fmtDate(x.blocked.at)}${x.blocked.reason ? " — " + esc(x.blocked.reason) : ""}</small>` : ""}</div><div class="ao-acts">${x.blocked ? `<button class="btn sm green" data-act="admin-srv-unblock" data-id="${x.id}">Desbloquear</button>` : `<button class="btn sm" data-act="admin-srv-block" data-id="${x.id}" data-name="${esc(x.name)}">🔒 Bloquear</button>`}<button class="btn sm danger" data-act="admin-srv-del" data-id="${x.id}" data-name="${esc(x.name)}">${ic("trash", "sm")}Excluir</button></div></div>`).join("")
      : `<div class="empty">${ic("grid")}<p>${f === "blocked" ? "Nenhum servidor bloqueado." : "Nenhum servidor encontrado."}</p></div>`;
  } else if (tab === "games") {
    if (!(await loadGames(true))) { body.innerHTML = `<p>Não deu para carregar os jogos.</p>`; return; }
    body.innerHTML = `<div class="adm-games-head"><p>Os jogos aparecem para todo mundo na aba <b>Jogos</b>. Só endereços <b>https://</b> são aceitos.</p><button class="btn primary" data-act="admin-game-edit">${ic("plus", "sm")}Adicionar jogo</button></div>` +
      (S.games.length ? S.games.map(g => `<div class="adm-user adm-game"><div class="ag-thumb">${gameCover(g)}</div><div class="who"><b>${esc(g.name)}</b><small>${esc(g.category || "sem categoria")} · ${esc(hostOf(g.url) || "jogo da Auryx")}${g.embed ? "" : " · abre em nova aba"}</small></div><div>${gameTag(g)}</div><div class="ao-acts"><button class="btn sm" data-act="admin-game-edit" data-id="${g.id}">${ic("edit", "sm")}Editar</button><button class="btn sm danger" data-act="admin-game-del" data-id="${g.id}">${ic("trash", "sm")}Remover</button></div></div>`).join("")
        : `<div class="empty">${ic("gamepad")}<p>Nenhum jogo no catálogo.</p></div>`);
  } else if (tab === "backup") {
    const r = await emit("admin:backups", {});
    if (r.error) { body.innerHTML = esc(r.error); return; }
    const when = t => new Date(t).toLocaleString("pt-BR");
    const mail = r.mail ? (r.mail.ok ? `<span class="ost st-ok">enviado</span> em ${when(r.mail.at)}` : `<span class="ost st-bad">não enviado</span> — ${esc(r.mail.error || "")}`) : "ainda não enviado";
    const drv = r.drive && r.drive.on ? (r.drive.last ? (r.drive.last.ok ? `<span class="ost st-ok">enviado</span> em ${when(r.drive.last.at)} (guarda as ${r.drive.keep} últimas; as antigas vão para a lixeira do Drive)` : `<span class="ost st-bad">falhou</span> — ${esc(r.drive.last.error || "")}`) : "ligado, aguardando o próximo backup") : "não configurado (veja GDRIVE_* no Render)";
    const encTxt = r.enc ? `<span class="ost st-ok">criptografado</span> (guarde a senha BACKUP_KEY fora do Render: sem ela o backup não abre)` : `<span class="ost st-bad">sem criptografia</span> — defina BACKUP_KEY no Render${r.blocked ? ". <b>Enquanto ela faltar, o envio por e-mail e Google Drive fica bloqueado</b>" : ""}`;
    const errTxt = r.lastError ? `<small style="display:block;margin-top:6px;color:var(--red)">Último erro (${when(r.lastError.at)}): ${esc(r.lastError.error)}</small>` : "";
    const why = b => (b.reason === "manual" ? "Feito na mão" : /^antes/.test(b.reason) ? "Antes de uma atualização (fica 30 dias)" : "Automático");
    body.innerHTML = `<div class="adm-games-head"><p>Uma cópia completa (contas, servidores, pedidos e <b>todas</b> as mensagens) é feita <b>todo dia</b> automaticamente e conferida depois de gravada. Ficam guardadas as <b>${r.keep} últimas</b>. Baixe e guarde no seu PC de vez em quando — se o banco sumir, é com ela que tudo volta (script <span class="kbd">scripts/restaurar-backup.js</span>). <small style="display:block;margin-top:6px;color:var(--muted)">Proteção: ${encTxt}.<br>Google Drive: ${drv}.<br>Cópia por e-mail para o dono: ${mail}. Imagens e vídeos enviados não entram no backup.</small>${errTxt}</p><button class="btn primary" data-act="admin-backup-now" ${r.running ? "disabled" : ""}>${ic("download", "sm")}Fazer backup agora</button></div>` +
      (r.list.length ? r.list.map(b => `<div class="adm-user"><span class="ag-ico">${ic("receipt")}</span><div class="who"><b>${when(b.at)}</b><small>${why(b)} · ${fmtSize(b.size)} · ${b.ok ? `<span class="ost st-ok">conferido</span>` : `<span class="ost st-pend">não conferido</span>`}${b.enc ? " · 🔒 criptografado" : ""}</small></div><div class="ao-acts">${sup || modOnly ? `<button class="btn sm" data-act="admin-backup-dl" data-id="${esc(b.id)}" data-enc="${b.enc ? 1 : 0}">${ic("download", "sm")}Baixar</button>` : ""}</div></div>`).join("")
        : `<div class="empty">${ic("receipt")}<p>Nenhum backup ainda. O primeiro é feito alguns minutos depois que o servidor liga — ou clique em <b>Fazer backup agora</b>.</p></div>`);
  } else {
    const r = await emit("admin:audit", { q: S.auditQ || "", action: S.auditA || "" });
    if (r.error) { body.innerHTML = esc(r.error); return; }
    const NAMES = { "order:approve": "Aprovou pedido", "order:reject": "Recusou pedido", "order:review": "Pôs em análise", "plan:grant": "Deu plano", "plan:revoke": "Revogou plano", "game:save": "Salvou jogo", "game:delete": "Removeu jogo", "server:block": "Bloqueou servidor de", "server:unblock": "Desbloqueou servidor de", "server:delete": "Excluiu servidor de", "user:ban": "Suspendeu", "user:unban": "Reativou", "broadcast": "Enviou aviso geral", "backup:now": "Fez backup do banco", "user:setpass": "Trocou a senha de", "user:logout": "Desconectou de tudo", "user:verify": "Confirmou o e-mail de", "admin:add": "Tornou ADM", "mod:add": "Tornou Moderador", "mod:remove": "Tirou o MOD de", "admin:remove": "Tirou o ADM de", "settings": "Mudou o sistema", "logout:all": "Desconectou todo mundo", "announce:clear": "Tirou o aviso fixado", "migration": "Atualização automática", "backup:fail": "Backup com problema", "report:remove": "Apagou mensagem denunciada de", "report:dismiss": "Arquivou denúncia contra" };
    const ACTS = [["", "Tudo"], ["order", "Pedidos"], ["plan", "Planos"], ["user", "Contas"], ["server", "Servidores"], ["admin", "Equipe"], ["settings", "Sistema"], ["broadcast", "Avisos"], ["game", "Jogos"]];
    body.innerHTML = `<div class="adm-games-head"><div class="chips">${ACTS.map(([k, n]) => `<button class="chip${(S.auditA || "") === k ? " on" : ""}" data-act="audit-a" data-a="${k}">${n}</button>`).join("")}</div><form class="add-box" data-asearch style="flex:1;max-width:340px"><input placeholder="Buscar por nome, motivo…" value="${esc(S.auditQ || "")}"><button class="btn primary">Buscar</button></form></div><small class="hint" style="display:block;margin:-4px 0 10px">${r.entries.length} de ${r.total} registros</small>` + (r.entries.length ? `<div class="audit">${r.entries.map(e => `<div class="au-row"><small>${new Date(e.at).toLocaleString("pt-BR")}</small><b>${esc(e.adminName)}</b><span>${esc(NAMES[e.action] || e.action)}</span><span>→ ${esc(e.targetName === "?" && e.details && e.details.game ? e.details.game : e.targetName)}</span><small>${esc([(e.details || {}).tier, e.details && e.details.days ? e.details.days + " dias" : "", e.details.amount ? fmtMoney(e.details.amount) : "", e.details.server ? "“" + e.details.server + "”" : "", e.details.reason].filter(Boolean).join(" · "))}</small></div>`).join("")}</div>` : `<div class="empty">${ic("shield")}<p>Nenhuma ação encontrada.</p></div>`);
  }
}
/* --- chamada privada (conversa ou grupo) --- */
const dmCallOn = cid => [...S.voice.values()].some(v => v.channelId === cid);
const dmCallTag = cid => dmCallOn(cid) ? `<span class="dm-call" data-tip="Em chamada">${ic("phone", "xs")}</span>` : "";
function callBtn(cid) {
  const inIt = V.channelId === cid, on = dmCallOn(cid);
  return `<button class="icon-btn call-btn${on ? " live" : ""}" data-act="dm-call" data-id="${cid}" data-tip="${inIt ? "Voltar para a chamada" : on ? "Entrar na chamada" : "Iniciar chamada de voz"}">${ic("phone")}</button>`;
}
function openDMCall(cid, join = true) {
  if (!S.dms.get(cid)) return;
  if (S.view === "chat" && S.channelId) S.drafts[S.channelId] = $("#input").value;
  S.serverId = null; S.channelId = cid;
  setView("stage");
  if (join && V.channelId !== cid) joinVoice(cid);
  renderRail(); renderSide(); renderTop(); renderMembers(); renderStage(); updateMini();
}
const RING = { el: null, cid: null, t: 0, snd: 0 };
function stopRing(cid) {
  if (cid && RING.cid !== cid) return;
  clearTimeout(RING.t); clearInterval(RING.snd);
  if (RING.el) RING.el.remove();
  RING.el = RING.cid = null;
}
function showRing({ channelId, from }) {
  if (V.channelId === channelId || !S.dms.get(channelId)) return;
  stopRing();
  const d = S.dms.get(channelId), u = user(from);
  const el = document.createElement("div");
  el.className = "ring";
  el.setAttribute("role", "alertdialog");
  el.innerHTML = `<div class="ring-av">${avatar(u, 72)}</div><b>${esc(u.username)}</b><small>${d.group ? `está ligando no grupo ${esc(groupTitle(d))}` : "está te ligando…"}</small>
    <div class="ring-acts"><button class="ring-btn no" data-ring="no" aria-label="Recusar">${ic("phoneOff")}</button><button class="ring-btn yes" data-ring="yes" aria-label="Atender">${ic("phone")}</button></div>`;
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-ring]");
    if (!b) return;
    stopRing();
    if (b.dataset.ring === "yes") openDMCall(channelId);
    else emit("call:decline", { channelId });
  });
  document.body.append(el);
  RING.el = el; RING.cid = channelId;
  const beep = () => { try { sfx("mention"); } catch {} if (navigator.vibrate) try { navigator.vibrate([200, 120, 200]); } catch {} };
  beep(); RING.snd = setInterval(beep, 2200);
  RING.t = setTimeout(() => stopRing(channelId), 45000);   // ninguém atendeu
  if (document.hidden) {   // app em segundo plano: aviso do sistema
    const t = `📞 ${u.username} está te ligando`;
    if (ANDROID && ANDROID.notify) { try { ANDROID.notify(t, "Toque para atender", "/?atender=" + encodeURIComponent(channelId)); } catch {} }
    else if ("Notification" in window && Notification.permission === "granted") { try { const n = new Notification(t, { body: "Clique para atender", tag: "call:" + channelId, requireInteraction: true }); n.onclick = () => { window.focus(); n.close(); stopRing(); openDMCall(channelId); }; } catch {} }
  }
}

/* --- ADM: servidores, contas e aviso geral --- */
function admReason(title, sub, label, btn, ph, run) {
  modal({
    title, sub,
    body: `<label class="field"><span>${label}</span><textarea data-r maxlength="300" placeholder="${ph}"></textarea></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>${btn}</button></div>`,
    onMount(m, close) {
      const go = m.querySelector("[data-go]");
      go.onclick = async () => { go.classList.add("loading"); const ok = await run(m.querySelector("[data-r]").value.trim()); go.classList.remove("loading"); if (ok) close(); };
    }
  });
}
const admRun = async (ev, data, msg) => { const r = await emit(ev, data); if (r.error) { toast(r.error, "error"); return false; } toast(msg, "ok"); renderAdmin(true); return true; };
function adminSrvBlock(id, name) {
  admReason("Bloquear servidor", esc(name), "Motivo (os membros vão ver)", "🔒 Bloquear", "Ex.: conteúdo proibido / golpe / spam",
    reason => admRun("admin:server:block", { serverId: id, reason }, "Servidor bloqueado. Ele está na pasta Bloqueados."));
}
function adminSrvDelete(id, name) {
  modal({
    title: "Excluir servidor", sub: esc(name),
    body: `<p style="color:var(--text-2)">Isso apaga <b>para sempre</b> o servidor, todos os canais e todas as mensagens. Não dá para desfazer. Se quiser só tirar do ar, use <b>Bloquear</b>.</p><label class="field"><span>Digite o nome do servidor para confirmar</span><input data-c placeholder="${esc(name)}" autocomplete="off"></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go disabled>Excluir para sempre</button></div>`,
    onMount(m, close) {
      const inp = m.querySelector("[data-c]"), go = m.querySelector("[data-go]");
      inp.oninput = () => { go.disabled = inp.value !== name; };
      go.onclick = async () => { if (await admRun("admin:server:delete", { serverId: id, confirm: inp.value }, "Servidor excluído.")) close(); };
    }
  });
}
function adminBan(uid, name) {
  admReason("Suspender conta", esc(name), "Motivo (a pessoa vai ver)", "Suspender", "Ex.: golpe / ofensas / spam",
    reason => admRun("admin:ban", { userId: uid, reason }, `Conta de ${name} suspensa.`));
}
/* ficha completa de um usuário (Painel ADM) */
async function adminUserCard(uid) {
  const r = await emit("admin:user", { userId: uid });
  if (r.error) { toast(r.error, "error"); return; }
  const u = r.user, ST = { pending: "Pendente", review: "Em análise", approved: "Aprovado", rejected: "Recusado", expired: "Expirado" };
  modal({
    title: esc(u.username), sub: `${u.admin ? "ADM · " : ""}conta criada em ${fmtDate(u.created)}`, cls: "wide",
    body: `<div class="uc-head">${avatar(u, 64, true)}<div><b>${esc(u.username)}</b><small>${esc(u.email || "sem e-mail")} ${u.email ? (u.emailVerified ? '<span class="ost st-ok">confirmado</span>' : '<span class="ost st-pend">não confirmado</span>') : ""}</small><small>${r.online ? '<span class="ost st-ok">online agora</span>' : "offline"} · ${r.friends} amigos · ${r.ai} mensagens com a Aury</small>${u.banned ? `<small><span class="ost st-bad">suspensa</span> ${esc(u.banned.reason || "")}</small>` : ""}</div></div>
      <div class="uc-grid">
        <div><span class="label">Plano</span><p>${u.plan ? `<b>${esc(PLAN_NAME[u.plan])}</b> ${u.planUntil > PLAN_FOREVER ? "permanente" : "até " + fmtDate(u.planUntil)}` : "Sem plano"}</p></div>
        <div><span class="label">Aparelhos conectados</span><p>${r.sessions.length ? r.sessions.map(x => `${esc(x.dev)} <small>(ativo ${fmtDate(x.last)})</small>`).join("<br>") : "nenhum"}</p></div>
        <div><span class="label">Servidores (${r.servers.length})</span><p>${r.servers.slice(0, 12).map(x => `${esc(x.name)}${x.owner ? " 👑" : ""} <small>${x.members} membros${x.blocked ? " · bloqueado" : ""}</small>`).join("<br>") || "nenhum"}</p></div>
        ${r.ads && r.ads.total ? `<div><span class="label">VIP por anúncio</span><p>${r.ads.total} ${r.ads.total === 1 ? "anúncio visto" : "anúncios vistos"}${r.ads.log.map(x => `<br>${x.h} h de VIP <small>${fmtDate(x.at)}</small>`).join("")}</p></div>` : ""}
        <div><span class="label">Pagamentos</span><p>${r.orders.map(o => `${esc(o.plan)} · ${fmtMoney(o.amount)} · ${ST[o.status] || o.status} <small>${fmtDate(o.created)}</small>`).join("<br>") || "nenhum"}</p></div>
      </div>
      <div class="modal-foot uc-acts">
        ${u.admin ? "" : `<button class="btn sm" data-uc="logout">${ic("logout", "sm")}Desconectar de tudo</button>`}
        ${u.email && !u.emailVerified ? `<button class="btn sm" data-uc="verify">${ic("check", "sm")}Confirmar e-mail</button>` : ""}
        ${u.admin ? "" : `<button class="btn sm" data-uc="pass">🔑 Senha</button><button class="btn sm" data-uc="rename">✏️ Nome</button><button class="btn sm" data-uc="grant">${ic("gem", "sm")}Dar plano</button>${u.banned ? `<button class="btn sm green" data-uc="unban">Reativar</button>` : `<button class="btn sm danger" data-uc="ban">Suspender</button>`}`}
      </div>`,
    onMount(m, close) {
      m.addEventListener("click", async e => {
        const b = e.target.closest("[data-uc]");
        if (!b) return;
        const k = b.dataset.uc;
        if (k === "logout") { if (!confirm(`Desconectar ${u.username} de todos os aparelhos?`)) return; const x = await emit("admin:user:logout", { userId: uid }); if (x.error) toast(x.error, "error"); else { toast(`${x.ended} aparelho(s) desconectado(s).`, "ok"); close(); } }
        if (k === "verify") { const x = await emit("admin:user:verify", { userId: uid }); if (x.error) toast(x.error, "error"); else { toast("E-mail confirmado.", "ok"); close(); renderAdmin(true); } }
        if (k === "pass") { close(); adminSetPass(uid, u.username); }
        if (k === "rename") { close(); renameDialog(u.username, uid); }
        if (k === "grant") { close(); const g = document.querySelector(`[data-act="admin-grant"][data-uid="${uid}"]`); if (g) g.click(); }
        if (k === "ban") { close(); adminBan(uid, u.username); }
        if (k === "unban") { close(); const x = await emit("admin:unban", { userId: uid }); if (x.error) toast(x.error, "error"); else { toast("Conta reativada.", "ok"); renderAdmin(true); } }
      });
    }
  });
}
// Trocar nome de usuário: sem uid = o próprio (1 vez a cada 7 dias); com uid = ADM trocando o de outra pessoa
function renameDialog(cur, uid) {
  modal({
    title: "✏️ Trocar nome de usuário", sub: esc(cur),
    body: `<p style="color:var(--text-2)">${uid ? "A pessoa passa a entrar com o nome novo. Avise ela." : "Você passa a entrar com o nome novo. Dá para trocar de novo depois de 7 dias."}</p><label class="field"><span>Novo nome (3 a 24: letras, números, _ . -)</span><input data-n type="text" maxlength="24" autocomplete="off" spellcheck="false" value="${esc(cur)}"></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Salvar nome</button></div>`,
    onMount(m, close) {
      const go = m.querySelector("[data-go]"), inp = m.querySelector("[data-n]");
      inp.focus(); inp.select();
      const run = async () => {
        go.classList.add("loading");
        const r = await emit(uid ? "admin:rename" : "profile:rename", uid ? { userId: uid, name: inp.value } : { name: inp.value });
        go.classList.remove("loading");
        if (r.error) { toast(r.error, "error"); return; }
        toast(`Nome trocado para ${r.username}. ✅`, "ok");
        close();
        if (uid && typeof renderAdmin === "function") renderAdmin(true);
      };
      go.onclick = run;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") run(); });
    }
  });
}
document.addEventListener("click", e => { if (e.target.closest("[data-rename-me]") && S.me) renameDialog(S.me.username); });
function adminSetPass(uid, name) {
  modal({
    title: "🔑 Alterar senha", sub: esc(name),
    body: `<p style="color:var(--text-2)">A pessoa vai sair de todos os aparelhos e precisará entrar com a nova senha. Avise ela qual é.</p><label class="field"><span>Nova senha (8+ caracteres, letras e números)</span><input data-p type="text" maxlength="128" autocomplete="off" spellcheck="false"></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Salvar senha</button></div>`,
    onMount(m, close) {
      const go = m.querySelector("[data-go]");
      go.onclick = async () => { go.classList.add("loading"); const ok = await admRun("admin:setpass", { userId: uid, password: m.querySelector("[data-p]").value }, `Senha de ${name} alterada.`); go.classList.remove("loading"); if (ok) close(); };
    }
  });
}
function adminBroadcast() {
  const sup = !!S.me.supreme;
  modal({
    title: "📢 Aviso geral", sub: sup ? "Para todo mundo — online agora, e também quem entrar depois se você fixar" : "Aparece na tela de todo mundo que está online agora",
    body: `<label class="field"><span>Título</span><input data-ti maxlength="80" placeholder="Aviso da equipe Auryx"></label>
      <label class="field"><span>Mensagem</span><textarea data-t maxlength="1500" rows="5" placeholder="Ex.: Manutenção hoje às 22h, o app pode cair por 5 minutos."></textarea></label>
      ${sup ? `<div class="toggle-row"><span><b>Fixar o aviso</b><small>Quem entrar depois também vê (uma vez por pessoa)</small></span><label class="switch"><input type="checkbox" data-keep><i></i></label></div>
      <div class="toggle-row"><span><b>Mandar notificação</b><small>Chega até com o app fechado, para quem ligou as notificações</small></span><label class="switch"><input type="checkbox" data-push><i></i></label></div>` : ""}
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Enviar para todos</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-go]").onclick = async () => {
        const r = await emit("admin:broadcast", { title: m.querySelector("[data-ti]").value.trim(), text: m.querySelector("[data-t]").value.trim(), keep: !!m.querySelector("[data-keep]")?.checked, push: !!m.querySelector("[data-push]")?.checked });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast(`Aviso enviado${r.push ? ` · ${r.push} notificações` : ""}.`, "ok");
      };
    }
  });
}
/* gráfico de linha pequeno (SVG) para o painel */
function sparkline(vals, color) {
  const w = 320, h = 64, max = Math.max(1, ...vals), n = vals.length;
  const pts = vals.map((v, i) => `${((i / Math.max(1, n - 1)) * w).toFixed(1)},${(h - 4 - (v / max) * (h - 10)).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="máximo ${max}"><polyline points="0,${h} ${pts} ${w},${h}" fill="${color}" fill-opacity=".12" stroke="none"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><small class="spark-meta">agora ${vals[n - 1]} · pico ${max}</small>`;
}
function showAnnounce({ id, title, text, by }) {
  try { sfx("mention"); } catch {}
  if (id && S.me) store.set("ann:" + S.me.id + ":" + id, 1);
  if (id && S.me) store.set("news", NEWS_ID);   // o aviso já traz as novidades
  modal({ title: esc(title || "📢 Aviso da equipe Auryx"), sub: by ? `por ${esc(by)}` : "", cls: "announce-modal",
    body: `<div class="ann-logo" data-logo></div><p class="ann-text">${esc(text)}</p><div class="modal-foot"><button class="btn primary" data-close>Entendi</button></div>`,
    onMount(m) { const l = m.querySelector("[data-logo]"); if (l) l.innerHTML = LOGO(); } });
}
/* limite de caracteres por mensagem (aumenta com o plano) */
const msgLimit = () => S.msgMax || 2000;      // 2000: versão local, sem servidor
function applyLimits(max) {
  if (max) S.msgMax = max;
  else if (S.me && S.me.msgMax) S.msgMax = S.me.msgMax;
  const inp = $("#input");
  if (inp && S.msgMax) inp.maxLength = S.msgMax;
}
/* app de Android/PC desatualizado: aviso (no prazo) e tela de bloqueio (depois do prazo) */
const appKindName = k => (k === "android" ? "Android" : "PC (Windows)");
function showOutdated(o) {
  if (!o || !o.url) return;
  const left = o.since ? Math.max(0, Math.ceil((o.since - Date.now()) / 60000)) : 0;
  modal({
    title: "📲 Atualize o app", sub: `Auryx Nexos para ${appKindName(o.kind)}`,
    body: `<p style="color:var(--text-2)">Saiu a versão nova do app (${esc(o.min)} ou mais nova). ${left ? `A versão que você usa para de funcionar em <b>${left} min</b>.` : ""} Baixe e instale por cima — suas conversas e servidores continuam todos lá.</p>
      <div class="modal-foot"><button class="btn ghost" data-close>Depois</button><a class="btn primary" href="${esc(o.url)}" target="_blank" rel="noopener">${ic("download", "sm")}Baixar a versão nova</a></div>`
  });
}
function showUpdateRequired(o) {
  hideBoot();
  $("#app").classList.add("hidden");
  $("#auth").classList.add("hidden");
  let el = $("#blockScreen");
  if (!el) { el = document.createElement("div"); el.id = "blockScreen"; el.className = "block-screen"; document.body.append(el); }
  el.innerHTML = `<div class="block-card"><div class="block-logo" data-logo>${LOGO()}</div><h1>Atualize a Auryx Nexos</h1>
    <p>O app mudou de nome e ganhou uma versão nova. Esta versão ${o.ver && o.ver !== "0" ? `(${esc(o.ver)}) ` : ""}do app para ${esc(appKindName(o.kind))} não é mais aceita.</p>
    <a class="btn primary big" href="${esc(o.url || "/site")}" target="_blank" rel="noopener">${ic("download", "sm")}Baixar o app novo</a>
    <small>Depois de instalar, abra o app e entre com seu usuário e senha. Também dá para usar pelo navegador: <a href="${esc(location.origin)}" target="_blank" rel="noopener">${esc(location.host)}</a></small></div>`;
}
function showMaintenance(text) {
  hideBoot();
  $("#app").classList.add("hidden");
  let el = $("#blockScreen");
  if (!el) { el = document.createElement("div"); el.id = "blockScreen"; el.className = "block-screen"; document.body.append(el); }
  el.innerHTML = `<div class="block-card"><div class="block-logo">${LOGO()}</div><h1>Em manutenção 🛠️</h1><p>${esc(text || "A Auryx Nexos está em manutenção. Volte daqui a pouco!")}</p><button class="btn primary" onclick="location.reload()">Tentar de novo</button></div>`;
}

/* aviso (uma vez por aparelho) para quem é administrador */
function adminWelcome() {
  store.set("admOk:" + S.me.id, true);
  modal({
    title: "🛡️ Você é administrador", sub: `Bem-vindo, ${esc(S.me.username)}!`,
    body: `<p style="color:var(--text-2)">Sua conta é <b>ADM da Auryx Nexos</b>. Você pode aprovar pagamentos Pix, dar ou revogar planos, cadastrar jogos e ver o histórico — tudo pelo <b>Painel ADM</b> (o escudo na barra da esquerda).</p>
      <div class="modal-foot"><button class="btn ghost" data-close>Depois</button><button class="btn primary" data-go>${ic("shield", "sm")}Abrir Painel ADM</button></div>`,
    onMount(m, close) { m.querySelector("[data-go]").onclick = () => { close(); goAdmin(); }; }
  });
  toast("Você é administrador do app 🛡️", "ok", 5000);
}
/* --- catálogo de jogos ---
   A lista vem do servidor (os ADMs cadastram pelo painel). O jogo abre num quadro isolado
   (sandbox, sem referer): ele não lê nada da Auryx — nem login, nem mensagens. */
const GP = { game: null, el: null, chip: null, loaded: false, t: 0 };
const GSTATUS = { on: ["Disponível", "st-ok"], soon: ["Em breve", "st-pend"], off: ["Indisponível", "st-bad"] };
const hostOf = u => { try { return new URL(u).host; } catch { return ""; } };
const gameTag = g => { const s = GSTATUS[g.status] || GSTATUS.on; return `<span class="ost ${s[1]}">${s[0]}</span>`; };
const gameCats = () => [...new Set((S.games || []).map(g => g.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
const gameById = id => (S.games || []).find(g => g.id === id);
async function loadGames(force) {
  if (S.games && !force) return true;
  if (LOCAL) { S.games = S.games || []; return true; }
  const r = await emit("games:list", {});
  if (r.error) { toast(r.error, "error"); return false; }
  S.games = r.games;
  return true;
}
/* ------------------------------------------------------------------ */
/* Aury — IA exclusiva dos assinantes VIP (e atendente do pagamento)   */
/* ------------------------------------------------------------------ */
const AURY = { id: "aury", username: "Aury (IA)", color: "#8b5cf6", avatar: "🤖", status: "online", about: "Assistente com inteligência artificial da Auryx Nexos.", created: 0, bot: true };
const AIS = { loaded: false, on: false, tier: "", limit: 0, limits: { plus: 60, pro: 200, max: 500 }, used: 0, msgs: [], pending: null, busy: false };
const AI_SUGGEST = ["Me dá ideias de nome para meu servidor de jogos", "Como transmito a tela do celular na call?", "Me ajuda a escrever as regras do meu servidor", "Me recomenda jogos para jogar com amigos"];
async function goAI() {
  setView("ai");
  S.serverId = null; S.channelId = null;
  store.set("last", { view: "ai" });
  if (!AIS.loaded) $("#aiView").innerHTML = `<div class="page"><div class="hero"><h1>${ic("sparkles", "lg")} Carregando a Aury…</h1></div></div>`;
  else renderAIView();
  renderAll(); updateMini();
  const r = await emit("ai:state", {});
  if (r.error) { toast(r.error, "error"); return; }
  Object.assign(AIS, { loaded: true, on: r.on, tier: r.tier, limit: r.limit, limits: r.limits || AIS.limits, used: r.used, msgs: r.msgs || [], busy: !!r.busy });
  if (S.view === "ai") { renderAIView(true); renderSide(); }
}
function aiBubble(m, last) {
  const mine = m.r === "u", done = !mine && m !== AIS.pending && m.t;
  const body = m.t ? renderText(m.t).html : `<span class="ai-dots"><i></i><i></i><i></i></span>`;
  // resposta pronta: copiar; a última (ou com erro / interrompida) pode ser gerada de novo
  const acts = done ? `<div class="ai-acts">${m.x ? `<small class="ai-cut">resposta interrompida</small>` : ""}${m.err ? "" : `<button type="button" class="btn ghost sm" data-ai-copy="${esc(m.id)}">${ic("copy", "xs")}Copiar</button>`}${last && !AIS.busy ? `<button type="button" class="btn ghost sm" data-ai-retry>${ic("refresh", "xs")}Tentar de novo</button>` : ""}</div>` : "";
  return `<div class="ai-msg${mine ? " me" : ""}${m.err ? " err" : ""}" data-id="${esc(m.id)}">${mine ? "" : `<span class="ai-av">🤖</span>`}<div class="ai-b">${body}${acts}</div></div>`;
}
function renderAIView(scroll) {
  const root = $("#aiView");
  if (!root) return;
  if (!AIS.tier) {
    root.innerHTML = `<div class="page ai-lock"><div class="ai-orb">🤖</div><h1>Conheça a <span class="grad">Aury</span></h1><p>Uma inteligência artificial só sua, para conversar sobre qualquer coisa: jogos, estudos, ideias, textos e dúvidas sobre o app. Responde na hora, em português.</p><ul><li>💠 <b>Plus</b> — ${AIS.limits.plus} mensagens por dia</li><li>💎 <b>Pro</b> — ${AIS.limits.pro} mensagens por dia</li><li>👑 <b>Max</b> — ${AIS.limits.max} mensagens por dia</li></ul><button class="btn primary big" style="width:auto;padding:0 28px" data-act="premium">${ic("gem", "sm")} Ver planos VIP</button><small>Exclusiva para assinantes do VIP.</small></div>`;
    return;
  }
  if (!root.querySelector(".ai-wrap")) {
    root.innerHTML = `<div class="ai-wrap"><div class="ai-list" id="aiList"></div><form class="ai-form" id="aiForm"><textarea id="aiInput" rows="1" maxlength="4000" placeholder="Mensagem para a Aury…"></textarea><button class="icon-btn send" aria-label="Enviar">${ic("send")}</button></form><div class="ai-foot" id="aiFoot"></div></div>`;
    const inp = $("#aiInput");
    inp.addEventListener("input", () => { inp.style.height = "auto"; inp.style.height = Math.min(inp.scrollHeight, 180) + "px"; });
    inp.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendAI(); } });
    $("#aiForm").onsubmit = e => { e.preventDefault(); if (AIS.busy) stopAI(); else sendAI(); };
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-ai-sug]");
      if (b) { inp.value = b.dataset.aiSug; sendAI(); return; }
      const cp = e.target.closest("[data-ai-copy]");
      if (cp) { const m = AIS.msgs.find(x => x.id === cp.dataset.aiCopy); if (m) navigator.clipboard.writeText(m.t).then(() => toast("Resposta copiada.", "ok"), () => toast("Não deu para copiar.", "error")); return; }
      if (e.target.closest("[data-ai-retry]")) retryAI();
    });
    scroll = true;
  }
  const list = $("#aiList");
  const msgs = AIS.pending ? [...AIS.msgs, AIS.pending] : AIS.msgs;
  list.innerHTML = (!AIS.on ? `<div class="hint" style="margin:12px auto;max-width:560px">⚠️ A Aury ainda não foi ligada pela equipe. Assim que for, ela aparece aqui.</div>` : "") +
    (msgs.length ? msgs.map((m, i) => aiBubble(m, i === msgs.length - 1)).join("") : `<div class="ai-hello"><div class="ai-orb">🤖</div><h2>Oi, ${esc(S.me.username)}! Eu sou a Aury.</h2><p>Sua IA exclusiva do VIP. Pergunte o que quiser 👇</p><div class="ai-sugs">${AI_SUGGEST.map(t => `<button type="button" class="ai-sug" data-ai-sug="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>`);
  $("#aiFoot").innerHTML = `<span>${AIS.used}/${AIS.limit} mensagens hoje · plano ${esc(PLAN_NAME[AIS.tier] || "")}</span><small>A Aury é uma IA e pode errar. Não envie senhas nem dados de pagamento.</small>`;
  // enquanto a Aury responde, o botão de enviar vira "Parar"
  const send = $("#aiForm .send");
  if (send) {
    send.disabled = !AIS.on;
    send.innerHTML = ic(AIS.busy ? "x" : "send");
    send.setAttribute("aria-label", AIS.busy ? "Parar resposta" : "Enviar");
    send.dataset.tip = AIS.busy ? "Parar resposta" : "";
  }
  if (scroll) list.scrollTop = list.scrollHeight;
}
async function stopAI() {
  const r = await emit("ai:stop", {});
  if (r.error) toast(r.error, "error");
}
async function retryAI() {
  if (AIS.busy) return;
  AIS.busy = true;
  const r = await emit("ai:retry", {});
  if (r.error) { AIS.busy = false; toast(r.error, "error", 6000); renderAIView(); return; }
  // tira a resposta antiga (ou o aviso de erro) e espera a nova
  const last = AIS.msgs[AIS.msgs.length - 1];
  if (last && last.r === "a" && (last.err || last.id === r.removed)) AIS.msgs.pop();
  AIS.pending = { id: r.replyId, r: "a", t: "" };
  renderAIView(true);
}
async function sendAI() {
  const inp = $("#aiInput");
  if (!inp) return;
  const text = inp.value.trim();
  if (!text || AIS.busy) return;
  AIS.busy = true;
  inp.value = ""; inp.style.height = "auto";
  const r = await emit("ai:send", { text });
  if (r.error) { AIS.busy = false; inp.value = text; toast(r.error, "error", 6000); renderAIView(); return; }
  // mensagem de erro anterior some (a pergunta nova recomeça a conversa)
  if (AIS.msgs.length && AIS.msgs[AIS.msgs.length - 1].err) AIS.msgs.pop();
  AIS.msgs.push(r.msg);
  AIS.pending = { id: r.replyId, r: "a", t: "" };
  renderAIView(true);
}
function aiAtBottom() { const l = $("#aiList"); return !l || l.scrollHeight - l.scrollTop - l.clientHeight < 80; }
// A resposta chega aos pedaços; o desenho acontece no máximo uma vez por quadro de tela
// (antes, cada pedaço refazia a formatação do texto inteiro na hora, travando celulares fracos).
let aiPaintRaf = 0;
function aiPaint() {
  aiPaintRaf = 0;
  const p = AIS.pending;
  if (!p || S.view !== "ai") return;
  const el = $(`#aiList [data-id="${CSS.escape(p.id)}"] .ai-b`), stick = aiAtBottom();
  if (el) el.innerHTML = p.t ? renderText(p.t).html : `<span class="ai-dots"><i></i><i></i><i></i></span>`; else renderAIView();
  if (stick) { const l = $("#aiList"); if (l) l.scrollTop = l.scrollHeight; }
}
function aiQueuePaint() { if (!aiPaintRaf) aiPaintRaf = requestAnimationFrame(aiPaint); }
function onAIDelta({ id, t }) {
  if (!AIS.pending || AIS.pending.id !== id || typeof t !== "string") return;
  AIS.pending.t = t;
  aiQueuePaint();
}
function onAIChunk({ id, n, d }) {
  if (!AIS.pending || AIS.pending.id !== id) return;
  // n = onde o pedaço começa; n menor que o texto atual = a IA recomeçou a resposta
  AIS.pending.t = AIS.pending.t.slice(0, Math.max(0, n | 0)) + String(d || "");
  aiQueuePaint();
}
function onAIDone({ msg, used }) {
  AIS.pending = null; AIS.busy = false;
  if (!AIS.msgs.some(m => m.id === msg.id)) AIS.msgs.push(msg);
  AIS.used = used;
  if (S.view === "ai") { const stick = aiAtBottom(); renderAIView(stick); }
  else toast("A Aury respondeu 🤖", "ok");
}
function onAIError({ id, error }) {
  if (AIS.pending && AIS.pending.id === id) AIS.pending = null;
  AIS.busy = false;
  AIS.msgs.push({ id, r: "a", t: error, err: true, ts: Date.now() });
  if (S.view === "ai") renderAIView(true);
}
async function clearAI() {
  if (!confirm("Apagar toda a conversa com a Aury?")) return;
  const r = await emit("ai:clear", {});
  if (r.error) { toast(r.error, "error"); return; }
  AIS.msgs = []; renderAIView(true);
}

async function goGames() {
  setView("games");
  S.serverId = null; S.channelId = null;
  store.set("last", { view: "games" });
  if (!S.games) $("#gamesView").innerHTML = `<div class="page"><div class="hero"><h1>${ic("gamepad", "lg")} Carregando jogos…</h1></div></div>`;
  else renderGamesView();
  renderAll(); updateMini();
  if (await loadGames(true) && S.view === "games") { renderGamesView(); renderSide(); }
}
function gameCover(g) {
  if (g.img) return `<img src="${esc(g.img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
  let h = 0;
  for (const ch of g.name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `<div class="gc-art" style="--h:${g.id === "bunker9" ? 4 : h}"><span>${ic("gamepad")}</span><b>${esc(g.name)}</b></div>`;
}
/* Recordes dos jogos próprios: o jogo roda isolado e pede para o app guardar. Só vale mensagem do jogo aberto. */
const bestOf = id => { const v = store.get("best:" + id, null); return Number.isFinite(v) ? v : null; };
window.addEventListener("message", e => {
  const d = e.data, fr = GP.el && GP.el.querySelector("iframe");
  if (!fr || e.source !== fr.contentWindow || !d || d.ax !== "jogo" || !GP.game.url.startsWith("/jogos/")) return;
  if (d.op === "gravar" && Number.isFinite(d.v)) store.set("best:" + GP.game.id, d.v);
  if (d.op === "ler") e.source.postMessage({ ax: "jogo", recorde: bestOf(GP.game.id) }, "*");
});
const PLAYERS = { on: "Online com amigos", 2: "1 ou 2 jogadores", 1: "1 jogador" };
function gameCard(g) {
  const can = g.status === "on", best = bestOf(g.id), ext = !g.url.startsWith("/jogos/");
  return `<article class="game-card${can ? "" : " off"}">
    <div class="gc-cover"${can ? ` data-act="game-play" data-id="${g.id}" role="button" tabindex="0" aria-label="Jogar ${esc(g.name)}"` : ""}>${gameCover(g)}${can ? `<span class="gc-play">${ic("play")}</span>` : `<span class="gc-flag">${gameTag(g)}</span>`}${best != null ? `<span class="gc-best">Recorde ${best}</span>` : ""}</div>
    <div class="gc-body"><div class="gc-top"><h3>${esc(g.name)}</h3>${can && ext ? `<button class="icon-btn" data-act="game-tab" data-id="${g.id}" data-tip="Abrir em nova aba">${ic("external", "sm")}</button>` : ""}</div>
      <small>${esc([PLAYERS[g.players], g.category].filter(Boolean).join(", "))}</small><p>${esc(g.desc || "")}</p></div></article>`;
}
const gameTile = g => `<button class="game-tile" type="button" data-act="game-play" data-id="${g.id}">${gameCover(g)}<b>${esc(g.name)}</b></button>`;
// Sem busca nem categoria: prateleiras. Com filtro: uma grade só.
function gamesGrid() {
  const q = (S.gameQ || "").trim().toLowerCase(), cat = S.gameCat || "", all = S.games || [];
  const grid = l => `<div class="game-grid">${l.map(gameCard).join("")}</div>`;
  if (q || cat) {
    const list = all.filter(g => (!cat || g.category === cat) && (!q || `${g.name} ${g.desc} ${g.category}`.toLowerCase().includes(q)));
    return list.length ? grid(list) : `<div class="empty">${ic("gamepad")}<p>Nenhum jogo encontrado. Tente outro nome ou veja todos.</p><button class="btn" data-act="games-cat" data-cat="">Ver todos os jogos</button></div>`;
  }
  if (!all.length) return `<div class="empty">${ic("gamepad")}<p>Nenhum jogo no catálogo ainda.</p></div>`;
  const on = all.filter(g => g.status === "on"), recent = store.get("lastGames", []).map(gameById).filter(g => g && g.status === "on");
  const duo = on.filter(g => g.players === "on" || g.players === "2"), solo = all.filter(g => !duo.includes(g));
  return (recent.length ? `<div class="section-title">Jogados por último</div><div class="tile-row">${recent.map(gameTile).join("")}</div>` : "")
    + (duo.length ? `<div class="section-title">Para jogar com alguém</div>${grid(duo)}` : "") + (solo.length ? `<div class="section-title">${duo.length ? "Para jogar sozinho" : "Todos os jogos"}</div>${grid(solo)}` : "");
}
function renderGamesView() {
  const root = $("#gamesView");
  if (!root || !S.games) return;
  const cat = S.gameCat || "", inCall = !!V.channelId, n = S.games.filter(g => g.status === "on").length;
  root.innerHTML = `<div class="page games">
    <header class="page-head"><div><h1>Jogos</h1><p>${n} ${n === 1 ? "jogo que abre" : "jogos que abrem"} na hora, sem instalar.${inCall ? " A call continua enquanto você joga." : ""}</p></div>
      <label class="games-search">${ic("search", "sm")}<input data-gq type="search" placeholder="Buscar jogo" value="${esc(S.gameQ || "")}" maxlength="40" aria-label="Buscar jogo"></label></header>
    <div class="chips games-chips">${["", ...gameCats()].map(c => `<button class="chip${cat === c ? " on" : ""}" data-act="games-cat" data-cat="${esc(c)}">${esc(c || "Todos")}</button>`).join("")}</div>
    <div data-ggrid>${gamesGrid()}</div>
  </div>`;
  const inp = root.querySelector("[data-gq]");
  inp.oninput = () => { S.gameQ = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { const g = root.querySelector("[data-ggrid]"); if (g) g.innerHTML = gamesGrid(); }, 150); };
}
function openGameTab(g) {
  if (!g) return;
  const w = window.open(g.url, "_blank", "noopener,noreferrer");
  if (!w && !DESKTOP && !ANDROID) location.href = g.url;
}
function playGame(id) {
  const g = gameById(id);
  if (!g || g.status !== "on") { toast("Esse jogo não está disponível agora.", "warn"); return; }
  if (!g.embed) { openGameTab(g); return; }
  if (GP.game && GP.game.id === id) { showGame(); return; }
  closeGame(true);
  GP.game = g; GP.loaded = false;
  store.set("lastGames", [id, ...store.get("lastGames", []).filter(x => x !== id)].slice(0, 6));
  const el = document.createElement("div");
  el.className = "game-player";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", g.name);
  el.innerHTML = `<div class="gp-bar"><div class="gp-title">${ic("gamepad", "sm")}<b>${esc(g.name)}</b><small data-gp-st>Carregando…</small></div>
    <div class="gp-acts"><button class="icon-btn" data-act="game-reload" data-tip="Recarregar">${ic("refresh")}</button><button class="icon-btn" data-act="game-full" data-tip="Tela cheia">${ic("maximize")}</button><button class="icon-btn" data-act="game-tab" data-id="${g.id}" data-tip="Abrir em nova aba">${ic("external")}</button><button class="icon-btn" data-act="game-min" data-tip="Minimizar (o jogo continua)">${ic("minimize")}</button><button class="icon-btn gp-x" data-act="game-close" data-tip="Fechar jogo">${ic("x")}</button></div></div>
    <div class="gp-stage"><div class="gp-wait"><span class="gp-spin"></span><p>Abrindo ${esc(g.name)}…</p><small data-gp-hint></small><button class="btn sm hidden" data-act="game-tab" data-id="${g.id}" data-gp-alt>${ic("external", "sm")}Abrir em nova aba</button></div></div>`;
  const fr = document.createElement("iframe");
  fr.title = g.name;
  const own = g.url.startsWith("/jogos/");
  fr.allow = "fullscreen; gamepad; autoplay; clipboard-write; screen-wake-lock";
  fr.allowFullscreen = true;
  fr.referrerPolicy = "no-referrer";
  // Jogo próprio roda no mesmo endereço do app: sem "allow-same-origin" ele fica isolado e não alcança a conta de ninguém
  fr.setAttribute("sandbox", own ? "allow-scripts allow-pointer-lock" : "allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads");
  fr.addEventListener("load", () => {
    GP.loaded = true; clearTimeout(GP.t);
    el.classList.add("ready");
    const st = el.querySelector("[data-gp-st]"); if (st) st.textContent = "";
    if (!el.classList.contains("min")) fr.focus();       // teclado já vai para o jogo
  });
  fr.src = g.url;
  el.querySelector(".gp-stage").append(fr);
  document.body.append(el);
  GP.el = el;
  clearTimeout(GP.t);
  GP.t = setTimeout(() => {   // o servidor do jogo pode estar "dormindo" (Render): avisa e oferece a nova aba
    if (GP.loaded || GP.el !== el) return;
    el.querySelector("[data-gp-hint]").textContent = "O servidor do jogo pode estar acordando — isso leva até 1 minuto. Se preferir, abra em uma nova aba.";
    el.querySelector("[data-gp-alt]").classList.remove("hidden");
  }, 12000);
  if (S.view === "games") { const gg = $("#gamesView [data-ggrid]"); if (gg) gg.innerHTML = gamesGrid(); renderSide(); }
}
function showGame() {
  if (!GP.el) return;
  GP.el.classList.remove("min");
  GP.chip && GP.chip.remove(); GP.chip = null;
}
function minimizeGame() {
  if (!GP.el) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  GP.el.classList.add("min");
  if (!GP.chip) {
    const c = document.createElement("button");
    c.className = "gp-chip";
    c.dataset.act = "game-resume";
    c.innerHTML = `${ic("gamepad", "sm")}<span>${esc(GP.game.name)}</span><small>Voltar</small>`;
    document.body.append(c);
    GP.chip = c;
  }
}
function closeGame(silent) {
  if (!GP.el) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  clearTimeout(GP.t);
  const fr = GP.el.querySelector("iframe");
  if (fr) fr.src = "about:blank";   // libera memória e a conexão do jogo
  GP.el.remove(); GP.chip && GP.chip.remove();
  GP.el = GP.chip = GP.game = null;
  if (!silent && S.view === "games") { const gg = $("#gamesView [data-ggrid]"); if (gg) gg.innerHTML = gamesGrid(); renderSide(); }
}
function askCloseGame() {
  if (!GP.game) return;
  modal({
    title: "Fechar o jogo?", sub: esc(GP.game.name),
    body: `<p style="color:var(--text-2)">Se você estiver no meio de uma partida, vai sair dela. Para continuar jogando depois, use <b>Minimizar</b>.</p><div class="modal-foot"><button class="btn ghost" data-min>Minimizar</button><button class="btn danger" data-go>Fechar jogo</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-go]").onclick = () => { close(); closeGame(); };
      m.querySelector("[data-min]").onclick = () => { close(); minimizeGame(); };
    }
  });
}
function gameFullscreen() {
  const st = GP.el && GP.el.querySelector(".gp-stage");
  if (!st) return;
  if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
  if (st.requestFullscreen) st.requestFullscreen().catch(() => GP.el.classList.toggle("full"));
  else GP.el.classList.toggle("full");
}
function adminGameEdit(id) {
  const g = id ? gameById(id) : null;
  const v = g || { name: "", url: "https://", category: "", desc: "", img: "", status: "on", embed: true, order: (S.games || []).length + 1 };
  modal({
    title: g ? "Editar jogo" : "Adicionar jogo", sub: g ? esc(g.name) : "Ele aparece para todo mundo na aba Jogos",
    body: `<label class="field"><span>Nome</span><input data-f="name" maxlength="60" value="${esc(v.name)}" placeholder="Ex.: Bunker 9"></label>
      <label class="field"><span>Endereço do jogo (https:// ou um jogo da Auryx)</span><input data-f="url" maxlength="400" value="${esc(v.url)}" inputmode="url" placeholder="https://meujogo.onrender.com"></label>
      <div class="form-2"><label class="field"><span>Categoria</span><input data-f="category" maxlength="30" value="${esc(v.category)}" placeholder="Ex.: Ação, Corrida" list="gameCatList"><datalist id="gameCatList">${gameCats().map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>
      <label class="field"><span>Ordem</span><input data-f="order" type="number" min="0" max="999" value="${+v.order || 0}"></label></div>
      <label class="field"><span>Descrição</span><textarea data-f="desc" maxlength="300" placeholder="Uma ou duas frases sobre o jogo">${esc(v.desc)}</textarea></label>
      <label class="field"><span>Imagem de capa (link https://, opcional)</span><input data-f="img" maxlength="400" value="${esc(v.img)}" placeholder="Deixe vazio para gerar uma capa automática"></label>
      <span class="label">Situação</span><div class="chips" style="margin:8px 0 14px">${Object.entries(GSTATUS).map(([k, s]) => `<label class="chip${v.status === k ? " on" : ""}"><input type="radio" name="gst" value="${k}" ${v.status === k ? "checked" : ""} hidden>${s[0]}</label>`).join("")}</div>
      <label class="radio-card${v.embed ? " on" : ""}"><span><b>Abrir dentro da Auryx</b><small>Desmarque se o site do jogo não deixar ser aberto dentro de outro site — aí ele abre em uma nova aba.</small></span><input type="checkbox" data-f="embed" ${v.embed ? "checked" : ""}></label>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>${g ? "Salvar" : "Adicionar"}</button></div>`,
    onMount(m, close) {
      m.addEventListener("change", e => {
        if (e.target.name === "gst") $$(".chips .chip", m).forEach(c => c.classList.toggle("on", c.querySelector("input").checked));
        if (e.target.dataset.f === "embed") e.target.closest(".radio-card").classList.toggle("on", e.target.checked);
      });
      const go = m.querySelector("[data-go]");
      go.onclick = async () => {
        const f = k => m.querySelector(`[data-f="${k}"]`);
        const game = { id: g ? g.id : undefined, name: f("name").value.trim(), url: f("url").value.trim(), category: f("category").value.trim(), desc: f("desc").value.trim(), img: f("img").value.trim(), order: +f("order").value, embed: f("embed").checked, status: m.querySelector('input[name="gst"]:checked').value };
        go.classList.add("loading");
        const r = await emit("games:save", { game });
        go.classList.remove("loading");
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast(g ? "Jogo atualizado." : "Jogo adicionado ao catálogo.", "ok");
        await loadGames(true); renderAdmin(true);
      };
    }
  });
}
function adminGameDel(id) {
  const g = gameById(id);
  if (!g) return;
  modal({
    title: "Remover jogo", sub: esc(g.name),
    body: `<p style="color:var(--text-2)">Ele some da aba Jogos para todo mundo. O jogo em si não é afetado — dá para adicionar de novo depois.</p><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>Remover</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-go]").onclick = async () => {
        const r = await emit("games:delete", { id });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Jogo removido do catálogo.", "ok");
        await loadGames(true); renderAdmin(true);
      };
    }
  });
}
function adminApprove(id) {
  const o = S.orders.get(id);
  if (!o) return;
  modal({
    title: "Aprovar pagamento", sub: `${esc(o.user ? o.user.username : "?")} · plano ${esc(o.plan)}`,
    body: `<div class="pay-amount">${fmtMoney(o.amount)}</div><p style="color:var(--text-2)">Abra o extrato da conta Nubank e confira se <b>exatamente esse valor</b> entrou, na data do pedido. Só aprove se o dinheiro realmente caiu.</p>
      <label class="radio-card"><span><b>Confirmo que conferi o extrato e o valor caiu na conta</b></span><input type="checkbox" data-ok></label>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn green" data-go disabled>Aprovar e liberar plano</button></div>`,
    onMount(m, close) {
      const go = m.querySelector("[data-go]");
      m.querySelector("[data-ok]").onchange = e => { go.disabled = !e.target.checked; e.target.closest(".radio-card").classList.toggle("on", e.target.checked); };
      go.onclick = async () => {
        go.classList.add("loading");
        const r = await emit("order:approve", { id, confirm: true });
        go.classList.remove("loading");
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Pedido aprovado e plano liberado.", "ok");
      };
    }
  });
}
function adminReject(id) {
  const o = S.orders.get(id);
  if (!o) return;
  modal({
    title: "Recusar pedido", sub: `${esc(o.user ? o.user.username : "?")} · plano ${esc(o.plan)} · ${fmtMoney(o.amount)}`,
    body: `<label class="field"><span>Motivo (o usuário vai ver)</span><textarea data-r maxlength="400" placeholder="Ex.: o valor não apareceu no extrato / comprovante ilegível / valor diferente"></textarea></label>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>Recusar pedido</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-go]").onclick = async () => {
        const reason = m.querySelector("[data-r]").value.trim();
        if (reason.length < 3) { toast("Escreva o motivo da recusa.", "warn"); return; }
        const r = await emit("order:reject", { id, reason });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Pedido recusado. O usuário foi avisado.", "ok");
      };
    }
  });
}
function adminGrant(uid, name) {
  modal({
    title: "Dar plano manualmente", sub: esc(name),
    body: `<span class="label">Plano</span><div class="chips" style="margin:8px 0 14px">${["plus", "pro", "max"].map((t, i) => `<label class="chip${i === 0 ? " on" : ""}"><input type="radio" name="gt" value="${t}" ${i === 0 ? "checked" : ""} hidden>${PLAN_NAME[t]}</label>`).join("")}</div>
      <label class="field"><span>Dias</span><input type="number" data-days min="1" max="366" value="30"></label>
      <p class="hint">Use para cortesias ou correções. Fica registrado no histórico com o seu nome.</p>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Dar plano</button></div>`,
    onMount(m, close) {
      m.addEventListener("change", e => { if (e.target.name === "gt") $$(".chip", m).forEach(c => c.classList.toggle("on", c.querySelector("input").checked)); });
      m.querySelector("[data-go]").onclick = async () => {
        const tier = m.querySelector('input[name="gt"]:checked').value, days = +m.querySelector("[data-days]").value;
        const r = await emit("admin:grant", { userId: uid, tier, days });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Plano liberado.", "ok"); renderAdmin(true);
      };
    }
  });
}
function adminRevoke(uid, name) {
  modal({
    title: "Revogar plano", sub: esc(name),
    body: `<label class="field"><span>Motivo (o usuário vai ver)</span><textarea data-r maxlength="300" placeholder="Ex.: estorno do Pix / pagamento contestado"></textarea></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>Revogar</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-go]").onclick = async () => {
        const r = await emit("admin:revoke", { userId: uid, reason: m.querySelector("[data-r]").value.trim() });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Plano revogado.", "ok"); renderAdmin(true);
      };
    }
  });
}

/* grupos de mensagem direta */
function groupModal(groupId) {
  const g = groupId ? S.dms.get(groupId) : null;
  const friends = [...S.friends].filter(([id, st]) => st === "friend" && !(g && g.members.includes(id))).map(([id]) => user(id)).sort((a, b) => a.username.localeCompare(b.username, "pt-BR"));
  const sel = new Set();
  modal({
    title: g ? "Adicionar ao grupo" : "Criar grupo", sub: g ? esc(groupTitle(g)) : "Converse com até 10 amigos de uma vez.",
    body: `${g ? "" : `<label class="field"><span>Nome do grupo (opcional)</span><input id="gName" maxlength="40" placeholder="Ex.: Squad do sábado"></label>`}
      <span class="label">Amigos — <span data-count>0</span> selecionados</span>
      <div class="pick-list">${friends.length ? friends.map(u => `<label class="pick">${avatar(u, 32, true)}<b>${esc(u.username)}</b><input type="checkbox" value="${u.id}"></label>`).join("") : `<p style="color:var(--muted)">${g ? "Todos os seus amigos já estão aqui." : "Adicione amigos primeiro em Início › Amigos."}</p>`}</div>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go ${friends.length ? "" : "disabled"}>${g ? "Adicionar" : "Criar grupo"}</button></div>`,
    onMount(m, close) {
      m.addEventListener("change", e => {
        if (e.target.type !== "checkbox") return;
        if (e.target.checked) sel.add(e.target.value); else sel.delete(e.target.value);
        if (sel.size > 9 - (g ? g.members.length - 1 : 0)) { e.target.checked = false; sel.delete(e.target.value); toast("Um grupo pode ter até 10 pessoas.", "warn"); }
        e.target.closest(".pick").classList.toggle("on", e.target.checked);
        m.querySelector("[data-count]").textContent = sel.size;
      });
      m.querySelector("[data-go]").onclick = async () => {
        if (!sel.size) { toast("Escolha pelo menos um amigo.", "warn"); return; }
        const r = g ? await emit("group:add", { id: g.id, userIds: [...sel] }) : await emit("group:create", { userIds: [...sel], name: m.querySelector("#gName").value });
        if (r.error) { toast(r.error, "error"); return; }
        close();
        if (!g) { setTimeout(() => openDM(r.id), 150); confetti(); }
      };
    }
  });
}
function groupMenu(id, at) {
  const g = S.dms.get(id);
  if (!g) return;
  menu(at, [
    { label: "Adicionar pessoas", icon: "userPlus", run: () => groupModal(id) },
    { label: "Mudar nome do grupo", icon: "edit", run: () => modal({ title: "Nome do grupo", body: `<label class="field"><span>Nome</span><input id="gn" maxlength="40" value="${esc(g.name || "")}"></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Salvar</button></div>`, onMount(m, close) { m.querySelector("[data-go]").onclick = async () => { const r = await emit("group:update", { id, name: m.querySelector("#gn").value }); if (r.error) toast(r.error, "error"); else close(); }; } }) },
    { label: "Mudar ícone", icon: "image", run: () => iconMenu(at instanceof Element ? at : document.body, v => emit("group:update", { id, icon: v }), true) },
    "-",
    { label: "Sair do grupo", icon: "logout", danger: true, run: async () => { if (await confirmBox({ title: "Sair do grupo", html: `Sair de <b>${esc(groupTitle(g))}</b>? Você só volta se alguém te adicionar.`, ok: "Sair" })) { const r = await emit("group:leave", { id }); if (r.error) toast(r.error, "error"); } } }
  ]);
}
async function addFriend(username) {
  const r = await emit("friend:request", { username });
  if (r.error) { toast(r.error, "error"); return false; }
  toast(r.state === "friend" ? "Vocês agora são amigos! 🎉" : `Pedido de amizade enviado para ${username}.`, "ok");
  return true;
}
function friendRow(u, state) {
  const v = S.voice.get(u.id);
  const sub = state === "in" ? "Pedido de amizade recebido" : state === "out" ? "Pedido enviado" : v ? `${ic("volume", "xs")} Em chamada` : u.game ? `${ic("gamepad", "xs")} Jogando <b>${esc(u.game.name)}</b>` : esc(u.about || STATUS[u.status]);
  const btns = state === "in"
    ? `<button class="round ok" data-act="friend-accept" data-uid="${u.id}" data-tip="Aceitar">${ic("check")}</button><button class="round bad" data-act="friend-remove" data-uid="${u.id}" data-tip="Recusar">${ic("x")}</button>`
    : state === "out" ? `<button class="round bad" data-act="friend-remove" data-uid="${u.id}" data-tip="Cancelar pedido">${ic("x")}</button>`
    : `<button class="round" data-act="dm-user" data-uid="${u.id}" data-tip="Mensagem">${ic("message")}</button><button class="round" data-act="friend-more" data-uid="${u.id}" data-tip="Mais">${ic("chevron")}</button>`;
  return `<div class="friend-row" data-uid="${u.id}">${avatar(u, 38, true, `data-act="profile" data-uid="${u.id}"`)}<div class="who"><b>${esc(u.username)}</b><small>${sub}</small></div><div class="acts">${btns}</div></div>`;
}
function renderFriends() {
  const root = $("#friendsView");
  if (!S.me) return;
  const tab = S.friendsTab;
  const all = [...S.friends].map(([id, st]) => ({ u: user(id), st })).sort((a, b) => a.u.username.localeCompare(b.u.username, "pt-BR"));
  const friends = all.filter(x => x.st === "friend");
  const pending = all.filter(x => x.st !== "friend");
  const inCount = pending.filter(x => x.st === "in").length;
  const tabs = [["online", "Online"], ["all", "Todos"], ["pending", `Pendentes${inCount ? ` <b class="badge">${inCount}</b>` : ""}`], ["add", "Adicionar amigo"]];
  let body = "";
  if (tab === "add") {
    body = `<div class="add-friend"><h2>Adicionar amigo</h2><p>Você pode adicionar amigos pelo nome de usuário da Auryx Nexos.</p>
      <form class="add-box" id="addFriendForm"><input id="addFriendInput" placeholder="Digite o nome de usuário" maxlength="24" autocomplete="off" spellcheck="false"><button class="btn primary">Enviar pedido</button></form></div>
      <div class="section-title">Sugestões dos seus servidores</div>` +
      ([...S.users.values()].filter(u => u.id !== S.me.id && !S.friends.has(u.id)).slice(0, 12).map(u => `<div class="friend-row">${avatar(u, 38, true, `data-act="profile" data-uid="${u.id}"`)}<div class="who"><b>${esc(u.username)}</b><small>${esc(u.about || STATUS[u.status])}</small></div><div class="acts"><button class="btn sm" data-act="add-friend" data-uid="${u.id}">${ic("userPlus", "sm")}Adicionar</button></div></div>`).join("") || `<p style="color:var(--muted)">Entre em servidores para ver sugestões.</p>`);
  } else {
    const list = tab === "online" ? friends.filter(x => x.u.status !== "offline") : tab === "all" ? friends : pending;
    const label = tab === "online" ? "Online" : tab === "all" ? "Todos os amigos" : "Pendentes";
    body = `<div class="section-title">${label} — ${list.length}</div>` + (list.length ? list.map(x => friendRow(x.u, x.st)).join("")
      : `<div class="empty">${ic(tab === "pending" ? "userCheck" : "users")}<p>${tab === "pending" ? "Nenhum pedido pendente." : tab === "online" ? "Nenhum amigo online agora." : "Você ainda não tem amigos aqui."}</p><button class="btn primary" data-act="friends-tab" data-tab="add">${ic("userPlus", "sm")}Adicionar amigo</button></div>`);
  }
  root.innerHTML = `<div class="page"><div class="tabs-row">${tabs.map(([k, n]) => `<button class="tab${k === tab ? " on" : ""}${k === "add" ? " add" : ""}" data-act="friends-tab" data-tab="${k}">${n}</button>`).join("")}<button class="btn sm" style="margin-left:auto" data-act="new-group">${ic("users", "sm")}Novo grupo</button></div>${body}</div>`;
  const form = $("#addFriendForm");
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const inp = $("#addFriendInput"), name = inp.value.trim();
    if (!name) return;
    if (await addFriend(name)) inp.value = "";
  };
}
function openServer(id) {
  const s = S.servers.get(id);
  if (!s) return;
  const last = store.get("lastChan", {})[id];
  const c = s.channels.find(x => x.id === last && x.type === "text") || s.channels.find(x => x.type === "text");
  if (c) openChannel(c.id);
}
function openChannel(cid, join = true) {
  if (isDm(cid) && V.channelId === cid) { openDMCall(cid, false); return; }
  if (isDm(cid) || isTicket(cid)) { openDM(cid); return; }
  const s = serverOf(cid), c = chan(cid);
  if (!s || !c) return;
  if (S.view === "chat" && S.channelId) S.drafts[S.channelId] = $("#input").value;
  S.serverId = s.id;
  S.channelId = c.id;
  store.set("last", { server: s.id });
  if (c.type === "text") {
    const lc = store.get("lastChan", {}); lc[s.id] = c.id; store.set("lastChan", lc);
    setView("chat");
    cancelReply(); cancelEdit();
    openText(c);
  } else {
    setView("stage");
    if (join && V.channelId !== c.id) joinVoice(c.id);
  }
  renderRail(); renderSide(); renderTop(); renderMembers(); renderStage(); updateMini();
}

/* ------------------------------------------------------------------ */
/* Mensagens                                                           */
/* ------------------------------------------------------------------ */
const box = () => $("#messages");
const atBottom = () => { const b = box(); return b.scrollHeight - b.scrollTop - b.clientHeight < 90; };
function scrollBottom(smooth) {
  const b = box();
  b.scrollTo({ top: b.scrollHeight, behavior: smooth && !S.settings.reduceMotion ? "smooth" : "auto" });
  $("#jumpBtn").classList.add("hidden");
  S.stick = true;
}
const msgNode = id => $("#msgList").querySelector(`.msg[data-id="${CSS.escape(id)}"]`);
function findMsg(id, cid = S.channelId) { const b = S.msgs.get(cid); return b ? b.list.find(m => m.id === id) : null; }

function openText(c) {
  const input = $("#input");
  input.placeholder = c.ticket ? "Escreva para a equipe…" : c.group ? `Mensagem para ${groupTitle(c)}` : c.dm ? `Mensagem para @${c.name}` : `Conversar em #${c.name}`;
  input.value = S.drafts[c.id] || "";
  autoGrow();
  S.newMarker = isUnread(c) && S.lastRead[c.id] ? { cid: c.id, ts: S.lastRead[c.id] } : null;
  const b = S.msgs.get(c.id);
  if (b && b.loaded) { renderMessages(true); markRead(c.id); }
  else {
    $("#msgList").innerHTML = Array.from({ length: 6 }, (_, i) => `<div class="skeleton"><i style="width:40px;height:40px;border-radius:50%;flex:none"></i><div style="flex:1;display:grid;gap:8px"><i style="width:${90 + (i * 37) % 80}px;height:12px"></i><i style="width:${40 + (i * 23) % 50}%;height:12px"></i></div></div>`).join("");
    loadHistory(c.id);
  }
  renderTyping();
  renderTray();
  if (!matchMedia("(pointer: coarse)").matches) input.focus({ preventScroll: true });
}

async function loadHistory(cid, older = false) {
  let b = S.msgs.get(cid);
  if (!b) S.msgs.set(cid, (b = { list: [], more: true, loaded: false, loading: false }));
  if (b.loading || (older && !b.more)) return;
  b.loading = true;
  const first = b.list.find(m => !m.pending);
  const r = await emit("history", { channelId: cid, before: older && first ? first.id : undefined });
  b.loading = false;
  if (r.error) { toast(r.error, "error"); return; }
  if (older) b.list = [...r.messages, ...b.list];
  else { const ids = new Set(r.messages.map(m => m.id)); b.list = [...r.messages, ...b.list.filter(m => !ids.has(m.id))]; }
  b.more = r.more;
  b.loaded = true;
  if (S.channelId !== cid || S.view !== "chat") return;
  if (older) {
    const el = box(), h = el.scrollHeight, top = el.scrollTop;
    renderMessages(false);
    el.scrollTop = el.scrollHeight - h + top;
  } else {
    renderMessages(true);
    markRead(cid);
  }
}

function msgHTML(m, prev, isNew) {
  if (m.sys) {
    const u = user(m.a);
    return `<div class="msg sys${isNew ? " new" : ""}" data-id="${m.id}">${ic("arrowRight")}<span><b data-act="profile" data-uid="${u.id}" style="color:${esc(u.color)}">${esc(u.username)}</b> ${m.sys === "gname" && m.t ? `mudou o nome do grupo para <b>${esc(m.t)}</b>.` : m.sys === "oreject" && m.t ? `recusou o pedido. Motivo: <b>${esc(m.t)}</b>` : m.sys === "oapprove" && m.t ? `aprovou o pagamento e liberou o plano <b>${esc(m.t)}</b>! 🎉` : SYS[m.sys] || ""}<time title="${esc(fmtFull(m.ts))}">${fmtStamp(m.ts)}</time></span></div>`;
  }
  const u = user(m.a), s = srv(), mine = S.me && m.a === S.me.id;
  const cont = prev && !prev.sys && prev.a === m.a && !m.re && m.ts - prev.ts < 420000 && sameDay(prev.ts, m.ts);
  const { html, images, jumbo } = renderText(m.t);
  const cls = ["msg", cont && "cont", isNew && "new", m.pending && "pending", m.failed && "failed", mentionsMe(m) && "mention", u.plan && "vip vip-" + u.plan].filter(Boolean).join(" ");
  let h = `<div class="${cls}" data-id="${esc(m.id)}">`;
  if (m.re) {
    const ru = user(m.re.a);
    h += `<div class="msg-reply" data-act="jump-to" data-ref="${esc(m.re.id)}">${avatar(ru, 16)}<b style="color:${esc(ru.color)}">@${esc(ru.username)}</b><span>${esc((m.re.t || "📎 Anexo").replace(/\n/g, " "))}</span></div>`;
  }
  h += cont ? `<time class="msg-side-time" title="${esc(fmtFull(m.ts))}">${fmtTime(m.ts)}</time>` : avatar(u, 40, false, `data-act="profile" data-uid="${esc(u.id)}"`);
  h += `<div class="msg-body">`;
  if (!cont) {
    h += `<div class="msg-head"><span class="msg-author" data-act="profile" data-uid="${esc(u.id)}" style="color:${esc((s && roleColor(s, u.id)) || u.color)}">${nameHTML(u)}</span>${u.plan ? `<span class="plan-chip" data-tip="Assinante ${esc(PLAN_NAME[u.plan])}">${{ plus: "💠", pro: "💎", max: "👑" }[u.plan]}</span>` : ""}${staffTag(u)}${s ? userRoles(s, u.id).slice(0, 1).map(r => `<span class="msg-role" style="--rc:${esc(r.color)}">${r.icon ? esc(r.icon) + " " : ""}${esc(r.name)}</span>`).join("") : ""}${s && s.ownerId === u.id ? `<span class="owner-tag" data-tip="Dono do servidor">${ic("crown")}</span>` : ""}<time title="${esc(fmtFull(m.ts))}">${fmtStamp(m.ts)}</time></div>`;
  }
  h += `<div class="msg-text${jumbo ? " jumbo" : ""}">${html}${m.e ? `<span class="edited" title="${esc(fmtFull(m.e))}">(editado)</span>` : ""}</div>`;
  h += filesHTML(m);
  h += images.map(src => `<img class="msg-img" src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-act="lightbox">`).join("");
  if (m.r && Object.keys(m.r).length) {
    h += `<div class="reactions">${Object.entries(m.r).map(([e, ids]) => `<button class="react${ids.includes(S.me.id) ? " on" : ""}" data-act="react-toggle" data-emoji="${esc(e)}" data-tip="${esc(ids.slice(0, 10).map(id => user(id).username).join(", ") + (ids.length > 10 ? "…" : ""))}"><span>${esc(e)}</span><b>${ids.length}</b></button>`).join("")}<button class="react add" data-act="react" data-tip="Adicionar reação">${ic("smile")}</button></div>`;
  }
  h += `</div>`;
  if (!m.pending && !m.failed) {
    h += `<div class="msg-actions">${QUICK.map(e => `<button class="quick" data-act="quick-react" data-emoji="${e}" data-tip="Reagir com ${e}">${e}</button>`).join("")}<button data-act="react" data-tip="Adicionar reação">${ic("smile")}</button><button data-act="reply" data-tip="Responder">${ic("reply")}</button>${mine ? `<button data-act="edit" data-tip="Editar">${ic("edit")}</button>` : `<button data-act="copy" data-tip="Copiar texto">${ic("copy")}</button>`}${mine || canDo(s, "messages") ? `<button class="danger" data-act="delete" data-tip="Apagar (Shift = sem confirmar)">${ic("trash")}</button>` : ""}</div>`;
  }
  return h + "</div>";
}

function renderMessages(toBottom) {
  const c = chan();
  if (!c) return;
  const b = S.msgs.get(c.id), list = b ? b.list : [];
  let h = "";
  if (b && !b.more && c.ticket) h += `<div class="chan-intro"><div class="big">${ic("gem")}</div><h2>Atendimento — pedido ${esc(c.order.plan)}</h2><p>Conversa privada entre ${S.me.admin && c.order.user ? `<b>${esc(c.order.user.username)}</b>` : "você"} e a equipe ADM. O plano só é liberado depois que a equipe confere que o Pix caiu na conta.</p></div>`;
  else if (b && !b.more && c.group) h += `<div class="chan-intro">${groupAvatar(c, 76)}<h2 style="margin-top:12px">${esc(groupTitle(c))}</h2><p>Bem-vindos ao começo do grupo. Só quem está aqui vê estas mensagens.</p></div>`;
  else if (b && !b.more && c.dm) { const u = user(c.userId); h += `<div class="chan-intro">${avatar(u, 76)}<h2 style="margin-top:12px">${esc(u.username)}</h2><p>Este é o começo da sua conversa privada com <b>@${esc(u.username)}</b>. Só vocês dois veem estas mensagens.</p></div>`; }
  else if (b && !b.more) h += `<div class="chan-intro"><div class="big">${ic("hash")}</div><h2>Bem-vindo(a) a #${esc(c.name)}!</h2><p>Este é o começo do canal #${esc(c.name)}.${c.topic ? " " + esc(c.topic) : ""}</p></div>`;
  else if (b && b.more) h += `<div class="skeleton"><i style="width:40px;height:40px;border-radius:50%;flex:none"></i><div style="flex:1;display:grid;gap:8px"><i style="width:120px;height:12px"></i><i style="width:60%;height:12px"></i></div></div>`;
  let prev = null, marked = false;
  const nm = S.newMarker && S.newMarker.cid === c.id ? S.newMarker.ts : 0;
  for (const m of list) {
    if (!prev || !sameDay(prev.ts, m.ts)) h += `<div class="day">${fmtDay(m.ts)}</div>`;
    if (nm && !marked && m.ts > nm && m.a !== S.me.id) { h += `<div class="new-line"><span>NOVO</span></div>`; marked = true; }
    h += msgHTML(m, prev);
    prev = m;
  }
  $("#msgList").innerHTML = h;
  if (toBottom) {
    const line = $("#msgList .new-line");
    if (line && line.offsetTop < box().scrollHeight - box().clientHeight) { line.scrollIntoView({ block: "center" }); S.stick = atBottom(); }
    else scrollBottom(false);
  }
}
function rerenderMsg(m, domId = m.id) {
  const node = msgNode(domId), b = S.msgs.get(S.channelId);
  if (!node || !b) return;
  const i = b.list.indexOf(m);
  node.outerHTML = msgHTML(m, i > 0 ? b.list[i - 1] : null);
}
function appendMsg(m) {
  const b = S.msgs.get(S.channelId);
  const i = b.list.indexOf(m), prev = i > 0 ? b.list[i - 1] : null;
  const stick = atBottom();
  $("#msgList").insertAdjacentHTML("beforeend", (!prev || !sameDay(prev.ts, m.ts) ? `<div class="day">${fmtDay(m.ts)}</div>` : "") + msgHTML(m, prev, true));
  if (stick || (S.me && m.a === S.me.id)) scrollBottom(true);
  else $("#jumpBtn").classList.remove("hidden");
}

function markRead(cid) {
  const c = chan(cid);
  if (!c) return;
  const ts = c.last ? c.last.ts : 0;
  if (S.lastRead[cid] === ts && !S.mentions.has(cid)) return;
  S.lastRead[cid] = ts;
  S.mentions.delete(cid);
  persistRead();
  schedule("rail", "side", "title");
}
const persistRead = debounce(() => { store.set("lastRead", S.lastRead); store.set("mentions", Object.fromEntries(S.mentions)); }, 800);
function maybeRead() {
  if (S.view === "chat" && S.channelId && document.hasFocus() && atBottom()) markRead(S.channelId);
}

/* ---------- anexos (enviar arquivos) ---------- */
const fmtSize = n => (n < 1024 ? n + " B" : n < 1048576 ? Math.round(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB");
S.uploads = [];
function fileHref(f) { return `/f/${f.id}/${encodeURIComponent(f.n).replace(/%20/g, "+")}`; }
function filesHTML(m) {
  if (!m.f || !m.f.length) return "";
  return `<div class="atts">${m.f.map(f => {
    const url = esc(fileHref(f));
    if (/^image\/(png|jpeg|gif|webp|avif)$/.test(f.t)) return `<img class="msg-img" src="${url}" alt="${esc(f.n)}" loading="lazy" decoding="async" data-act="lightbox">`;
    if (/^video\/(mp4|webm|ogg)$/.test(f.t)) return `<video class="msg-video" src="${url}" controls preload="metadata" playsinline></video>`;
    if (/^audio\//.test(f.t)) return `<div class="att-audio">${ic("music")}<div><b>${esc(f.n)}</b><audio src="${url}" controls preload="none"></audio></div></div>`;
    return `<a class="att-file" href="${url}" download="${esc(f.n)}">${ic("file", "lg")}<span><b>${esc(f.n)}</b><small>${fmtSize(f.s)}</small></span>${ic("download")}</a>`;
  }).join("")}</div>`;
}
function addFiles(list) {
  if (LOCAL) { toast("Enviar arquivos funciona na versão online da Auryx Nexos.", "warn"); return; }
  if (S.view !== "chat" || !S.channelId) return;
  for (const f of [...list]) {
    if (S.uploads.filter(u => u.cid === S.channelId).length >= 10) { toast("No máximo 10 arquivos por mensagem.", "warn"); break; }
    const maxMb = [8, 15, 25, 50][myRank()];
    if (f.size > maxMb * 1024 * 1024) { toast(`"${f.name}" passa de ${maxMb} MB.${myRank() < 3 ? " Os planos Premium aumentam esse limite." : ""}`, "warn"); continue; }
    const up = { key: Math.random().toString(36).slice(2), file: f, name: f.name || "imagem.png", size: f.size, type: f.type || "application/octet-stream", progress: 0, cid: S.channelId };
    if (/^image\//.test(up.type)) up.preview = URL.createObjectURL(f);
    S.uploads.push(up);
    startUpload(up);
  }
  renderTray();
  $("#input").focus();
}
/* Comprime fotos antes de enviar (WebP, até 1920 px). GIF, vídeo e arquivos pequenos vão como estão. */
async function shrinkImage(file) {
  try {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 350 * 1024 || !window.createImageBitmap) return file;
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    let blob = await new Promise(r => c.toBlob(r, "image/webp", 0.82));
    if (!blob || blob.type !== "image/webp") blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.84));
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? ".webp" : ".jpg";
    return new File([blob], (file.name || "imagem").replace(/\.[^.]*$/, "") + ext, { type: blob.type });
  } catch { return file; }
}
async function startUpload(up) {
  const small = await shrinkImage(up.file);
  if (small !== up.file) { up.file = small; up.name = small.name; up.type = small.type; up.size = small.size; }
  const xhr = new XMLHttpRequest();
  up.xhr = xhr;
  xhr.open("POST", "/api/upload");
  xhr.setRequestHeader("authorization", "Bearer " + S.token);
  xhr.setRequestHeader("x-file-name", encodeURIComponent(up.name));
  xhr.setRequestHeader("content-type", up.type);
  xhr.upload.onprogress = e => { if (e.lengthComputable) { up.progress = e.loaded / e.total; updTrayItem(up); } };
  xhr.onload = () => {
    let j = {};
    try { j = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status === 200 && j.id) { up.id = j.id; up.progress = 1; }
    else { up.error = j.error || "Falha no envio"; toast(up.error, "error"); }
    renderTray();
  };
  xhr.onerror = () => { up.error = "Falha na conexão"; renderTray(); };
  xhr.send(up.file);
}
function renderTray() {
  const tray = $("#uploadTray");
  const list = S.uploads.filter(u => u.cid === S.channelId);
  tray.classList.toggle("hidden", !list.length);
  tray.innerHTML = list.map(u => `<div class="up${u.error ? " err" : ""}${u.id ? " done" : ""}" data-key="${u.key}">${u.preview ? `<img src="${u.preview}" alt="">` : `<span class="up-ic">${ic("file")}</span>`}<div class="up-info"><b>${esc(u.name)}</b><small>${u.error ? esc(u.error) : u.id ? fmtSize(u.size) : "Enviando… " + Math.round(u.progress * 100) + "%"}</small><i style="transform:scaleX(${u.progress})"></i></div><button type="button" class="icon-btn" data-act="up-remove" data-key="${u.key}" data-tip="Remover">${ic("x", "sm")}</button></div>`).join("");
}
function updTrayItem(up) {
  const el = $(`#uploadTray [data-key="${up.key}"]`);
  if (!el) return;
  el.querySelector("small").textContent = "Enviando… " + Math.round(up.progress * 100) + "%";
  el.querySelector("i").style.transform = `scaleX(${up.progress})`;
}
function removeUpload(key) {
  const i = S.uploads.findIndex(u => u.key === key);
  if (i < 0) return;
  const u = S.uploads[i];
  try { if (u.xhr && u.xhr.readyState !== 4) u.xhr.abort(); } catch {}
  if (u.preview) setTimeout(() => URL.revokeObjectURL(u.preview), 5000);
  S.uploads.splice(i, 1);
  renderTray();
}

async function sendMessage() {
  const input = $("#input"), text = input.value.trim(), cid = S.channelId;
  const ups = S.uploads.filter(u => u.cid === cid && !u.error);
  if ((!text && !ups.length) || !cid) return;
  if (ups.some(u => !u.id)) { toast("Espere os arquivos terminarem de enviar.", "warn"); return; }
  const max = msgLimit();
  if (text.length > max) { toast(`Mensagem muito longa (máximo de ${max.toLocaleString("pt-BR")} caracteres).`, "warn"); return; }
  const b = S.msgs.get(cid);
  if (!b || !b.loaded) return;
  const nonce = Math.random().toString(36).slice(2, 12);
  const re = S.replyTo;
  const m = { id: "tmp-" + nonce, a: S.me.id, t: text, ts: Date.now(), nonce, pending: true };
  if (ups.length) { m.f = ups.map(u => ({ id: u.id, n: u.name, t: u.type, s: u.size })); for (const u of ups) removeUpload(u.key); }
  const fileIds = ups.map(u => u.id);
  if (re) m.re = { id: re.id, a: re.a, t: re.t.slice(0, 140) };
  input.value = ""; S.drafts[cid] = ""; autoGrow(); cancelReply(); closeMention();
  if (S.newMarker) { S.newMarker = null; $("#msgList .new-line")?.remove(); }
  b.list.push(m);
  appendMsg(m);
  // Conexão caiu no meio do envio: tenta de novo com o MESMO nonce (o servidor reconhece e não duplica)
  const payload = { channelId: cid, text, replyTo: re ? re.id : undefined, nonce, files: fileIds };
  let r = await emit("send", payload);
  for (let i = 0; i < 3 && r.error && NET_ERRORS.has(r.error); i++) {
    await waitOnline(20000);
    r = await emit("send", payload);
  }
  if (!r.error && r.id && m.pending) {
    // o servidor já tinha a mensagem (aviso perdido durante a queda): troca a provisória pela verdadeira
    const i = b.list.indexOf(m);
    if (i >= 0) { const real = { ...m, id: r.id }; delete real.pending; delete real.nonce; b.list[i] = real; if (S.channelId === cid) rerenderMsg(real, m.id); }
  }
  if (r.error) {
    const i = b.list.indexOf(m);
    if (i >= 0) b.list.splice(i, 1);
    msgNode(m.id)?.remove();
    if (!input.value && S.channelId === cid) { input.value = text; autoGrow(); }
    toast(r.error, "error");
  }
}

function startEdit(id) {
  const m = findMsg(id);
  if (!m || m.a !== S.me.id || m.pending || m.sys) return;
  cancelEdit();
  const node = msgNode(id), t = node && node.querySelector(".msg-text");
  if (!t) return;
  S.editing = id;
  t.classList.add("hidden");
  t.insertAdjacentHTML("afterend", `<div class="edit-box"><textarea maxlength="${msgLimit()}">${esc(m.t)}</textarea><small>Esc para <a data-act="edit-cancel">cancelar</a> • Enter para <a data-act="edit-save">salvar</a></small></div>`);
  const ta = node.querySelector(".edit-box textarea");
  grow(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  ta.addEventListener("input", () => grow(ta));
  ta.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelEdit(); $("#input").focus(); }
    else if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveEdit(); }
  });
}
function cancelEdit() {
  if (!S.editing) return;
  const node = msgNode(S.editing);
  S.editing = null;
  if (node) { node.querySelector(".edit-box")?.remove(); node.querySelector(".msg-text")?.classList.remove("hidden"); }
}
async function saveEdit() {
  const id = S.editing, node = msgNode(id), ta = node && node.querySelector(".edit-box textarea");
  if (!ta) return;
  const text = ta.value.trim();
  cancelEdit();
  if (!text) { deleteMsg(id); return; }
  const r = await emit("edit", { channelId: S.channelId, id, text });
  if (r.error) toast(r.error, "error");
}
async function deleteMsg(id, skipConfirm) {
  const m = findMsg(id);
  if (!m) return;
  if (!skipConfirm) {
    const ok = await confirmBox({ title: "Apagar mensagem", html: `Tem certeza de que quer apagar esta mensagem?<div style="margin-top:12px;padding:10px 12px;border-radius:8px;background:var(--bg-1);max-height:160px;overflow:auto;white-space:pre-wrap">${esc(m.t)}</div><small style="display:block;margin-top:10px;color:var(--muted)">Dica: segure Shift ao clicar na lixeira para apagar sem confirmar.</small>`, ok: "Apagar" });
    if (!ok) return;
  }
  const r = await emit("delete", { channelId: S.channelId, id });
  if (r.error) toast(r.error, "error");
}
function startReply(id) {
  const m = findMsg(id);
  if (!m || m.pending || m.sys) return;
  S.replyTo = m;
  const u = user(m.a), bar = $("#replyBar");
  bar.innerHTML = `${ic("reply", "sm")}<span>Respondendo a <b style="color:${esc(u.color)}">${esc(u.username)}</b></span><button class="icon-btn" type="button" data-act="reply-cancel" data-tip="Cancelar (Esc)">${ic("x", "sm")}</button>`;
  bar.classList.remove("hidden");
  $("#input").focus();
}
function cancelReply() { S.replyTo = null; $("#replyBar").classList.add("hidden"); }
function react(id, emoji) { emit("react", { channelId: S.channelId, id, emoji }).then(r => r.error && toast(r.error, "error")); }

/* digitação e menções */
function autoGrow() { grow($("#input")); }
function grow(ta) { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, innerHeight * 0.4) + "px"; }
let lastTypingSent = 0, typingTimer = null;
function onTyping({ channelId, userId }) {
  if (!S.me || userId === S.me.id) return;
  let m = S.typing.get(channelId);
  if (!m) S.typing.set(channelId, (m = new Map()));
  m.set(userId, Date.now() + 6000);
  if (channelId === S.channelId) renderTyping();
  if (!typingTimer) typingTimer = setInterval(() => {
    const now = Date.now();
    for (const [cid, mm] of S.typing) { for (const [u, t] of mm) if (t < now) mm.delete(u); if (!mm.size) S.typing.delete(cid); }
    renderTyping();
    if (!S.typing.size) { clearInterval(typingTimer); typingTimer = null; }
  }, 1000);
}
function removeTyping(cid, uid) { const m = S.typing.get(cid); if (m && m.delete(uid) && cid === S.channelId) renderTyping(); }
function renderTyping() {
  const el = $("#typing");
  const m = S.typing.get(S.channelId);
  const names = m ? [...m.keys()].map(id => user(id).username) : [];
  if (!names.length) { el.innerHTML = ""; return; }
  const txt = names.length === 1 ? `<b>${esc(names[0])}</b> está digitando…` : names.length <= 3 ? `<b>${names.map(esc).join("</b>, <b>")}</b> estão digitando…` : "Várias pessoas estão digitando…";
  el.innerHTML = `<span class="dots"><i></i><i></i><i></i></span><span>${txt}</span>`;
}
function computeMention() {
  const ta = $("#input"), s = srv(), c = chan();
  const before = ta.value.slice(0, ta.selectionStart);
  const m = before.match(/(^|\s)@([\p{L}\p{N}_.-]{0,24})$/u);
  const members = s ? s.members : c && c.group ? c.members : c && c.dm ? [S.me.id, c.userId] : null;
  if (!m || !members) { closeMention(); return; }
  const q = m[2].toLowerCase();
  const list = members.map(user).filter(u => u.username.toLowerCase().startsWith(q))
    .sort((a, b) => (a.status === "offline") - (b.status === "offline") || a.username.localeCompare(b.username)).slice(0, 8);
  if (!list.length) { closeMention(); return; }
  S.mention = { start: ta.selectionStart - m[2].length - 1, end: ta.selectionStart, list, i: 0 };
  drawMention();
}
function drawMention() {
  const st = S.mention, pop = $("#mentionPop");
  pop.innerHTML = `<span class="label">Membros — Tab ou Enter para escolher</span>` + st.list.map((u, i) => `<button type="button" class="${i === st.i ? "on" : ""}" data-act="mention-pick" data-i="${i}">${avatar(u, 24, true)}<b>${esc(u.username)}</b><small>${STATUS[u.status]}</small></button>`).join("");
  pop.classList.remove("hidden");
}
function closeMention() { S.mention = null; $("#mentionPop").classList.add("hidden"); }
function pickMention(i) {
  const st = S.mention;
  if (!st) return;
  const u = st.list[i], ta = $("#input");
  ta.value = ta.value.slice(0, st.start) + "@" + u.username + " " + ta.value.slice(st.end);
  const p = st.start + u.username.length + 2;
  ta.setSelectionRange(p, p);
  closeMention(); ta.focus(); autoGrow();
}
function insertAtCaret(text) {
  const ta = $("#input"), a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
  ta.value = ta.value.slice(0, a) + text + ta.value.slice(b);
  ta.setSelectionRange(a + text.length, a + text.length);
  ta.focus(); autoGrow();
}

/* ------------------------------------------------------------------ */
/* Início e Explorar                                                   */
/* ------------------------------------------------------------------ */
function cardHTML(s, opt = {}) {
  const members = Array.isArray(s.members) ? s.members.length : s.members;
  const online = Array.isArray(s.members) ? s.members.filter(id => user(id).status !== "offline").length : s.online;
  return `<div class="scard" style="--c:${esc(s.color)}" data-act="${opt.act || "server"}" data-id="${esc(s.id)}" role="button" tabindex="0"><div class="sb"><div class="si">${serverIcon(s)}</div></div><div class="sc"><h3>${esc(s.name)}${s.public ? `<span data-tip="Servidor público" style="display:grid;color:var(--muted)">${ic("globe", "xs")}</span>` : ""}</h3><p>${esc(s.description || "Sem descrição ainda.")}</p><div class="meta"><span><i class="dot st-online"></i>${online} online</span><span><i class="dot st-offline"></i>${members} ${members === 1 ? "membro" : "membros"}</span>${opt.badge || ""}</div></div></div>`;
}
function renderHome() {
  if (!S.me) return;
  const hr = new Date().getHours();
  const greet = hr < 5 ? "Boa madrugada" : hr < 12 ? "Bom dia" : hr < 18 ? "Boa tarde" : "Boa noite";
  const servers = sortedServers();
  const byChan = new Map();
  for (const v of S.voice.values()) { if (!byChan.has(v.channelId)) byChan.set(v.channelId, []); byChan.get(v.channelId).push(v); }
  const live = [...byChan].map(([cid, list]) => {
    const c = chan(cid), s = serverOf(cid);
    if (!c || !s) return "";
    return `<div class="row" data-act="open-ch" data-id="${cid}" role="button" tabindex="0">${serverIcon(s)}<div style="min-width:0"><b>${esc(c.name)}</b><small style="display:block;color:var(--muted)">${esc(s.name)}${list.some(v => v.screen) ? ' · <b class="live-tag">AO VIVO</b>' : ""}</small></div><div class="faces">${list.slice(0, 5).map(v => avatar(user(v.userId), 30)).join("")}</div></div>`;
  }).join("");
  const pals = [...S.friends].filter(([, st]) => st === "friend").map(([id]) => user(id)).filter(u => u.status && u.status !== "offline");
  const games = (S.games || []).filter(g => g.status === "on").slice(0, 8);
  const calls = [...byChan.keys()].filter(cid => chan(cid) && serverOf(cid)).length;
  const now = [pals.length && `${pals.length} ${pals.length === 1 ? "amigo online" : "amigos online"}`, calls && `${calls} ${calls === 1 ? "call aberta" : "calls abertas"}`].filter(Boolean).join(" e ");
  $("#homeView").innerHTML = `<div class="page home">
    <header class="hero home-hero"><div><h1>${greet}, ${esc(S.me.username)}!</h1><p>${now ? `Agora: ${now}.` : "Tudo quieto por aqui. Chame alguém para uma call ou jogue enquanto espera."}</p></div>
      <div class="hero-acts"><button class="btn light" data-act="create-server">${ic("plus", "sm")}Criar servidor</button><button class="btn line" data-act="join-server">${ic("link", "sm")}Entrar com convite</button></div></header>
    ${live ? `<div class="section-title">Acontecendo agora</div><div class="vc-live">${live}</div>` : ""}
    ${pals.length ? `<div class="section-title">Amigos online</div><div class="pal-row">${pals.slice(0, 12).map(u => `<button type="button" class="pal" data-act="dm-user" data-uid="${u.id}" aria-label="Conversar com ${esc(u.username)}">${avatar(u, 52, true)}<span>${esc(u.username)}</span></button>`).join("")}</div>` : ""}
    ${games.length ? `<div class="section-title">Jogue agora<button class="link-btn" data-act="games">Ver todos</button></div><div class="tile-row">${games.map(gameTile).join("")}</div>` : ""}
    <div class="section-title">Seus servidores<button class="link-btn" data-act="discover">Explorar comunidades</button></div>
    ${servers.length ? `<div class="cards">${servers.map(s => cardHTML(s)).join("")}</div>` : `<div class="empty">${ic("users")}<p>Você ainda não está em nenhum servidor.<br>Crie um ou entre com um convite.</p></div>`}
    ${DESKTOP || isStandalone() ? "" : `<button class="app-strip" data-act="get-app">${ic("arrowDown")}<span><b>Baixe o app</b><small>Windows, Android e iPhone, com avisos de chamada</small></span></button>`}
  </div>`;
}
let discoverQ = "";
async function loadDiscover() {
  const root = $("#discoverView");
  if (!root.querySelector(".page")) {
    root.innerHTML = `<div class="page"><div class="hero"><h1>Encontre sua comunidade</h1><p>Servidores públicos para entrar e conversar.</p><label class="search">${ic("search")}<input id="discQ" placeholder="Buscar comunidades" autocomplete="off"></label></div><div class="section-title">Comunidades públicas</div><div class="cards" id="discGrid"></div></div>`;
    $("#discQ").addEventListener("input", debounce(e => { discoverQ = e.target.value; loadDiscover(); }, 300));
  }
  const grid = $("#discGrid");
  if (!grid.children.length) grid.innerHTML = Array.from({ length: 6 }, () => `<div class="scard"><div class="sb" style="--c:var(--bg-4)"></div><div class="sc skeleton" style="display:grid"><i style="width:60%;height:14px"></i><i style="width:90%;height:10px"></i></div></div>`).join("");
  const r = await emit("discover", { q: discoverQ });
  if (S.view !== "discover") return;
  if (r.error) { grid.innerHTML = `<div class="empty">${esc(r.error)}</div>`; return; }
  grid.innerHTML = r.servers.length
    ? r.servers.map(s => cardHTML(s, { act: s.joined ? "server" : "discover-join", badge: s.joined ? `<span style="margin-left:auto;color:var(--green);font-weight:600">✓ Membro</span>` : `<span style="margin-left:auto;color:var(--accent);font-weight:600">Entrar →</span>` })).join("")
    : `<div class="empty" style="grid-column:1/-1">${ic("compass")}<p>${discoverQ ? "Nada encontrado para essa busca." : "Nenhuma comunidade pública ainda."}<br>Que tal criar a primeira?</p><button class="btn primary" data-act="create-server">Criar servidor</button></div>`;
}

/* ------------------------------------------------------------------ */
/* Modo local: quando o arquivo é aberto sem servidor, tudo fica       */
/* salvo neste navegador (contas, servidores, canais e mensagens).     */
/* ------------------------------------------------------------------ */
const LOCAL = typeof io === "undefined";
let ldb = null;
function ldbLoad() { if (!ldb) ldb = Object.assign({ users: {}, servers: {}, invites: {}, messages: {} }, store.get("localdb", {})); return ldb; }
const ldbSave = debounce(() => store.set("localdb", ldb), 300);
const lid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
async function hashPw(pw, salt) {
  const data = new TextEncoder().encode(salt + ":" + pw);
  if (window.crypto && crypto.subtle) {
    const h = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 2166136261;
  for (const b of data) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h.toString(16);
}
async function localAuth(mode, username, password) {
  const db = ldbLoad();
  if (!/^[\p{L}\p{N}_.-]{3,24}$/u.test(username)) throw new Error("O usuário deve ter de 3 a 24 caracteres (letras, números, _ . -).");
  const found = Object.values(db.users).find(u => u.username.toLowerCase() === username.toLowerCase());
  if (mode === "register") {
    if (found) throw new Error("Esse nome de usuário já está em uso.");
    const salt = lid();
    const u = { id: lid(), username, color: pick(COLORS), avatar: "", about: "", status: "online", salt, hash: await hashPw(password, salt), created: Date.now() };
    db.users[u.id] = u;
    store.set("localdb", db);
    return "local:" + u.id;
  }
  if (!found || found.hash !== (await hashPw(password, found.salt))) throw new Error("Usuário ou senha incorretos.");
  return "local:" + found.id;
}
const L_TEMPLATES = {
  friends: [["boas-vindas", "text", "Diga oi para todo mundo! 👋"], ["geral", "text"], ["memes", "text"], ["fotos-e-clipes", "text"], ["Lounge", "voice"], ["Cinema", "voice"]],
  gaming: [["boas-vindas", "text", "Regras e avisos do clã"], ["geral", "text"], ["clipes", "text", "Mande suas melhores jogadas 🎮"], ["procurando-grupo", "text", "Ache gente para jogar"], ["Lobby", "voice"], ["Squad 1", "voice"], ["Squad 2", "voice"]],
  study: [["boas-vindas", "text"], ["geral", "text"], ["duvidas", "text", "Pergunte sem medo"], ["materiais", "text", "Links, resumos e arquivos"], ["Sala de estudos", "voice"], ["Foco total", "voice"]],
  community: [["avisos", "text", "Novidades da comunidade"], ["boas-vindas", "text"], ["geral", "text"], ["sugestoes", "text"], ["Palco", "voice"], ["Bate-papo", "voice"]]
};
function localSocket(token) {
  const db = ldbLoad();
  const uid = String(token || "").replace(/^local:/, "");
  const handlers = {};
  const fire = (ev, d) => (handlers[ev] || []).forEach(f => f(d));
  const fail = m => { throw new Error(m); };
  const sock = {
    id: "local-" + lid(), connected: true,
    on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return sock; },
    emit() {},
    disconnect() { sock.connected = false; },
    timeout() {
      return { emit: (ev, data, cb) => setTimeout(() => { let r; try { r = api(ev, data || {}) || { ok: true }; } catch (e) { r = { error: e.message }; } cb(null, r); }, 0) };
    }
  };
  const me = () => db.users[uid];
  if (!me()) { setTimeout(() => fire("connect_error", new Error("auth")), 0); return sock; }
  const pub = u => ({ id: u.id, username: u.username, color: u.color, avatar: u.avatar || "", about: u.about || "", status: u.id === uid ? (u.status === "invisible" ? "offline" : u.status || "online") : "offline", created: u.created });
  const chanView = c => { const l = db.messages[c.id]; const last = l && l.length ? l[l.length - 1] : null; return { id: c.id, name: c.name, type: c.type, topic: c.topic || "", last: last ? { id: last.id, ts: last.ts, a: last.a } : null }; };
  const meta = s => ({ id: s.id, name: s.name, icon: s.icon || "", color: s.color, description: s.description || "", public: !!s.public, ownerId: s.ownerId, created: s.created });
  const view = s => ({ ...meta(s), channels: s.channels.map(chanView), members: s.members.slice() });
  const mine = () => Object.values(db.servers).filter(s => s.members.includes(uid));
  const usersOf = list => { const m = new Map([[uid, pub(me())]]); for (const s of list) for (const id of s.members) if (db.users[id]) m.set(id, pub(db.users[id])); return [...m.values()]; };
  const getS = (id, owner) => { const s = db.servers[id]; if (!s || !s.members.includes(uid)) fail("Servidor não encontrado."); if (owner && s.ownerId !== uid) fail("Apenas o dono do servidor pode fazer isso."); return s; };
  const getC = (cid, type) => {
    const s = Object.values(db.servers).find(x => x.channels.some(c => c.id === cid));
    if (!s || !s.members.includes(uid)) fail("Canal não encontrado.");
    const c = s.channels.find(x => x.id === cid);
    if (type && c.type !== type) fail("Canal não encontrado.");
    return { s, c };
  };
  const findM = (cid, id) => { const { s, c } = getC(cid, "text"); const m = (db.messages[c.id] || []).find(x => x.id === id); if (!m || m.sys) fail("Mensagem não encontrada."); return { s, c, m }; };
  const txt = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const cleanName = (n, t) => (t === "voice" ? txt(n, 32) : txt(n, 32).toLowerCase().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}_-]/gu, ""));
  const pic = v => (typeof v === "string" ? (v.startsWith("data:image/") ? v.slice(0, 60000) : txt(v, 16)) : "");
  const sysJoin = s => {
    const ch = s.channels.find(c => c.type === "text");
    if (!ch) return;
    const m = { id: lid(), a: uid, t: "", ts: Date.now(), sys: "join" };
    (db.messages[ch.id] = db.messages[ch.id] || []).push(m);
    fire("msg", { channelId: ch.id, serverId: s.id, m });
  };
  const addMember = s => {
    if (s.members.includes(uid)) return;
    s.members.push(uid);
    fire("server:add", { server: view(s), users: usersOf([s]), voice: [] });
    sysJoin(s);
    ldbSave();
  };
  let vs = null;
  const vView = () => ({ sock: sock.id, userId: uid, serverId: vs.sid, channelId: vs.cid, muted: vs.muted, deaf: vs.deaf, screen: vs.screen, cam: vs.cam, at: vs.at });
  function api(ev, d) {
    switch (ev) {
      case "history": {
        const { c } = getC(d.channelId, "text");
        const list = db.messages[c.id] || [];
        let end = list.length;
        if (d.before) { const i = list.findIndex(m => m.id === d.before); if (i >= 0) end = i; }
        const start = Math.max(0, end - 50);
        return { messages: list.slice(start, end), more: start > 0 };
      }
      case "send": {
        const { s, c } = getC(d.channelId, "text");
        const t = txt(d.text, 2000);
        if (!t) fail("A mensagem está vazia.");
        const list = db.messages[c.id] || (db.messages[c.id] = []);
        const m = { id: lid(), a: uid, t, ts: Date.now() };
        if (d.replyTo) { const r = list.find(x => x.id === d.replyTo && !x.sys); if (r) m.re = { id: r.id, a: r.a, t: r.t.slice(0, 140) }; }
        list.push(m);
        if (list.length > 500) list.splice(0, list.length - 500);
        ldbSave();
        fire("msg", { channelId: c.id, serverId: s.id, m, nonce: d.nonce });
        return { id: m.id };
      }
      case "edit": {
        const { c, m } = findM(d.channelId, d.id);
        if (m.a !== uid) fail("Você só pode editar suas mensagens.");
        const t = txt(d.text, 2000);
        if (!t) fail("A mensagem está vazia.");
        m.t = t; m.e = Date.now();
        ldbSave();
        fire("msg:update", { channelId: c.id, m });
        return;
      }
      case "delete": {
        const { s, c, m } = findM(d.channelId, d.id);
        if (m.a !== uid && s.ownerId !== uid) fail("Sem permissão para apagar esta mensagem.");
        db.messages[c.id].splice(db.messages[c.id].indexOf(m), 1);
        ldbSave();
        fire("msg:delete", { channelId: c.id, id: m.id });
        return;
      }
      case "react": {
        const { c, m } = findM(d.channelId, d.id);
        const e = txt(d.emoji, 32);
        if (!e) fail("Reação inválida.");
        m.r = m.r || {};
        const ids = m.r[e] || [];
        m.r[e] = ids.includes(uid) ? ids.filter(x => x !== uid) : [...ids, uid];
        if (!m.r[e].length) delete m.r[e];
        if (!Object.keys(m.r).length) delete m.r;
        ldbSave();
        fire("msg:update", { channelId: c.id, m });
        return;
      }
      case "server:create": {
        const name = txt(d.name, 40);
        if (name.length < 2) fail("Dê ao servidor um nome com pelo menos 2 caracteres.");
        const tpl = L_TEMPLATES[d.template] || L_TEMPLATES.friends;
        const s = { id: lid(), name, icon: pic(d.icon), color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : pick(COLORS), description: txt(d.description, 200), public: !!d.isPublic, ownerId: uid, created: Date.now(), members: [uid],
          channels: tpl.map(([n, type, topic]) => ({ id: lid(), name: n, type, topic: topic || "" })) };
        db.servers[s.id] = s;
        ldbSave();
        fire("server:add", { server: view(s), users: [pub(me())], voice: [] });
        return { id: s.id };
      }
      case "server:update": {
        const s = getS(d.serverId, true);
        if (d.name !== undefined) { const n = txt(d.name, 40); if (n.length < 2) fail("Nome muito curto."); s.name = n; }
        if (d.icon !== undefined) s.icon = pic(d.icon);
        if (d.color && /^#[0-9a-f]{6}$/i.test(d.color)) s.color = d.color;
        if (d.description !== undefined) s.description = txt(d.description, 200);
        if (d.isPublic !== undefined) s.public = !!d.isPublic;
        ldbSave();
        fire("server:update", { server: meta(s) });
        return;
      }
      case "server:delete": {
        const s = getS(d.serverId, true);
        for (const c of s.channels) delete db.messages[c.id];
        for (const [k, v] of Object.entries(db.invites)) if (v.serverId === s.id) delete db.invites[k];
        delete db.servers[s.id];
        ldbSave();
        fire("server:remove", { serverId: s.id, reason: `O servidor "${s.name}" foi excluído.` });
        return;
      }
      case "server:leave": {
        const s = getS(d.serverId);
        if (s.ownerId === uid) fail("Você é o dono. Transfira ou exclua o servidor.");
        s.members = s.members.filter(x => x !== uid);
        ldbSave();
        fire("server:remove", { serverId: s.id });
        return;
      }
      case "server:kick": {
        const s = getS(d.serverId, true);
        if (d.userId === uid || !s.members.includes(d.userId)) fail("Membro inválido.");
        s.members = s.members.filter(x => x !== d.userId);
        ldbSave();
        fire("member:remove", { serverId: s.id, userId: d.userId });
        return;
      }
      case "server:transfer": {
        const s = getS(d.serverId, true);
        if (d.userId === uid || !s.members.includes(d.userId)) fail("Membro inválido.");
        s.ownerId = d.userId;
        ldbSave();
        fire("server:update", { server: meta(s) });
        return;
      }
      case "invite:create": {
        const s = getS(d.serverId);
        let code = Object.keys(db.invites).find(k => db.invites[k].serverId === s.id && db.invites[k].by === uid);
        if (!code) { code = Math.random().toString(36).slice(2, 10); db.invites[code] = { serverId: s.id, by: uid, created: Date.now(), uses: 0 }; ldbSave(); }
        return { code };
      }
      case "invite:info":
      case "invite:join": {
        const code = String(d.code || "").split(/[/?=#]/).filter(Boolean).pop() || "";
        const inv = db.invites[code.replace(/[^A-Za-z0-9]/g, "")];
        const s = inv && db.servers[inv.serverId];
        if (!s) fail("Convite inválido ou expirado.");
        if (ev === "invite:info") return { server: { ...meta(s), members: s.members.length, online: 1 }, inviter: db.users[inv.by] ? db.users[inv.by].username : null, joined: s.members.includes(uid) };
        addMember(s);
        return { serverId: s.id };
      }
      case "discover": {
        const q = txt(d.q, 40).toLowerCase();
        return { servers: Object.values(db.servers).filter(s => s.public && (!q || s.name.toLowerCase().includes(q))).map(s => ({ ...meta(s), members: s.members.length, online: s.members.includes(uid) ? 1 : 0, joined: s.members.includes(uid) })) };
      }
      case "discover:join": {
        const s = db.servers[d.serverId];
        if (!s || !s.public) fail("Servidor não encontrado.");
        addMember(s);
        return { serverId: s.id };
      }
      case "channel:create": {
        const s = getS(d.serverId, true);
        const type = d.type === "voice" ? "voice" : "text";
        const name = cleanName(d.name, type);
        if (!name) fail("Dê um nome ao canal.");
        const c = { id: lid(), name, type, topic: type === "text" ? txt(d.topic, 160) : "" };
        s.channels.push(c);
        ldbSave();
        fire("channel:add", { serverId: s.id, channel: chanView(c) });
        return { id: c.id };
      }
      case "channel:update": {
        const { s, c } = getC(d.channelId);
        if (s.ownerId !== uid) fail("Apenas o dono do servidor pode fazer isso.");
        if (d.name !== undefined) { const n = cleanName(d.name, c.type); if (!n) fail("Nome inválido."); c.name = n; }
        if (d.topic !== undefined && c.type === "text") c.topic = txt(d.topic, 160);
        ldbSave();
        fire("channel:update", { serverId: s.id, channel: chanView(c) });
        return;
      }
      case "channel:delete": {
        const { s, c } = getC(d.channelId);
        if (s.ownerId !== uid) fail("Apenas o dono do servidor pode fazer isso.");
        if (c.type === "text" && s.channels.filter(x => x.type === "text").length <= 1) fail("O servidor precisa de pelo menos um canal de texto.");
        s.channels = s.channels.filter(x => x.id !== c.id);
        delete db.messages[c.id];
        ldbSave();
        fire("channel:remove", { serverId: s.id, channelId: c.id });
        return;
      }
      case "channel:move": {
        const { s, c } = getC(d.channelId);
        if (s.ownerId !== uid) fail("Apenas o dono do servidor pode fazer isso.");
        const same = s.channels.filter(x => x.type === c.type), i = same.indexOf(c), j = i + (d.dir < 0 ? -1 : 1);
        if (j < 0 || j >= same.length) return;
        const a = s.channels.indexOf(c), b = s.channels.indexOf(same[j]);
        [s.channels[a], s.channels[b]] = [s.channels[b], s.channels[a]];
        ldbSave();
        fire("channels:order", { serverId: s.id, order: s.channels.map(x => x.id) });
        return;
      }
      case "profile:update": {
        const u = me();
        if (d.color && /^#[0-9a-f]{6}$/i.test(d.color)) u.color = d.color;
        if (d.avatar !== undefined) u.avatar = pic(d.avatar);
        if (d.about !== undefined) u.about = txt(d.about, 190);
        if (["online", "idle", "dnd", "invisible"].includes(d.status)) u.status = d.status;
        ldbSave();
        fire("user:update", { user: pub(u), statusPref: u.status });
        return;
      }
      case "voice:join": {
        const { s, c } = getC(d.channelId, "voice");
        if (vs) fire("voice:leave", { sock: sock.id, userId: uid, channelId: vs.cid, serverId: vs.sid });
        vs = { sid: s.id, cid: c.id, muted: !!d.muted, deaf: !!d.deaf, screen: null, cam: null, at: Date.now() };
        fire("voice:state", vView());
        return { peers: [], iceServers: [] };
      }
      case "voice:update": {
        if (!vs) return;
        for (const k of ["muted", "deaf", "screen", "cam"]) if (d[k] !== undefined) vs[k] = d[k] || (k === "muted" || k === "deaf" ? false : null);
        fire("voice:state", vView());
        return;
      }
      case "voice:leave": {
        if (vs) { fire("voice:leave", { sock: sock.id, userId: uid, channelId: vs.cid, serverId: vs.sid }); vs = null; }
        return;
      }
      case "friend:request": case "friend:accept": case "friend:remove": case "dm:open":
        fail("Amigos e mensagens privadas funcionam na versão online da Auryx Nexos.");
        return;
      default: return { ok: true };
    }
  }
  setTimeout(() => {
    fire("connect");
    const list = mine();
    fire("ready", { me: { ...pub(me()), statusPref: me().status || "online" }, servers: list.map(view), users: usersOf(list), voice: [], iceServers: [], limits: { voice: 12 } });
  }, 50);
  return sock;
}

/* ------------------------------------------------------------------ */
/* Socket                                                              */
/* ------------------------------------------------------------------ */
const NET_ERRORS = new Set(["Sem conexão com o servidor.", "O servidor demorou para responder."]);
// espera a conexão voltar (no máximo "ms")
function waitOnline(ms) {
  return new Promise(res => {
    const t0 = Date.now();
    const tick = () => (S.socket && S.socket.connected) || Date.now() - t0 > ms ? res() : setTimeout(tick, 300);
    tick();
  });
}
function emit(ev, data) {
  return new Promise(res => {
    if (!S.socket || !S.socket.connected) return res({ error: "Sem conexão com o servidor." });
    S.socket.timeout(12000).emit(ev, data || {}, (err, r) => res(err ? { error: "O servidor demorou para responder." } : r || {}));
  });
}
function connect() {
  const sock = LOCAL ? localSocket(S.token) : io({ auth: { token: S.token, v: 4 }, transports: ["websocket", "polling"], reconnectionDelayMax: 6000 });
  S.socket = sock;
  sock.on("connect_error", err => {
    if (err && err.message === "auth") { store.del("token"); S.token = null; sock.disconnect(); showAuth(Date.now() < Date.UTC(2027, 0, 15) ? "A Auryx Nexavória agora é Auryx Nexos! ✨ Por segurança, entre de novo." : "Sua sessão expirou. Entre novamente."); return; }
    if (err && err.message === "banned") { store.del("token"); S.token = null; sock.disconnect(); showAuth(`Sua conta foi suspensa pela equipe da Auryx.${err.data && err.data.reason ? " Motivo: " + err.data.reason : ""}`); return; }
    if (err && err.message === "verify") { sock.disconnect(); showAuth(); setAuthMode("verify", "Confirme seu e-mail para entrar. Digite o código que enviamos (ou peça outro)."); return; }
    // app de Android/PC antigo depois do prazo: só entra baixando a versão nova
    if (err && err.message === "update") { sock.disconnect(); showUpdateRequired(err.data || {}); return; }
    if (err && err.message === "maintenance") { sock.disconnect(); showMaintenance(err.data && err.data.text); return; }
    // abas ou aparelhos demais nesta conta: o servidor recusa as novas; tenta de novo sozinho quando alguma fechar
    if (err && err.message === "muitas") { toast("Sua conta está aberta em muitas abas ou aparelhos. Feche alguns para entrar aqui.", "warn", 9000); setTimeout(() => { if (S.socket === sock && !sock.connected) sock.connect(); }, 15000); }
    if (S.ready) $("#connBar").classList.remove("hidden");
  });
  sock.on("connect", () => { $("#connBar").classList.add("hidden"); sock.emit("vis", { hidden: document.hidden }); });
  sock.on("disconnect", reason => { if (reason !== "io client disconnect") $("#connBar").classList.remove("hidden"); });

  sock.on("ready", onReady);
  sock.on("presence", ({ userId, status }) => {
    const u = S.users.get(userId);
    if (!u) return;
    u.status = status;
    schedule("members", "side", "home");
  });
  sock.on("me:update", ({ me }) => {
    const wasAdmin = S.me && S.me.admin, wasMod = S.me && S.me.mod;
    S.me = { ...S.me, ...me };
    S.users.set(me.id, { ...S.users.get(me.id), ...me });
    applyAccent();
    applyLimits();
    $(".rail-item.admin").classList.toggle("hidden", !(S.me.admin || S.me.mod));
    if (S.me.mod && !wasMod) toast("Agora você é Moderador da Auryx Nexos 🛡️", "ok", 5000);
    if (!S.me.admin && !S.me.mod && S.view === "admin") goHome();
    if (S.me.admin && !wasAdmin) toast("Agora você faz parte da equipe ADM da Auryx Nexos 🛡️", "ok", 5000);
    schedule("user", "members", "side", "rail", "top", "home");
    if (S.view === "premium") renderPremium();
  });
  sock.on("announce:clear", () => {});
  sock.on("maintenance", ({ text }) => { S.ready = false; showMaintenance(text); });
  sock.on("order:update", ({ order }) => onOrderUpdate(order));
  sock.on("order:new", ({ order }) => { if (S.me && S.me.admin) { sfx("mention"); toast(`Novo pedido: ${order.user ? order.user.username : "?"} — plano ${order.plan}`, "info", 5000); } });
  sock.on("announce", showAnnounce);
  // equipe: denúncia nova e alertas do servidor aparecem na hora
  sock.on("report:new", () => { if (S.view === "admin" && S.adminTab === "reports") renderAdmin(true); else toast("🚩 Nova denúncia para analisar no Painel ADM.", "warn", 6000); });
  sock.on("admin:alert", ({ text }) => toast("⚠️ " + text, "error", 9000));
  sock.on("call:ring", showRing);
  sock.on("call:end", ({ channelId }) => stopRing(channelId));
  sock.on("call:declined", ({ userId }) => toast(`${user(userId).username} recusou a chamada. Você pode continuar esperando na call.`, "info", 4500));
  sock.on("banned", ({ reason }) => toast(`Sua conta foi suspensa pela equipe.${reason ? " Motivo: " + reason : ""}`, "error", 8000));
  sock.on("games:changed", async () => {
    if (S.view === "games") { if (await loadGames(true) && S.view === "games") { renderGamesView(); renderSide(); } }
    else S.games = null;
  });
  sock.on("plan:revoked", ({ reason }) => toast(`Seu plano foi removido pela equipe. Motivo: ${reason}`, "warn", 8000));
  sock.on("friend:update", ({ userId, state, user: u }) => {
    if (u) S.users.set(u.id, u);
    const prev = S.friends.get(userId);
    if (state) S.friends.set(userId, state); else S.friends.delete(userId);
    if (state === "in" && prev !== "in") { sfx("mention"); toast(`${user(userId).username} quer ser seu amigo!`, "info", 4500); }
    if (state === "friend" && prev === "out") toast(`${user(userId).username} aceitou seu pedido! 🎉`, "ok");
    schedule("rail", "side", "home", "top", "title");
  });
  sock.on("dm:add", ({ dm, user: u, users }) => {
    if (u) S.users.set(u.id, u);
    for (const x of users || []) if (!S.me || x.id !== S.me.id) S.users.set(x.id, x);
    const old = S.dms.get(dm.id);
    if (old) Object.assign(old, dm); else S.dms.set(dm.id, dm);
    schedule("side", "top", "members");
    if (S.view === "chat" && S.channelId === dm.id) $("#input").placeholder = `Mensagem para ${dmTitle(chan(dm.id))}`;
  });
  sock.on("dm:remove", ({ id }) => {
    S.dms.delete(id); S.msgs.delete(id); S.mentions.delete(id);
    if (S.channelId === id) goFriends(); else schedule("side", "rail");
  });
  sock.on("user:update", ({ user: u, statusPref }) => {
    S.users.set(u.id, u);
    // mantém os campos só meus (ADM, e-mail, Aurys…) — antes eles sumiam até recarregar
    if (S.me && u.id === S.me.id) { S.me = { ...S.me, ...u, statusPref: statusPref || S.me.statusPref }; schedule("user"); }
    schedule("members", "side", "home", "stage");
    if (S.view === "chat") rerenderVisible();
  });
  sock.on("server:add", ({ server, users, voice }) => {
    S.servers.set(server.id, server);
    for (const u of users || []) if (!S.me || u.id !== S.me.id) S.users.set(u.id, u);
    for (const v of voice || []) S.voice.set(v.userId, v);
    renderAll();
  });
  sock.on("server:update", ({ server }) => {
    const s = S.servers.get(server.id);
    if (!s) return;
    Object.assign(s, server);
    renderAll();
    applyAccent();
    if (S.view === "chat" && S.serverId === s.id) rerenderVisible();
  });
  sock.on("server:remove", ({ serverId, reason }) => {
    const s = S.servers.get(serverId);
    if (!s) return;
    if (V.serverId === serverId) teardownVoice();
    for (const c of s.channels) { S.msgs.delete(c.id); S.mentions.delete(c.id); }
    S.servers.delete(serverId);
    if (S.serverId === serverId) goHome(); else renderAll();
    if (reason) toast(reason, "warn", 5000);
  });
  sock.on("member:add", ({ serverId, user: u }) => {
    const s = S.servers.get(serverId);
    if (!s) return;
    S.users.set(u.id, u);
    if (!s.members.includes(u.id)) s.members.push(u.id);
    schedule("members", "home", "side");
  });
  sock.on("member:remove", ({ serverId, userId }) => {
    const s = S.servers.get(serverId);
    if (!s || (S.me && userId === S.me.id)) return;
    s.members = s.members.filter(id => id !== userId);
    schedule("members", "home");
  });
  sock.on("channel:add", ({ serverId, channel }) => { const s = S.servers.get(serverId); if (s) { s.channels.push(channel); schedule("side"); } });
  sock.on("channel:update", ({ serverId, channel }) => {
    const s = S.servers.get(serverId), c = s && s.channels.find(x => x.id === channel.id);
    if (!c) return;
    Object.assign(c, { name: channel.name, topic: channel.topic, emoji: channel.emoji || "", cat: channel.cat || "" });
    schedule("side", "top");
    if (S.channelId === c.id && S.view === "chat") $("#input").placeholder = `Conversar em #${c.name}`;
  });
  sock.on("channel:remove", ({ serverId, channelId }) => {
    const s = S.servers.get(serverId);
    if (!s) return;
    s.channels = s.channels.filter(c => c.id !== channelId);
    S.msgs.delete(channelId); S.mentions.delete(channelId);
    if (S.channelId === channelId) openServer(serverId); else schedule("side", "rail");
  });
  sock.on("channels:order", ({ serverId, order }) => {
    const s = S.servers.get(serverId);
    if (!s) return;
    s.channels.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    schedule("side");
  });
  sock.on("msg", onMsg);
  sock.on("pins:update", ({ channelId, pins }) => { if (Array.isArray(pins)) S.pins.set(channelId, pins); });
  sock.on("msg:update", ({ channelId, m }) => {
    const b = S.msgs.get(channelId);
    if (!b) return;
    const i = b.list.findIndex(x => x.id === m.id);
    if (i < 0) return;
    b.list[i] = m;
    if (S.view === "chat" && S.channelId === channelId && S.editing !== m.id) rerenderMsg(m);
  });
  sock.on("msg:delete", ({ channelId, id }) => {
    const b = S.msgs.get(channelId);
    if (!b) return;
    const i = b.list.findIndex(x => x.id === id);
    if (i < 0) return;
    b.list.splice(i, 1);
    if (S.view === "chat" && S.channelId === channelId) {
      const el = box(), top = el.scrollTop, stick = atBottom();
      renderMessages(false);
      if (stick) scrollBottom(); else el.scrollTop = top;
    }
  });
  sock.on("typing", onTyping);
  sock.on("server:roles", onServerRoles);
  sock.on("ai:delta", onAIDelta);
  sock.on("ai:chunk", onAIChunk);
  sock.on("ai:done", onAIDone);
  sock.on("ai:error", onAIError);
  sock.on("voice:state", onVoiceState);
  sock.on("voice:leave", onVoiceLeave);
  sock.on("voice:signal", onSignal);
  // alguém da call caiu e voltou: só troca o "endereço" da conexão, sem desligar
  sock.on("voice:resock", ({ old, sock: ns, userId }) => {
    const p = V.peers.get(old);
    if (p) {
      V.peers.delete(old);
      p.sock = ns;
      p.polite = S.socket.id < ns;
      V.peers.set(ns, p);
      resync(p);
    }
    const st = S.voice.get(userId);
    if (st && st.sock === old) st.sock = ns;
    if (V.viewers.delete(old)) V.viewers.add(ns);
    if (V.granted.has(old)) { V.granted.set(ns, V.granted.get(old)); V.granted.delete(old); }
    if (V.controlling && V.controlling.sock === old) V.controlling.sock = ns;
  });
  sock.on("act", onAct);
  sock.on("act:sum", ({ channelId, type }) => { if (type) S.acts.set(channelId, type); else S.acts.delete(channelId); schedule("side"); });
  sock.on("music:skipped", ({ title }) => toast(`"${title || "Essa faixa"}" não pode tocar aqui. Fui para a próxima.`, "warn", 5000));
  sock.on("playlist:changed", () => { if (V.actEl && V.actEl._lists) V.actEl._lists(); });
  sock.on("act:ev", ev => { if (V.actEl && V.actEl._onEv) V.actEl._onEv(ev); });
  sock.on("call:fx", onCallFx);
  sock.on("plan:notice", ({ kind, tier, until }) => {
    const n = PLAN_NAME[tier] || "plano";
    if (kind === "ad" || kind === "ad-end") {
      toast(kind === "ad" ? `VIP liberado até ${new Date(until).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.` : "Seu VIP grátis acabou. Você pode ver outro anúncio ou assinar em VIP.", kind === "ad" ? "ok" : "info", 6000);
      if (S.view === "premium") loadPlans().then(renderPremium);
      return;
    }
    if (kind === "soon") toast(`Seu ${n} vence em ${fmtDate(until)}. Renove em Premium para não perder os benefícios.`, "warn", 9000);
    else toast(`Seu ${n} venceu. Os benefícios foram pausados — nada foi apagado.`, "warn", 9000);
    if (S.view === "premium") loadPlans().then(renderPremium);
  });
  sock.on("session:ended", d => {
    const all = d && d.all;
    toast(all ? "A equipe desconectou todo mundo para uma atualização. Entre de novo!" : "Sua conta foi desconectada deste aparelho.", "warn", 6000);
    if (all) try { sessionStorage.setItem("nx:loggedOut", "1"); } catch {}
    setTimeout(() => { teardownVoice(true); store.del("token"); location.reload(); }, 1500);
  });
  sock.on("voice:kicked", ({ reason } = {}) => { teardownVoice(); if (reason) toast(reason, "warn", 5000); renderAll(); });
}

// Volta depois de uma queda: retoma a mesma chamada (o servidor guardou o lugar por 60 s)
async function resumeVoice(cid) {
  const r = await emit("voice:resume", { oldSock: V.mySock, channelId: cid });
  if (r.error) { await rejoinVoice(cid); return; }
  V.mySock = S.socket.id;
  if (r.now) S.clockOff = r.now - Date.now();
  S.ice = r.iceServers || S.ice;
  for (const p of V.peers.values()) {
    p.polite = S.socket.id < p.sock;
    try { p.pc.setConfiguration({ ...p.pc.getConfiguration(), iceServers: S.ice }); } catch {}     // a senha do TURN pode ter vencido
  }
  for (const p of [...V.peers.values()]) if (!r.peers.some(x => x.sock === p.sock)) closePeer(p);
  for (const pv of r.peers) {
    const p = V.peers.get(pv.sock);
    if (p && ["failed", "closed"].includes(p.pc.connectionState)) closePeer(p);
    if (!p || p.pc.connectionState === "closed" || p.pc.connectionState === "failed") createPeer(pv.sock, pv.userId, true);
    else resync(p);
  }
  if (V.netChanged) { V.netChanged = false; onNetChange(); }
  if (r.act) { V.act = r.act.type ? r.act : null; if (!V.act) destroyAct(); }
  callBackground(true);
  renderAll();
}
// O servidor perdeu o lugar na sala (reiniciou ou a queda passou de 60 s): entra de novo na mesma call sem desligar
// microfone, câmera nem tela, e volta a assistir quem já estava sendo assistido.
async function rejoinVoice(cid) {
  if (!chan(cid) || V.joining) { teardownVoice(); return; }
  V.joining = true;
  try {
    for (const p of [...V.peers.values()]) closePeer(p);
    const r = await emit("voice:join", { channelId: cid, muted: S.muted || S.deaf || !V.mic, deaf: S.deaf });
    if (V.channelId !== cid) { if (!r.error) emit("voice:leave", {}); return; }      // desligou enquanto voltava
    if (r.error) { teardownVoice(); toast(r.error, "error"); return; }
    V.mySock = S.socket.id;
    V.watchKeep = Date.now() + 90e3;          // os outros também estão voltando: espera a tela deles reaparecer
    S.ice = r.iceServers || S.ice;
    if (r.now) S.clockOff = r.now - Date.now();
    destroyAct();
    V.act = r.act && r.act.type ? r.act : null;
    if (V.screen || V.cam) await emit("voice:update", { screen: V.screen ? V.screen.id : null, cam: V.cam ? V.cam.id : null });
    for (const p of r.peers) createPeer(p.sock, p.userId, true);
    callBackground(true);
  } finally { joinDone(); renderAll(); }
}
/* Atualização automática: o servidor mudou de versão enquanto o app estava aberto */
// Versão deste app.js (o servidor troca o marcador abaixo pela versão real ao entregar o arquivo).
// Antes, o app aberto a partir da cópia guardada comparava a versão do servidor com ela mesma e nunca se atualizava.
const BUILD = "__AURYX_BUILD__";
const appBusy = () => V.channelId || (document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && document.activeElement.value);
function checkVersion(ver) {
  if (!ver) return;
  if (!S.appVer) S.appVer = /^[0-9a-f]{10}$/.test(BUILD) ? BUILD : ver;
  if (ver === S.appVer) return;
  // proteção contra recarregar em loop se algo der errado com a cópia nova
  if (store.get("updTried") === ver) { showUpdateBar(); return; }
  forceUpdate(ver);
}
/* Versão nova é obrigatória: a tela trava e o app se atualiza sozinho. Quem está numa call tem 30 s para avisar
   os outros e volta para ela depois de recarregar; o que estava sendo digitado também volta. */
function forceUpdate(ver) {
  if ($("#updScreen")) return;
  const inCall = V.channelId, wait = inCall ? 30 : appBusy() ? 8 : 2;
  const el = document.createElement("div");
  el.id = "updScreen"; el.className = "block-screen upd-screen";
  el.setAttribute("role", "alertdialog"); el.setAttribute("aria-labelledby", "updTitle");
  el.innerHTML = `<div class="block-card"><div class="block-logo">${LOGO()}</div><h1 id="updTitle">Atualização obrigatória</h1>
    <p>Saiu uma versão nova da Auryx Nexos. ${inCall ? "Você volta para a call assim que ela abrir." : "Leva poucos segundos."}</p>
    <button class="btn primary big" type="button">Atualizar agora</button><small data-left></small></div>`;
  let left = wait, timer = 0;
  const go = () => {
    clearInterval(timer);
    store.set("updTried", ver);
    try {
      if (V.channelId) sessionStorage.setItem("nx:rejoin", V.channelId);
      const t = $("#input").value;
      if (t && S.view === "chat" && S.channelId) sessionStorage.setItem("nx:draft", JSON.stringify([S.channelId, t]));
    } catch {}
    el.querySelector(".btn").classList.add("loading");
    // apaga a cópia guardada do app para a recarga já vir com a versão nova
    const wipe = window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).catch(() => {}) : Promise.resolve();
    wipe.then(() => location.reload());
  };
  const tick = () => { el.querySelector("[data-left]").textContent = left > 0 ? `Atualiza sozinho em ${left} s` : ""; if (left-- <= 0) go(); };
  el.querySelector(".btn").onclick = go;
  document.body.append(el);
  el.querySelector(".btn").focus();
  tick(); timer = setInterval(tick, 1000);
}
// Depois da atualização: volta para a call e para o texto que estava sendo digitado
function restoreAfterUpdate() {
  let call = null, draft = null;
  try {
    call = sessionStorage.getItem("nx:rejoin"); draft = JSON.parse(sessionStorage.getItem("nx:draft") || "null");
    sessionStorage.removeItem("nx:rejoin"); sessionStorage.removeItem("nx:draft");
  } catch {}
  if (Array.isArray(draft) && chan(draft[0])) { S.drafts[draft[0]] = draft[1]; if (S.channelId === draft[0] && !$("#input").value) $("#input").value = draft[1]; }
  if (call && chan(call)) { if (isDm(call)) openDMCall(call); else { openChannel(call, false); joinVoice(call); } }
}
/* Novidades: aparece uma vez para cada pessoa depois da atualização */
const NEWS_ID = "2026-11-21-nexos";
function showNews() {
  if (store.get("news") === NEWS_ID) return;
  store.set("news", NEWS_ID);
  const it = (e, t, d) => `<li><span class="nw-e">${e}</span><div><b>${t}</b><small>${d}</small></div></li>`;
  modal({
    title: "✨ Novidades da Auryx Nexos", sub: "Nome novo, visual novo e muita coisa nova",
    body: `<ul class="news">${[
      it("🅰️", "Agora somos Auryx Nexos", "Mesmo app, mesmos amigos e servidores — com nome, ícone e visual novos no PC."),
      it("📅", "Planos trimestrais", "VIP, Pro e Max por 3 meses, mais barato que pagar mês a mês."),
      it("💬", "Mensagens maiores", "Até 3.000 caracteres para todo mundo e até 10.000 no Max — e dá para mandar mais seguidas."),
      it("🎨", "Aurys", "No Pro e no Max você escolhe a cor do app inteiro, em todos os seus aparelhos."),
      it("🖼️", "Banner em GIF, molduras e partículas", "Perfis animados para quem assina, com moldura dourada e efeitos como galáxia e sakura no Max."),
      it("🏰", "Servidores do seu jeito", "Banner, cor temática, cargos com ícone e categorias de canais que dobram."),
      it("📱", "Android melhor", "O botão voltar fecha menus e janelas (antes fechava o app) e dá para abrir o menu deslizando da borda.")
    ].join("")}</ul><div class="modal-foot"><button class="btn primary" data-close>Bora!</button></div>`
  });
}
function onReady(d) {
  checkVersion(d.ver);
  S.spotifyId = d.spotifyId || "";
  S.musicSearch = !!d.musicSearch;
  const rejoin = V.channelId;
  S.me = d.me;
  S.users = new Map(d.users.map(u => [u.id, u]));
  S.servers = new Map(d.servers.map(s => [s.id, s]));
  S.voice = new Map(d.voice.map(v => [v.userId, v]));
  S.ice = d.iceServers || [];
  S.callMode = d.callMode || "malha";
  S.voiceLimit = (d.limits && d.limits.voice) || 12;
  S.friends = new Map(Object.entries(d.friends || {}));
  S.dms = new Map((d.dms || []).map(x => [x.id, x]));
  S.steamAuto = !!d.steamAuto;
  S.acts = new Map((d.acts || []).map(a => [a.channelId, a.type]));
  if (d.now) S.clockOff = d.now - Date.now();
  S.msgs.clear();
  for (const id of S.mentions.keys()) if (!chan(id)) S.mentions.delete(id);
  const first = !S.ready;
  S.ready = true;
  showApp();
  applyAccent();
  applyLimits(d.limits && d.limits.msg);
  // aviso fixado pela equipe (ex.: o novo nome Auryx Nexos): aparece uma vez por conta neste aparelho
  const ann = d.announce;
  const annNow = first && ann && !LOCAL && !store.get("ann:" + S.me.id + ":" + ann.id);
  if (annNow) setTimeout(() => showAnnounce(ann), 900);
  else if (first && !LOCAL) setTimeout(showNews, 1200);
  if (d.outdated && !d.outdated.hard) setTimeout(() => showOutdated(d.outdated), 1500);
  if (!LOCAL) {
    // cookie HttpOnly para abrir comprovantes privados (sessões antigas não tinham)
    authApi("account/cookie", {}, true).catch(() => {});
    loadPlans().then(() => schedule("side", "rail"));
    if (S.me.admin) emit("order:list", { status: "open" }).then(r => { for (const o of r.orders || []) S.orders.set(o.id, o); schedule("side", "rail"); });
  }
  if (S.channelId && chan(S.channelId) && (isDm(S.channelId) || S.servers.has(S.serverId))) openChannel(S.channelId, false);
  else if (!first && S.view === "friends") goFriends();
  else if (!first && S.view === "games") goGames();
  else if (!first && S.view === "ai") goAI();       // reconectou: continua na mesma tela
  else if (!first && S.view === "premium") goPremium();
  else if (!first && S.view === "admin" && S.me.admin) goAdmin();
  else if (!first && S.view === "discover") goDiscover();
  else if (first) {
    const last = store.get("last", {});
    if (last.server && S.servers.has(last.server)) openServer(last.server); else if (last.view === "games") goGames(); else if (last.view === "ai") goAI(); else goHome();
  } else goHome();
  renderAll();
  if (rejoin && chan(rejoin)) resumeVoice(rejoin);
  else if (rejoin) teardownVoice();
  if (first && !LOCAL) restoreAfterUpdate();
  if (S.openFriends) { S.openFriends = false; goFriends(); }
  if (S.openUrl) { const u = S.openUrl; S.openUrl = null; setTimeout(() => openFromUrl(u), 600); }
  if (first) setupPush(false);
  if (first && !annNow && S.me.admin && !store.get("admOk:" + S.me.id, false)) setTimeout(adminWelcome, 900);
  if (S.pendingInvite) { const code = S.pendingInvite; S.pendingInvite = null; try { sessionStorage.removeItem("nx:invite"); } catch {} joinModal(code); }
}

function onMsg({ channelId, serverId, m, nonce }) {
  const dm = isDm(channelId) ? S.dms.get(channelId) : isTicket(channelId) ? chan(channelId) : null;
  const s = dm ? { id: null, name: dm.ticket ? "Atendimento" : "Mensagem privada" } : S.servers.get(serverId);
  const c = dm ? chan(channelId) : s && s.channels.find(x => x.id === channelId);
  if (dm && dm.ticket && dm.order) dm.order.last = { id: m.id, ts: m.ts, a: m.a };
  if (!c) return;
  c.last = { id: m.id, ts: m.ts, a: m.a };
  removeTyping(channelId, m.a);
  const b = S.msgs.get(channelId);
  const visible = S.view === "chat" && S.channelId === channelId;
  let replaced = false;
  if (b && b.list.some(x => x.id === m.id)) return;
  if (b) {
    if (nonce && m.a === S.me.id) {
      const i = b.list.findIndex(x => x.nonce === nonce);
      if (i >= 0) { b.list[i] = m; replaced = true; if (visible) rerenderMsg(m, "tmp-" + nonce); }
    }
    if (!replaced) {
      b.list.push(m);
      if (b.list.length > 800 && !visible) { b.list.splice(0, b.list.length - 600); b.more = true; }
      if (visible && b.loaded) appendMsg(m);
    }
  }
  if (m.a === S.me.id || (visible && document.hasFocus() && atBottom())) markRead(channelId);
  else if (dm || mentionsMe(m)) {
    S.mentions.set(channelId, (S.mentions.get(channelId) || 0) + 1);
    persistRead();
    if (S.me.statusPref !== "dnd") { sfx("mention"); notify(m, s, c); }
  }
  callChatOnMsg(channelId, m);
  schedule("rail", "side", "title");
}
function rerenderVisible() {
  const el = box(), top = el.scrollTop, stick = atBottom();
  renderMessages(false);
  if (stick) scrollBottom(); else el.scrollTop = top;
}
function notify(m, s, c) {
  const u = user(m.a);
  const title = c.ticket ? `Atendimento · ${u.username}` : c.group ? `${u.username} em ${groupTitle(c)}` : c.dm ? `${u.username} (privado)` : `${u.username} em #${c.name} (${s.name})`;
  // no app Android o aviso sai pela notificação do próprio Android
  if (ANDROID && ANDROID.notify) { if (document.hidden) { try { ANDROID.notify(title, (m.t || "📎 Anexo").slice(0, 160), "/?c=" + encodeURIComponent(c.id)); } catch {} } return; }
  if (!S.settings.notify || !("Notification" in window) || Notification.permission !== "granted") return;
  if (document.hasFocus() && S.channelId === c.id) return;
  try {
    const n = new Notification(title, { body: (m.t || "📎 Anexo").slice(0, 160), tag: c.id, silent: true });
    n.onclick = () => { window.focus(); openChannel(c.id); n.close(); };
  } catch {}
}

/* ------------------------------------------------------------------ */
/* Sons (gerados na hora — nenhum arquivo para baixar)                 */
/* ------------------------------------------------------------------ */
const SFX = {
  join: [[523, .09], [784, .15]], leave: [[659, .09], [440, .15]], mute: [[392, .08]], unmute: [[587, .08]],
  deaf: [[330, .08], [262, .12]], undeaf: [[392, .08], [523, .12]], mention: [[880, .07], [1175, .13]],
  live: [[523, .07], [659, .07], [880, .16]], unlive: [[880, .07], [523, .14]]
};
let sfxCtx = null, sfxIdle = null;
function sfx(kind) {
  if (!S.settings.sounds || !SFX[kind]) return;
  try {
    sfxCtx = sfxCtx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "playback" });
    if (sfxCtx.state === "suspended") sfxCtx.resume();
    let t = sfxCtx.currentTime + 0.02;
    for (const [f, d] of SFX[kind]) {
      const o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(sfxCtx.destination);
      o.start(t); o.stop(t + d + 0.03);
      t += d * 0.8;
    }
    clearTimeout(sfxIdle);
    sfxIdle = setTimeout(() => sfxCtx && sfxCtx.suspend(), 3000);  // economiza CPU
  } catch {}
}

/* ------------------------------------------------------------------ */
/* Voz, câmera e tela (WebRTC)                                         */
/* ------------------------------------------------------------------ */
// Sem conexão, não guarda na fila: um sinal velho entregue depois atrapalha mais do que ajuda (a oferta é reenviada ao voltar)
function sig(to, data) { if (S.socket && S.socket.connected !== false) S.socket.emit("voice:signal", { to, data }); }
/* Cada RTCPeerConnection tem um número de sessão (sid). Ele vai junto da oferta/resposta/ICE para os dois lados saberem
   de qual ligação é aquele sinal: o de uma ligação já refeita é descartado, e uma oferta com sid novo faz este lado
   refazer a dele também — antes, só um lado refazia e o outro tentava encaixar a ligação nova na velha (ficava mudo). */
const pcSig = (p, data) => sig(p.sock, { ...data, sid: p.sid, rid: p.rid });
const sendDesc = p => { if (p.pc.localDescription) pcSig(p, { desc: p.pc.localDescription, voice: p.voiceId }); };
const sendWatch = p => {
  const conn = navigator.connection || {};
  sig(p.sock, { watch: true, dev: { w: Math.round(screen.width * (devicePixelRatio || 1)), h: Math.round(screen.height * (devicePixelRatio || 1)), dec: V.decCaps, mobile: matchMedia("(pointer: coarse)").matches || !!ANDROID, slow: /(^|-)2g|3g/.test(conn.effectiveType || "") || !!conn.saveData } });
};

// Supressão de ruído: "ai" (RNNoise + portão inteligente), "browser" (a do navegador) ou "off"
const nsMode = () => (S.settings.nsMode || (S.settings.noise === false ? "off" : "ai"));
async function getRawMic() {
  const st = S.settings;
  const base = { echoCancellation: st.echo, noiseSuppression: nsMode() === "browser", autoGainControl: st.agc, channelCount: 1, sampleRate: 48000 };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: st.inputId ? { ...base, deviceId: { exact: st.inputId } } : base, video: false });
  } catch (e) {
    if (st.inputId && (e.name === "OverconstrainedError" || e.name === "NotFoundError")) return navigator.mediaDevices.getUserMedia({ audio: base, video: false });
    throw e;
  }
}
let nsWasm = null, nsWarned = false;
async function buildNoiseChain(raw) {
  if (!window.AudioWorkletNode || location.protocol === "file:") throw new Error("sem AudioWorklet");
  const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000, latencyHint: "interactive" });
  try {
    if (!nsWasm) nsWasm = await fetch("/vendor/rnnoise/rnnoise.wasm").then(r => { if (!r.ok) throw new Error("wasm"); return r.arrayBuffer(); });
    await ctx.audioWorklet.addModule("/noise-worklet.js");
    const src = ctx.createMediaStreamSource(raw);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 80;           // corta ronco e vibração da mesa
    const node = new AudioWorkletNode(ctx, "nexora-noise", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { wasm: nsWasm.slice(0), gate: S.settings.nsGate !== false } });
    const dest = ctx.createMediaStreamDestination();
    src.connect(hp).connect(node).connect(dest);
    // sem um clique na página o navegador pode deixar o som pausado, e aí resume() não termina nunca: espera pouco e segue sem a IA
    if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 1000))]);
    if (ctx.state !== "running") throw Object.assign(new Error("som pausado pelo navegador"), { paused: true });
    const out = dest.stream;
    out._raw = raw; out._ctx = ctx; out._node = node;
    return out;
  } catch (e) { ctx.close().catch(() => {}); throw e; }
}
async function getMic() {
  const raw = await getRawMic();
  if (nsMode() !== "ai") return raw;
  V.micPlain = false;
  try { return await buildNoiseChain(raw); }
  catch (e) {
    console.warn("[ruído] IA indisponível, usando o microfone normal:", e);
    if (e.paused) { V.micPlain = true; return raw; }          // a voz sai já; a supressão com IA volta no primeiro clique
    if (!nsWarned) { nsWarned = true; toast("Supressão de ruído com IA indisponível neste navegador — usando a padrão.", "warn"); }
    return raw;
  }
}
function stopMic(s) {
  if (!s) return;
  if (s._watch) s._watch.abort();
  s.getTracks().forEach(t => t.stop());
  if (s._raw) s._raw.getTracks().forEach(t => t.stop());
  if (s._ctx) s._ctx.close().catch(() => {});
}
function ensureCtx() {
  if (!V.ctx) {
    V.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "playback" });
    V.sink = V.ctx.createGain(); V.sink.gain.value = 0; V.sink.connect(V.ctx.destination);
  }
  if (V.ctx.state === "suspended") V.ctx.resume();
}
function attachMeter(uid, stream) {
  if (!V.ctx || !stream || !stream.getAudioTracks().length) return;
  const old = V.meters.get(uid);
  if (old && old.stream === stream) return;
  if (old) try { old.src.disconnect(); } catch {}
  const src = V.ctx.createMediaStreamSource(stream);
  const an = V.ctx.createAnalyser();
  an.fftSize = 256; an.smoothingTimeConstant = 0.2;
  src.connect(an); an.connect(V.sink);
  V.meters.set(uid, { stream, src, an, buf: new Uint8Array(an.fftSize), hold: 0 });
}
function setSpeaking(uid, on) {
  if (V.speaking.has(uid) === on) return;
  if (on) V.speaking.add(uid); else V.speaking.delete(uid);
  for (const el of document.querySelectorAll(`[data-voice-user="${uid}"]`)) el.classList.toggle("speaking", on);
}
function meterTick() {
  const now = performance.now(), th = S.settings.sensitivity;
  for (const [uid, m] of V.meters) {
    const st = S.voice.get(uid);
    const muted = uid === S.me.id ? S.muted || S.deaf : st ? st.muted : false;
    let level = 0;
    if (!muted) {
      m.an.getByteTimeDomainData(m.buf);
      for (let i = 0; i < m.buf.length; i++) { const v = Math.abs(m.buf[i] - 128); if (v > level) level = v; }
      level /= 128;
    }
    if (level > th) m.hold = now + 280;
    setSpeaking(uid, m.hold > now);
  }
}

function joinDone() {
  V.joining = false;
  for (const m of V.early.splice(0)) { const st = S.voice.get(m.userId); if (st && st.channelId === V.channelId) onSignal(m); }
}
async function joinVoice(cid) {
  if (V.joining) return;
  const dmc = isDm(cid) ? S.dms.get(cid) : null;
  const s = dmc ? { id: cid } : serverOf(cid), c = chan(cid);
  if (!s || !c || (!dmc && c.type !== "voice")) return;
  if (V.channelId === cid) return;
  stopRing(cid);
  if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast("Seu navegador não suporta chamadas de voz.", "error"); return; }
  V.joining = true;
  schedule("vpanel");
  try {
    if (V.channelId) teardownVoice(true, true);
    ensureCtx();
    if (!V.mic) {
      try { V.mic = await getMic(); }
      catch { V.mic = null; toast("Microfone indisponível — você entrou só para ouvir.", "warn", 4500); }
    }
    watchMic();
    const r = await emit("voice:join", { channelId: cid, muted: S.muted || S.deaf || !V.mic, deaf: S.deaf });
    if (r.error) throw new Error(r.error);
    V.channelId = cid; V.serverId = s.id;
    S.ice = r.iceServers || S.ice;
    if (r.now) S.clockOff = r.now - Date.now();
    destroyAct();
    V.act = r.act && r.act.type ? r.act : null;
    applyMic();
    if (V.mic) attachMeter(S.me.id, V.mic);
    for (const p of r.peers) createPeer(p.sock, p.userId, true);
    if (!V.loop) V.loop = setInterval(meterTick, 90);
    if (!V.statsTimer) V.statsTimer = setInterval(statsTick, 2000);
    if (!V.midiaTimer) V.midiaTimer = setInterval(mediaTick, 1000);
    if (!V.decCaps) MD.probe("dec", QUALITY["1080"]).then(d => { V.decCaps = d; }).catch(() => {});
    sfx("join");
    V.mySock = S.socket.id;
    callBackground(true);
  } catch (e) {
    toast(e.message || "Não foi possível entrar na sala.", "error");
    if (!V.channelId) { stopMic(V.mic); V.mic = null; unwatchMic(); }
  } finally {
    joinDone();
    renderAll();
  }
}
function leaveVoice() {
  if (!V.channelId) return;
  emit("voice:leave", {});
  if (S.me) S.voice.delete(S.me.id);
  teardownVoice();
  sfx("leave");
}
function teardownVoice(silent, keepMic) {
  if (V.channelId) callBackground(false);
  CC.unread = 0;
  V.act = null;
  destroyAct();
  if (V.controlling) stopControlling();
  V.ctrlAsk = null;
  for (const sock of [...V.granted.keys()]) endGrant(sock);
  for (const p of [...V.peers.values()]) closePeer(p);
  V.peers.clear();
  stopScreen(true); stopCam(true);
  for (const m of V.meters.values()) try { m.src.disconnect(); } catch {}
  V.meters.clear();
  for (const uid of [...V.speaking]) setSpeaking(uid, false);
  clearInterval(V.loop); V.loop = null;
  clearInterval(V.statsTimer); V.statsTimer = null;
  clearInterval(V.midiaTimer); V.midiaTimer = null;
  if (!keepMic && V.mic) { stopMic(V.mic); V.mic = null; }
  if (!keepMic) unwatchMic();
  if (!keepMic && V.ctx && V.ctx.state === "running") V.ctx.suspend();
  V.watching.clear(); V.viewers.clear(); V.focus = null; V.ping = null;
  if (S.me && V.channelId) { const st = S.voice.get(S.me.id); if (st && st.channelId === V.channelId) S.voice.delete(S.me.id); }
  V.channelId = null; V.serverId = null;
  if (!silent) renderAll();
  updateMini();
}

function createPeer(sock, userId, initiator) {
  // nunca duas conexões com a mesma pessoa (era isso que fazia a voz sair dobrada depois de uma queda)
  let fails = 0;
  for (const q of [...V.peers.values()]) if (q.userId === userId || q.sock === sock) { fails = Math.max(fails, q.fails); closePeer(q); }      // ligação refeita continua a contagem de tentativas
  const pc = new RTCPeerConnection({ iceServers: S.ice, bundlePolicy: "max-bundle", rtcpMuxPolicy: "require" });
  const p = { sock, userId, pc, polite: S.socket.id < sock, makingOffer: false, ignoreOffer: false, tracksAdded: false, streams: new Map(), audios: new Map(), senders: {}, chain: Promise.resolve(),
    sid: Math.random().toString(36).slice(2, 12), rid: null, voiceId: null, remoteVoice: null, up: false, fails, lost: false, since: Date.now() };
  V.peers.set(sock, p);
  pc.onnegotiationneeded = async () => {
    try {
      p.makingOffer = true;
      await pc.setLocalDescription();
      sendDesc(p);
    } catch (e) { console.warn("[voz] oferta", e); }
    finally { p.makingOffer = false; }
  };
  pc.onicecandidate = e => { if (e.candidate) pcSig(p, { cand: e.candidate }); };
  pc.ontrack = e => onTrack(p, e);
  pc.ondatachannel = e => setupDc(p, e.channel);
  if (initiator) setupDc(p, pc.createDataChannel("nx", { ordered: true }));
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "connected" && !p.up) {
      // ligação nova (ou refeita) no ar: quem estava assistindo volta a receber a tela sozinho
      p.up = true;
      if (V.watching.has(userId)) sendWatch(p);
    }
    watchPeer(p);
    schedule("vpanel", "stage");
  };
  if (initiator) addBaseTracks(p);
  watchPeer(p);
  return p;
}
function addBaseTracks(p) {
  if (p.tracksAdded) return;
  p.tracksAdded = true;
  const t = V.mic && V.mic.getAudioTracks()[0];
  if (t) addMicTo(p, t, V.mic);
  else if (!p.pc.getTransceivers().some(x => x.receiver.track.kind === "audio")) p.pc.addTransceiver("audio", { direction: "recvonly" });
  if (V.cam) addCamTo(p);
}
function addMicTo(p, track, stream) {
  p.senders.mic = p.pc.addTrack(track, stream);
  p.voiceId = stream.id;
  voiceCodec(p);
  voicePriority(p.senders.mic);
}
// a voz tem prioridade na rede sobre a tela e a câmera: com alguém transmitindo, a fala não atrasa
function voicePriority(sender) {
  if (!sender || !sender.getParameters) return;
  const go = () => {
    try {
      const prm = sender.getParameters();
      if (!prm.encodings || !prm.encodings.length) return false;
      prm.encodings[0].priority = "high"; prm.encodings[0].networkPriority = "high";
      sender.setParameters(prm).catch(() => {});
      return true;
    } catch { return true; }
  };
  if (!go()) setTimeout(go, 1500);
}
// Desmonta tudo de uma ligação: eventos, canal de dados, transceivers, áudios e medidores. Pode ser chamada mais de uma vez.
function closePeer(p) {
  endGrant(p.sock, true);
  if (V.controlling && V.controlling.sock === p.sock) stopControlling(true);
  clearTimeout(p.fixT);
  const pc = p.pc;
  pc.onnegotiationneeded = pc.onicecandidate = pc.ontrack = pc.ondatachannel = pc.onconnectionstatechange = null;
  if (p.dc) { p.dc.onmessage = p.dc.onclose = null; try { p.dc.close(); } catch {} p.dc = null; }
  // para os transceivers sem parar o microfone, a câmera e a tela: essas faixas são usadas pelas outras ligações
  try { for (const t of pc.getTransceivers()) if (t.stop) t.stop(); } catch {}
  try { pc.close(); } catch {}
  for (const a of p.audios.values()) { a.pause(); a.srcObject = null; blockedAudio.delete(a); }
  const m = V.meters.get(p.userId);
  if (m && [...p.streams.values()].includes(m.stream)) { try { m.src.disconnect(); m.an.disconnect(); } catch {} V.meters.delete(p.userId); setSpeaking(p.userId, false); }
  for (const st of p.streams.values()) st.onremovetrack = null;
  p.audios.clear(); p.streams.clear(); p.senders = {};
  if (V.peers.get(p.sock) === p) V.peers.delete(p.sock);
  if (V.viewers.delete(p.sock)) rebalance();
}
function tuneSdp(desc) {
  if (!desc || !desc.sdp) return desc;
  const m = desc.sdp.match(/a=rtpmap:(\d+) opus\/48000/i);
  if (!m) return desc;
  const sdp = desc.sdp.replace(new RegExp(`a=fmtp:${m[1]} ([^\\r\\n]*)`, "g"), (line, params) => {
    const add = ["useinbandfec=1", "stereo=0", "maxaveragebitrate=64000"].filter(x => !params.includes(x.split("=")[0]));
    return add.length ? `${line};${add.join(";")}` : line;
  });
  return { type: desc.type, sdp };
}
function onSignal(msg) {
  const { from, userId, data } = msg;
  if (V.joining) { if (V.early.length < 300) V.early.push(msg); return; }      // ainda entrando: antes, a oferta de quem chegou junto se perdia
  if (!V.channelId || !data) return;
  let p = V.peers.get(from);
  if (!p) {
    if (!data.desc || data.desc.type !== "offer") return;
    // o outro lado ainda usa uma ligação que aqui já acabou: começa uma nova e ele acompanha
    if (data.rid) { createPeer(from, userId, true); return; }
    p = createPeer(from, userId, false);
  }
  if (data.sid) {
    if (data.rid && data.rid !== p.sid) return;                       // resposta para uma ligação que já foi desfeita
    if (p.rid && data.sid !== p.rid) {
      if (!data.desc || data.desc.type !== "offer") return;           // sobra da ligação antiga do outro lado
      p = createPeer(from, userId, false);                            // o outro lado refez a dele: refaz a daqui também
    }
    p.rid = data.sid;
  }
  p.chain = p.chain.then(() => handleSignal(p, data)).catch(e => console.warn("[voz] sinal", e));
}
async function handleSignal(p, data) {
  const pc = p.pc;
  if (pc.signalingState === "closed" || V.peers.get(p.sock) !== p) return;
  if (data.watch) { V.viewers.add(p.sock); p.viewer = data.dev || null; addScreenTo(p); return; }
  if (data.unwatch) { V.viewers.delete(p.sock); removeScreenFrom(p); rebalance(); endGrant(p.sock, true); return; }
  if (data.ctrlReq) { askControl(p); return; }
  if (data.ctrlGrant) {
    // só vale para quem pediu: outra pessoa da call não pode ligar sozinha a captura do meu teclado e mouse
    // (sem prazo: quem transmite pode demorar para aceitar, por exemplo instalando o agente)
    if (V.ctrlAsk === p.userId || (V.controlling && V.controlling.sock === p.sock)) { V.ctrlAsk = null; onGranted(p, data.ctrlGrant, data.pad); }
    return;
  }
  if (data.ctrlPad) { onCtrlPad(p, data.ctrlPad); return; }
  if (data.ctrlPads) { onCtrlPads(p, data.ctrlPads); return; }
  if (data.ctrlPadCfg) { onCtrlPadCfg(p, data.ctrlPadCfg); return; }
  if (data.ctrlBuzz) { onCtrlBuzz(p, data.ctrlBuzz); return; }
  if (data.ctrlDeny) { if (V.ctrlAsk === p.userId) V.ctrlAsk = null; toast(typeof data.ctrlDeny === "string" ? data.ctrlDeny : `${user(p.userId).username} recusou o pedido de controle.`, "warn", 4500); return; }
  if (data.ctrlEnd) { if (V.controlling && V.controlling.sock === p.sock) stopControlling(true, `${user(p.userId).username} encerrou o controle.`); endGrant(p.sock, true); return; }
  if (data.desc) {
    const desc = data.desc;
    const collision = desc.type === "offer" && (p.makingOffer || pc.signalingState !== "stable");
    p.ignoreOffer = !p.polite && collision;
    if (p.ignoreOffer) return;
    if (desc.type === "answer" && pc.signalingState !== "have-local-offer") return;   // resposta repetida (a oferta foi reenviada)
    if (data.voice) p.remoteVoice = data.voice;
    await pc.setRemoteDescription(tuneSdp(desc));
    if (desc.type === "offer") {
      if (!p.tracksAdded) addBaseTracks(p);
      await pc.setLocalDescription();
      sendDesc(p);
    }
  } else if (data.cand) {
    try { await pc.addIceCandidate(data.cand); } catch (e) { if (!p.ignoreOffer) console.warn("[voz] ICE", e); }
  }
}
function isVoiceStream(p, stream) {
  if (p.remoteVoice) return stream.id === p.remoteVoice;
  const st = S.voice.get(p.userId);
  return !st || st.screen !== stream.id;
}
function onTrack(p, e) {
  const stream = e.streams[0] || new MediaStream([e.track]);
  p.streams.set(stream.id, stream);
  // Voz: o menor atraso possível. Câmera: um respiro curto. Tela: buffer maior, ajustado em tuneViewer().
  const own = S.voice.get(p.userId), isCam = e.track.kind === "video" && own && own.cam === stream.id;
  if (e.track.kind === "audio" && isVoiceStream(p, stream)) setBuffer(e.receiver, 0);
  else if (isCam) setBuffer(e.receiver, MD.BUF.cam);
  else { if (!p.buf) p.buf = MD.bufferTarget(null, null, !!(V.controlling && V.controlling.uid === p.userId)); setBuffer(e.receiver, p.buf.ms); }
  if (e.track.kind === "audio" && p.audios.has(stream.id)) {
    // a mesma transmissão voltou (parou de assistir e assistiu de novo): religa o som
    const a = p.audios.get(stream.id);
    a.srcObject = null; a.srcObject = stream;
    applyVolumes();
    playAudio(a);
  } else if (e.track.kind === "audio") {
    // Só a voz troca a voz antiga. O outro lado diz qual stream é o microfone (remoteVoice); sem isso (app antigo),
    // vale o que não é a tela. Antes o som da tela podia chegar primeiro, passar por voz e calar a pessoa.
    if (isVoiceStream(p, stream)) {
      for (const q of V.peers.values()) for (const [sid, el] of q.audios) {
        const qs = S.voice.get(q.userId);
        if (q.userId === p.userId && sid !== stream.id && !(qs && qs.screen === sid)) { el.pause(); el.srcObject = null; q.audios.delete(sid); }
      }
    }
    const a = new Audio();
    a.autoplay = true;
    a.srcObject = stream;
    p.audios.set(stream.id, a);
    if (S.settings.outputId && a.setSinkId) a.setSinkId(S.settings.outputId).catch(() => {});
    applyVolumes();
    playAudio(a);
    if (isVoiceStream(p, stream)) attachMeter(p.userId, stream);
  }
  e.track.addEventListener("unmute", () => schedule("stage"));
  e.track.addEventListener("ended", () => {
    try { stream.removeTrack(e.track); } catch {}
    if (!stream.getTracks().length && p.streams.get(stream.id) === stream) {
      p.streams.delete(stream.id);
      const a = p.audios.get(stream.id);
      if (a) { a.pause(); a.srcObject = null; p.audios.delete(stream.id); }
    }
    schedule("stage");
  }, { once: true });
  stream.onremovetrack = () => schedule("stage");
  schedule("stage");
}
// O navegador às vezes não deixa tocar som sem um clique (ex.: depois de recarregar dentro da call).
// Antes isso falhava calado e a pessoa não ouvia ninguém; agora aparece um aviso e o primeiro clique libera.
const blockedAudio = new Set();
function playAudio(a) {
  const p = a.play();
  if (p && p.catch) p.catch(err => { if (err && err.name === "NotAllowedError") { blockedAudio.add(a); showAudioUnlock(); } });
}
function showAudioUnlock() {
  if ($("#audioUnlock")) return;
  const el = document.createElement("button");
  el.id = "audioUnlock"; el.className = "audio-unlock"; el.type = "button";
  el.innerHTML = `${ic("volume")}<span><b>Toque para ativar o som da call</b><small>O navegador pausou o áudio até você interagir</small></span>`;
  document.body.append(el);
  const go = () => {
    for (const a of blockedAudio) a.play().catch(() => {});
    blockedAudio.clear();
    if (V.ctx && V.ctx.state === "suspended") V.ctx.resume().catch(() => {});
    el.remove();
    removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true);
  };
  addEventListener("pointerdown", go, true); addEventListener("keydown", go, true);
}
/* Conexão com alguém travou ou nem chegou a abrir. As duas primeiras tentativas só procuram outro caminho na rede (a
   ligação continua a mesma); da terceira em diante a ligação é refeita do zero, uma vez por cada lado, e o outro acompanha
   pela oferta com sessão nova. As esperas crescem e têm fim: depois da última, o quadro da pessoa mostra "Sem conexão" e um
   botão, e fica só uma busca leve por minuto, para voltar sozinha quando a rede deixar. */
const ICE_WAIT = { new: 12000, connecting: 12000, disconnected: 1000, failed: 0 };
const RETRY = [5, 5, 8, 12, 20, 30, 30, 30].map(x => x * 1000);
function watchPeer(p) {
  const state = p.pc.connectionState;
  if (state === "connected") { clearTimeout(p.fixT); p.fixT = 0; p.fails = 0; p.lost = false; return; }
  if (p.lost || !(state in ICE_WAIT) || (p.fails && p.fixT)) return;      // desistiu, acabou ou já tem a próxima tentativa marcada
  clearTimeout(p.fixT);
  p.fixT = setTimeout(() => repairPeer(p), ICE_WAIT[state]);
}
// "" = tudo certo; "wait" = abrindo; "retry" = tentando de novo; "lost" = desistiu
function peerState(p) {
  const state = p.pc.connectionState;
  if (state === "connected" || state === "closed") return "";
  return p.lost ? "lost" : p.fails || p.up || state === "failed" || state === "disconnected" ? "retry" : Date.now() - p.since > 2500 ? "wait" : "";
}
function retryPeer(p) { p.fails = 0; p.lost = false; repairPeer(p); schedule("vpanel", "stage"); }
// O servidor voltou: reenvia a oferta que se perdeu na queda (mesmo com a voz de pé: pode ser a câmera ou a tela que ligou)
function resync(p) {
  p.fails = 0; p.lost = false;
  if (p.pc.signalingState === "have-local-offer") sendDesc(p); else repairPeer(p);
}
function repairPeer(p) {
  clearTimeout(p.fixT); p.fixT = 0;
  if (V.peers.get(p.sock) !== p || p.pc.connectionState === "connected") return;
  if (!S.socket || !S.socket.connected) { p.fixT = setTimeout(() => repairPeer(p), 2000); return; }   // sem servidor não há por onde combinar
  const n = p.fails, over = n >= RETRY.length;
  if (over && !p.lost) {
    p.lost = true;
    console.warn("[voz] sem conexão com", user(p.userId).username);
    p.fixT = setTimeout(() => repairPeer(p), 60000);
    schedule("vpanel", "stage");
    return;
  }
  if (!over) p.fails++;
  if (!over && n >= 2 && (n % 2 === 0) === (S.socket.id < p.sock)) { console.warn("[voz] refazendo conexão com", user(p.userId).username); p = createPeer(p.sock, p.userId, true); }
  else if (p.pc.signalingState === "have-local-offer") sendDesc(p);      // a oferta anterior se perdeu no caminho
  else try { p.pc.restartIce(); } catch (e) { console.warn("[voz] ICE", e); }
  clearTimeout(p.fixT);
  p.fixT = setTimeout(() => repairPeer(p), over ? 60000 : RETRY[n]);
  schedule("vpanel", "stage");
}
// Trocou de rede (Wi-Fi ↔ 4G) ou a internet voltou: não espera a conexão cair, já procura o caminho novo
function onNetChange() {
  clearTimeout(V.netT);
  V.netT = setTimeout(() => {
    if (!V.channelId) return;
    if (!S.socket || !S.socket.connected) { V.netChanged = true; return; }      // resumeVoice() cuida quando o servidor responder
    for (const p of [...V.peers.values()]) {
      if (p.pc.connectionState !== "connected") retryPeer(p);
      else if (p.pc.signalingState === "stable") try { p.pc.restartIce(); } catch (e) { console.warn("[voz] ICE", e); }
    }
  }, 400);
}
function applyMic() { const en = !(S.muted || S.deaf); if (V.mic) V.mic.getAudioTracks().forEach(t => (t.enabled = en)); }
function applyVolumes() {
  for (const p of V.peers.values()) for (const a of p.audios.values()) {
    a.muted = S.deaf || !!S.localMute[p.userId];
    a.volume = clamp(S.volumes[p.userId] ?? 1, 0, 1);
  }
}
function afterAudioChange() {
  store.set("muted", S.muted); store.set("deaf", S.deaf);
  applyMic(); applyVolumes();
  if (V.channelId) emit("voice:update", { muted: S.muted || S.deaf || !V.mic, deaf: S.deaf });
  if (V.channelId && "mediaSession" in navigator) { try { navigator.mediaSession.setMicrophoneActive(!(S.muted || S.deaf)); } catch {} }
  schedule("user", "stage");
}
function toggleMute() {
  if (S.deaf) { S.deaf = false; S.muted = false; } else S.muted = !S.muted;
  afterAudioChange(); sfx(S.muted ? "mute" : "unmute");
}
function toggleDeaf() { S.deaf = !S.deaf; afterAudioChange(); sfx(S.deaf ? "deaf" : "undeaf"); }
async function refreshMic(quiet) {
  if (!V.channelId) return false;
  if (V.micBusy) return V.micBusy;            // duas trocas ao mesmo tempo deixariam um microfone aberto sem dono
  const cid = V.channelId;
  V.micBusy = (async () => {
    let s;
    try { s = await getMic(); }
    catch { if (!quiet) toast("Não foi possível acessar o microfone.", "error"); return false; }
    if (V.channelId !== cid) { stopMic(s); return false; }                 // saiu da call enquanto o microfone abria
    const old = V.mic, t = s.getAudioTracks()[0];
    V.mic = s;
    applyMic();
    await Rede.replace("mic", t, s);
    stopMic(old);
    attachMeter(S.me.id, s);
    emit("voice:update", { muted: S.muted || S.deaf });
    watchMic();
    return true;
  })();
  try { return await V.micBusy; } finally { V.micBusy = null; }
}

/* --- microfone que se recupera sozinho: fone desconectado, troca de aparelho, ligação do celular --- */
const MIC_RETRY = [300, 1500, 4000, 10000];
const micRaw = s => (s && (s._raw || s).getAudioTracks()[0]) || null;
// _ctx pausado: o aparelho continua "ligado", mas o som que sai para os outros é silêncio
const micPaused = () => !!(V.mic && V.mic._ctx && V.mic._ctx.state !== "running");
const micDead = () => { const t = micRaw(V.mic); return !t || t.readyState !== "live" || t.muted || micPaused(); };
// Identifica o microfone que o sistema usaria agora. O navegador não troca sozinho quando o padrão muda.
async function micWanted() {
  const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "audioinput");
  const d = (S.settings.inputId && list.find(x => x.deviceId === S.settings.inputId)) || list.find(x => x.deviceId === "default") || list[0];
  return d ? d.deviceId + "|" + d.groupId : "";
}
function watchMic() {
  clearTimeout(V.micT);
  const s = V.mic, t = micRaw(s);
  V.micHide = false;
  if (!t) { micBar(true); return; }
  if (s._watch) s._watch.abort();
  micBar(false);
  V.micTry = 0;
  s._watch = new AbortController();
  const opt = { signal: s._watch.signal };
  t.addEventListener("ended", () => healMic(0), opt);
  // "mute" aqui é o sistema cortando o som (ligação, outro app), não o botão de silenciar da Auryx
  t.addEventListener("mute", () => healMic(1500), opt);
  t.addEventListener("unmute", () => { clearTimeout(V.micT); V.micTry = 0; micBar(false); }, opt);
  if (s._ctx) s._ctx.addEventListener("statechange", () => { if (micPaused()) healMic(500); }, opt);
  micWanted().then(id => { if (V.mic === s) V.micId = id; }).catch(() => {});
}
function unwatchMic() { clearTimeout(V.micT); V.micTry = 0; micBar(false); }
function healMic(wait) {
  clearTimeout(V.micT);
  V.micT = setTimeout(async () => {
    if (!V.channelId) return;
    if (micPaused()) await Promise.race([V.mic._ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 1000))]);      // às vezes basta pedir para continuar
    if (!micDead()) { micBar(false); return; }
    micBar(true);
    if (document.hidden && micRaw(V.mic) && micRaw(V.mic).readyState === "live") return;   // em ligação no celular: tenta quando voltar para a tela
    const n = V.micTry || 0;
    if (await refreshMic(true) && !micDead()) { toast("Microfone religado.", "ok", 2200); return; }
    V.micTry = n + 1;
    if (V.channelId && n + 1 < MIC_RETRY.length) healMic(MIC_RETRY[n + 1]);
  }, wait == null ? MIC_RETRY[0] : wait);
}
function onDeviceChange() {
  clearTimeout(V.devT);
  V.devT = setTimeout(async () => {
    if (!V.channelId) return;
    if (micDead()) { V.micTry = 0; healMic(0); return; }
    const id = await micWanted().catch(() => "");
    if (id && V.micId && id !== V.micId) { V.micId = id; if (await refreshMic(true)) toast("Microfone trocado para o novo aparelho.", "info", 2600); }
  }, 700);                                    // conectar um fone dispara vários avisos seguidos
}
function micBar(show) {
  let el = $("#micBar");
  if (!show || !V.channelId && !V.joining) { if (el) el.remove(); return; }
  if (el || V.micHide) return;
  el = document.createElement("div");
  el.id = "micBar"; el.className = "mic-bar"; el.setAttribute("role", "status");
  el.innerHTML = `${ic("micOff", "sm")}<span><b>Seu microfone está mudo</b><small>Ninguém está ouvindo você</small></span><button class="btn sm primary" type="button" data-fix>Religar</button><button class="icon-btn" type="button" data-hide aria-label="Esconder aviso">${ic("x", "sm")}</button>`;
  el.querySelector("[data-hide]").onclick = () => { V.micHide = true; el.remove(); };
  el.querySelector("[data-fix]").onclick = async e => {
    const b = e.currentTarget;
    b.classList.add("loading");
    V.micTry = 0;
    const ok = await refreshMic();
    b.classList.remove("loading");
    if (ok && !micDead()) toast("Microfone religado.", "ok", 2200);
    else if (ok) micBar(true);
  };
  document.body.append(el);
}

/* --- transmissão de tela: só é codificada para quem assiste --- */
function preferCodec(tv, kind, order) {
  try {
    if (!tv || !tv.setCodecPreferences || !window.RTCRtpReceiver || !RTCRtpReceiver.getCapabilities) return;
    tv.setCodecPreferences(MD.sortCodecs(RTCRtpReceiver.getCapabilities(kind).codecs, order));
  } catch (e) { console.warn("[codec]", kind, e); }
}
/* Voz em rede ruim: RED manda cada pedacinho da fala junto com o anterior, então perder um pacote não corta a palavra.
   Dobra o tráfego da voz (que já é pequeno): fica só para calls de até 6 pessoas. */
function voiceCodec(p) {
  const people = [...S.voice.values()].filter(v => v.channelId === V.channelId).length;
  const tv = p.senders.mic && p.pc.getTransceivers().find(t => t.sender === p.senders.mic);
  preferCodec(tv, "audio", people <= 6 ? ["audio/red", "audio/opus"] : ["audio/opus"]);
}
const screenQ = () => QUALITY[V.screenCfg.quality] || QUALITY["1080"];
function viewerEnc(p) {
  const vt = V.screen && V.screen.getVideoTracks()[0], st = vt ? vt.getSettings() : {};
  return MD.screenEncoding({ q: screenQ(), srcH: st.height, viewer: p.viewer, viewers: V.viewers.size, still: V.still && !V.granted.size });
}
// "auto" se comporta como texto até o conteúdo começar a se mexer (vídeo, jogo)
const screenDetail = () => V.screenCfg.mode === "detail" || (V.screenCfg.mode === "auto" && !V.busy);
function addScreenTo(p) {
  if (!V.screen || p.senders.screen) return;
  const vt = V.screen.getVideoTracks()[0];
  if (!vt) return;
  const enc = { ...viewerEnc(p), priority: "high", networkPriority: "high" };
  const tv = p.pc.addTransceiver(vt, { direction: "sendonly", streams: [V.screen], sendEncodings: MD.layers(enc, false) });
  preferCodec(tv, "video", MD.codecOrder({ mode: V.screenCfg.mode, enc: V.encCaps, dec: p.viewer && p.viewer.dec, viewers: V.viewers.size, cores: navigator.hardwareConcurrency || 4 }));
  p.senders.screen = [tv];
  const at = V.screen.getAudioTracks()[0];
  if (at) p.senders.screen.push(p.pc.addTransceiver(at, { direction: "sendonly", streams: [V.screen] }));
  rebalance();
}
function removeScreenFrom(p) {
  for (const tv of p.senders.screen || []) {
    try { if (tv.stop) tv.stop(); else p.pc.removeTrack(tv.sender); } catch {}
  }
  delete p.senders.screen;
}
function rebalance() {
  if (!V.screen) return;
  for (const p of V.peers.values()) {
    const tv = p.senders.screen && p.senders.screen[0];
    if (!tv) continue;
    try {
      const prm = tv.sender.getParameters();
      if (!prm.encodings || !prm.encodings.length) continue;
      Object.assign(prm.encodings[0], viewerEnc(p));
      prm.degradationPreference = screenDetail() ? "maintain-resolution" : "maintain-framerate";
      tv.sender.setParameters(prm).catch(() => {});
    } catch {}
  }
}

/* --- camada de transporte ---
   A interface só fala com "Rede": publicar, trocar e retirar uma mídia, assistir alguém, pegar o que chegou.
   Hoje é a malha (cada um manda direto para os outros). Um servidor de mídia (SFU) entra como outro objeto com
   estas mesmas funções, escolhido pelo modo que o servidor informa (lib/ice.js) — sem mexer em botão nem em tela. */
const Malha = {
  publish(kind) { if (kind === "cam") for (const p of V.peers.values()) addCamTo(p); },   // a tela só vai para quem assiste (sinal "watch")
  unpublish(kind) {
    for (const p of V.peers.values()) {
      if (kind === "screen") { removeScreenFrom(p); continue; }
      const tv = p.senders.cam;
      if (tv) { try { tv.stop ? tv.stop() : p.pc.removeTrack(tv.sender); } catch {} delete p.senders.cam; }
    }
  },
  async replace(kind, track, stream) {
    for (const p of V.peers.values()) {
      const sender = kind === "mic" ? p.senders.mic : p.senders.cam && p.senders.cam.sender;
      if (sender) await sender.replaceTrack(track).catch(e => console.warn("[rede] troca de", kind, e));
      else if (kind === "mic" && p.tracksAdded) addMicTo(p, track, stream);
    }
  },
  subscribe(uid) { const p = peerByUser(uid); if (p) sendWatch(p); return !!p; },
  unsubscribe(uid, streamId) {
    const p = peerByUser(uid);
    if (!p) return;
    sig(p.sock, { unwatch: true });
    const au = p.audios.get(streamId);
    if (au) { au.pause(); au.srcObject = null; p.audios.delete(streamId); }
    p.streams.delete(streamId);
  },
  stream(uid, streamId) { const p = peerByUser(uid); return (p && p.streams.get(streamId)) || null; },
  tune: rebalance
};
const REDES = { malha: Malha };
const Rede = new Proxy({}, { get: (_t, k) => (REDES[S.callMode] || Malha)[k] });

/* --- ajuste contínuo: buffer de quem assiste e quadros por segundo de quem transmite --- */
function setBuffer(rec, ms) {
  try { if ("jitterBufferTarget" in rec) rec.jitterBufferTarget = ms; else if ("playoutDelayHint" in rec) rec.playoutDelayHint = ms / 1000; } catch {}
}
async function mediaTick() {
  if (V.ticking || !V.channelId) return;
  V.ticking = true;
  try { await tuneViewer(); await tuneScreen(); } catch (e) { console.warn("[midia]", e); } finally { V.ticking = false; }
}
async function tuneViewer() {
  for (const uid of V.watching) {
    const p = peerByUser(uid), st = S.voice.get(uid), stream = st && st.screen && Rede.stream(uid, st.screen), vt = stream && stream.getVideoTracks()[0];
    if (!vt) continue;
    let now = null;
    (await p.pc.getStats()).forEach(x => { if (x.type === "inbound-rtp" && x.kind === "video" && x.trackIdentifier === vt.id) now = { recv: x.packetsReceived || 0, lost: x.packetsLost || 0, freezes: x.freezeCount || 0, jitter: x.jitter || 0, fps: x.framesPerSecond }; });
    if (!now) continue;
    p.buf = MD.bufferTarget(p.buf, now, !!(V.controlling && V.controlling.uid === uid));
    for (const rec of p.pc.getReceivers()) if (stream.getTracks().includes(rec.track)) setBuffer(rec, p.buf.ms);   // imagem e som da tela andam juntos
  }
}
async function tuneScreen() {
  if (!V.screen || V.screenCfg.mode === "motion") return;
  const p = [...V.peers.values()].find(x => x.senders.screen && x.pc.connectionState === "connected");
  if (!p) { V.motion = null; return; }                                  // ninguém assistindo: nada está sendo codificado
  let out = null, fps = null;
  (await p.senders.screen[0].sender.getStats()).forEach(x => {
    if (x.type === "outbound-rtp") out = x;
    if (x.type === "media-source") fps = x.framesPerSecond == null ? 0 : x.framesPerSecond;
  });
  if (!out || !out.frameWidth) return;
  V.motion = (V.motionOf === p ? V.motion : null) || new MD.Motion();
  V.motionOf = p;
  const m = V.motion.feed({ t: out.timestamp / 1000, bytes: out.bytesSent || 0, frames: out.framesEncoded || 0, w: out.frameWidth, h: out.frameHeight, fps });
  if (m.still === !!V.still && m.busy === !!V.busy) return;
  V.still = m.still;
  if (m.busy !== !!V.busy) {
    V.busy = m.busy;
    const vt = V.screen.getVideoTracks()[0];
    if (vt && "contentHint" in vt) vt.contentHint = screenDetail() ? "detail" : "motion";
  }
  Rede.tune();
}
async function startScreen(cfg) {
  const native = ANDROID && ANDROID.startScreen;
  if (!native && (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia)) {
    toast(/Android/i.test(navigator.userAgent) ? "Para transmitir a tela no Android, use o app Auryx Nexos para Android (Configurações › Baixar o app)." : "Seu navegador não permite compartilhar a tela.", "error", 6000);
    return;
  }
  if (!V.channelId) { toast("Entre em uma sala de voz para transmitir.", "warn"); return; }
  const q = QUALITY[cfg.quality] || QUALITY["1080"], cid = V.channelId;
  let stream;
  try {
    stream = native ? await androidScreenStream(q, cfg.audio) : await navigator.mediaDevices.getDisplayMedia({
      video: { width: { ideal: q.w, max: q.w }, height: { ideal: q.h, max: q.h }, frameRate: { ideal: q.fps, max: q.fps } },
      audio: cfg.audio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true, suppressLocalAudioPlayback: false } : false,
      selfBrowserSurface: "exclude", surfaceSwitching: "include", systemAudio: cfg.audio ? "include" : "exclude"
    });
  } catch (e) {
    if (e.name !== "NotAllowedError" && e.name !== "AbortError") toast("Não foi possível compartilhar a tela.", "error");
    return;
  }
  if (!V.channelId) { stream.getTracks().forEach(t => t.stop()); return; }
  // garante que o som capturado não traga as vozes da call de volta (eco)
  for (const t of stream.getAudioTracks()) { try { await t.applyConstraints({ restrictOwnAudio: true }); } catch {} }
  if (cfg.audio && stream.getAudioTracks().length && !native && !(await ownAudioSafe(stream))) {
    // o som do PC inteiro levaria as vozes da call de volta para todo mundo (voz duplicada): manda só a imagem
    stream.getAudioTracks().forEach(t => { t.stop(); stream.removeTrack(t); });
    toast("Som do PC desligado nesta transmissão: no seu Windows ele levaria as vozes da call junto (eco). Para mandar som, transmita uma aba do navegador ou use o Windows 11.", "warn", 9000);
  }
  if (V.channelId !== cid) { stream.getTracks().forEach(t => t.stop()); if (stream._stopNative) stream._stopNative(); return; }      // saiu da call enquanto isso
  const vt = stream.getVideoTracks()[0];
  if ("contentHint" in vt) vt.contentHint = cfg.mode === "motion" ? "motion" : "detail";
  stream.getAudioTracks().forEach(t => { if ("contentHint" in t) t.contentHint = "music"; });
  vt.addEventListener("ended", () => stopScreen());
  if (V.screen) stopScreen(true);
  V.screen = stream;
  V.screenCfg = cfg;
  V.encCaps = await MD.probe("enc", q).catch(() => ({}));
  if (V.screen !== stream) return;                       // parou enquanto conferia a placa de vídeo
  await emit("voice:update", { screen: stream.id });
  sfx("live");
  toast("Você está ao vivo! A transmissão só é enviada para quem assiste.", "ok", 4000);
  if (S.view !== "stage" || S.channelId !== V.channelId) openChannel(V.channelId, false);
  renderAll();
}
// O som capturado pode trazer as vozes da call de volta? Aba do navegador: nunca.
// Tela/janela inteira: só é seguro onde o sistema separa o som do próprio app (Windows 11+, macOS).
async function ownAudioSafe(stream) {
  const at = stream.getAudioTracks()[0];
  if (!at) return true;
  const surface = (stream.getVideoTracks()[0] && stream.getVideoTracks()[0].getSettings().displaySurface) || "";
  if (surface === "browser") return true;
  const D = window.nexoraDesktop;
  if (D && D.winBuild) return D.winBuild >= 22000;
  const sup = navigator.mediaDevices.getSupportedConstraints ? navigator.mediaDevices.getSupportedConstraints() : {};
  if (!sup.restrictOwnAudio) return false;
  if (!/Windows/i.test(navigator.userAgent)) return /Mac/i.test(navigator.userAgent);
  try {
    const v = await navigator.userAgentData.getHighEntropyValues(["platformVersion"]);
    return parseInt(v.platformVersion, 10) >= 13;       // 13+ = Windows 11
  } catch { return false; }
}
function stopScreen(silent) {
  if (!V.screen) return;
  for (const sock of [...V.granted.keys()]) endGrant(sock);
  Rede.unpublish("screen");
  V.still = V.busy = false; V.motion = V.motionOf = null;
  V.screen.getTracks().forEach(t => t.stop());
  if (V.screen._stopNative) V.screen._stopNative();
  V.screen = null;
  V.viewers.clear();
  if (!silent) { emit("voice:update", { screen: null }); sfx("unlive"); renderAll(); }
}

/* ------------------------------------------------------------------ */
/* App Android: tela transmitida pelo próprio Android (MediaProjection)*/
/* O app manda quadros JPEG; aqui eles viram um vídeo de verdade      */
/* (canvas → captureStream) que segue pelo WebRTC como qualquer tela. */
/* ------------------------------------------------------------------ */
/* Som do celular (Android 10+): o app manda PCM; aqui vira uma faixa de áudio para o WebRTC.
   Um buffer curto (~0,1 s) mantém o som junto com a imagem. */
function androidScreenAudio() {
  if (!ANDROID || !ANDROID.screenAudio || !ANDROID.audio) return null;
  try { if (ANDROID.screenAudioSupported && !ANDROID.screenAudioSupported()) return null; } catch { return null; }
  let ctx;
  try { ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" }); } catch { try { ctx = new AudioContext(); } catch { return null; } }
  const rate = ctx.sampleRate === 44100 ? 44100 : 48000;
  const N = rate * 2, L = new Float32Array(N), R = new Float32Array(N);
  let w = 0, r = 0;
  const filled = () => (w - r + N) % N;
  const sp = ctx.createScriptProcessor(2048, 1, 2), dest = ctx.createMediaStreamDestination();
  sp.onaudioprocess = e => {
    const oL = e.outputBuffer.getChannelData(0), oR = e.outputBuffer.getChannelData(1), n = oL.length;
    if (filled() > rate * 0.3) r = (w - Math.round(rate * 0.1) + N) % N;    // atrasou: pula para perto do agora
    for (let i = 0; i < n; i++) {
      if (r === w) { oL[i] = 0; oR[i] = 0; continue; }
      oL[i] = L[r]; oR[i] = R[r]; r = (r + 1) % N;
    }
  };
  sp.connect(dest);
  ctx.resume().catch(() => {});
  const pull = setInterval(() => {
    let b64 = "";
    try { b64 = ANDROID.audio(); } catch {}
    if (!b64) return;
    const bin = atob(b64), n = bin.length >> 2;
    for (let i = 0; i < n; i++) {
      const k = i << 2;
      let l = bin.charCodeAt(k) | (bin.charCodeAt(k + 1) << 8), rr = bin.charCodeAt(k + 2) | (bin.charCodeAt(k + 3) << 8);
      if (l > 32767) l -= 65536;
      if (rr > 32767) rr -= 65536;
      L[w] = l / 32768; R[w] = rr / 32768; w = (w + 1) % N;
      if (w === r) r = (r + 1) % N;
    }
  }, 40);
  return {
    rate, track: dest.stream.getAudioTracks()[0],
    stop() { clearInterval(pull); try { sp.disconnect(); } catch {} ctx.close().catch(() => {}); }
  };
}
function androidScreenStream(q, wantAudio) {
  return new Promise((resolve, reject) => {
    const fps = Math.min(q.fps, 30);
    const snd = wantAudio ? androidScreenAudio() : null;
    try { if (ANDROID.screenAudio) ANDROID.screenAudio(!!snd, snd ? snd.rate : 48000); } catch {}
    window.__axScreenResult = ok => {
      window.__axScreenResult = null;
      if (!ok) { if (snd) snd.stop(); const e = new Error("negado"); e.name = "NotAllowedError"; reject(e); return; }
      const cv = document.createElement("canvas");
      cv.width = 1280; cv.height = 720;
      const g = cv.getContext("2d");
      const stream = cv.captureStream(0);
      const vtr = stream.getVideoTracks()[0];
      if (vtr && "contentHint" in vtr) vtr.contentHint = "motion";
      let busy = false, alive = true, sized = false;
      const toBlob = b64 => fetch("data:image/jpeg;base64," + b64).then(r => r.blob());
      const pull = setInterval(async () => {
        if (busy || !alive) return;
        let b64 = "";
        try { b64 = ANDROID.frame(); } catch {}
        if (!b64) return;
        busy = true;
        try {
          const bmp = await createImageBitmap(await toBlob(b64));
          if (!sized || cv.width !== bmp.width || cv.height !== bmp.height) { cv.width = bmp.width; cv.height = bmp.height; sized = true; }
          g.drawImage(bmp, 0, 0);
          if (vtr && vtr.requestFrame) vtr.requestFrame();
          bmp.close && bmp.close();
        } catch {}
        busy = false;
      }, Math.max(15, Math.round(500 / fps)));
      // o usuário pode parar pela notificação do Android
      const watch = setInterval(() => { let on = true; try { on = ANDROID.screenActive(); } catch {} if (!on && alive) stopScreen(); }, 1000);
      if (snd && snd.track) stream.addTrack(snd.track);
      stream._stopNative = () => { alive = false; clearInterval(pull); clearInterval(watch); if (snd) snd.stop(); try { ANDROID.stopScreen(); } catch {} };
      resolve(stream);
    };
    try { ANDROID.startScreen(q.w, q.h, fps); } catch (e) { window.__axScreenResult = null; if (snd) snd.stop(); reject(e); }
  });
}

/* ------------------------------------------------------------------ */
/* Segundo plano: a chamada continua com a tela bloqueada              */
/* ------------------------------------------------------------------ */
let keepAlive = null;
const MS_ACTIONS = ["hangup", "togglemicrophone", "stop", "pause", "play"];
function callBackground(on) {
  const c = on ? chan(V.channelId) : null, s = on ? S.servers.get(V.serverId) : null;
  if (ANDROID && ANDROID.callState) { try { ANDROID.callState(!!on, on ? `${c ? c.name : "Sala de voz"} · ${s ? s.name : ""}` : ""); } catch {} }
  if ("mediaSession" in navigator) {
    const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
    try {
      if (on) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: `Em chamada: ${c ? c.name : "sala de voz"}`, artist: s ? s.name : "Auryx Nexos", album: "Auryx Nexos", artwork: [{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }] });
        navigator.mediaSession.playbackState = "playing";
        set("hangup", () => leaveVoice()); set("stop", () => leaveVoice());
        set("togglemicrophone", () => toggleMute()); set("pause", () => toggleMute()); set("play", () => toggleMute());
        try { navigator.mediaSession.setMicrophoneActive(!(S.muted || S.deaf)); } catch {}
      } else {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = "none";
        MS_ACTIONS.forEach(a => set(a, null));
      }
    } catch {}
  }
  // um "som" silencioso mantém a página como mídia tocando: o celular não congela a chamada
  if (on && !keepAlive && V.ctx) {
    try {
      const dest = V.ctx.createMediaStreamDestination(), g = V.ctx.createGain(), o = V.ctx.createOscillator();
      g.gain.value = 0.00001; o.connect(g).connect(dest); o.start();
      const a = new Audio(); a.srcObject = dest.stream; a.play().catch(() => {});
      keepAlive = { a, o };
    } catch {}
  }
  if (!on && keepAlive) { try { keepAlive.o.stop(); keepAlive.a.pause(); keepAlive.a.srcObject = null; } catch {} keepAlive = null; }
}

/* ------------------------------------------------------------------ */
/* Notificações push (chegam com o app fechado)                        */
/* ------------------------------------------------------------------ */
const b64ToU8 = s => { const p = "=".repeat((4 - (s.length % 4)) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const pushSupported = () => !LOCAL && !ANDROID && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function setupPush(ask) {
  if (!pushSupported()) return false;
  try {
    if (Notification.permission === "default" && ask) await Notification.requestPermission();
    if (Notification.permission !== "granted") return false;
    const reg = await navigator.serviceWorker.ready;
    const k = await emit("push:key", {});
    if (!k.key) return false;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(k.key) });
    const r = await emit("push:sub", { sub: sub.toJSON() });
    if (!r.error) { S.settings.notify = true; saveSettings(); }
    return !r.error;
  } catch (e) { console.warn("[push]", e); return false; }
}
// o app abriu da cópia guardada e o servidor tem versão nova: oferece atualizar (sem interromper a call)
function showUpdateBar() {
  if ($("#updBar")) return;
  const el = document.createElement("div");
  el.id = "updBar";
  el.className = "upd-bar";
  el.innerHTML = `${ic("sparkles", "sm")}<span>Nova versão da Auryx Nexos disponível</span><button class="btn sm primary" type="button">Atualizar</button><button class="icon-btn" type="button" aria-label="Depois">${ic("x", "sm")}</button>`;
  el.querySelector(".btn").onclick = () => { if (V.channelId && !confirm("Atualizar agora vai sair da chamada. Continuar?")) return; location.reload(); };
  el.querySelector(".icon-btn").onclick = () => el.remove();
  document.body.append(el);
}
function openFromUrl(url) {
  try {
    const u = new URL(url, location.origin), c = u.searchParams.get("c"), a = u.searchParams.get("abrir"), call = u.searchParams.get("atender");
    if (call && S.dms.get(call)) { stopRing(); if ([...S.voice.values()].some(v => v.channelId === call)) openDMCall(call); else openDM(call); return; }
    if (c && isTicket(c)) openTicket(c.slice(2));
    else if (c && chan(c)) openChannel(c);
    else if (a === "amigos") goFriends();
    else if (a === "premium") goPremium();
    else if (a === "jogos") goGames();
  } catch {}
}
async function applyScreenQuality() {
  const vt = V.screen && V.screen.getVideoTracks()[0];
  if (!vt) return;
  const q = screenQ();
  V.still = V.busy = false; V.motion = null;
  if ("contentHint" in vt) vt.contentHint = screenDetail() ? "detail" : "motion";
  try { await vt.applyConstraints({ width: { max: q.w }, height: { max: q.h }, frameRate: { max: q.fps } }); } catch {}
  Rede.tune();
  toast(`Qualidade: ${q.label} · ${q.fps} FPS`, "ok");
  schedule("stage");
}
function watch(uid) {
  const st = S.voice.get(uid), p = peerByUser(uid);
  if (!st || !st.screen || !p) { toast("Ainda conectando com essa pessoa — tente de novo em instantes.", "warn"); return; }
  V.watching.add(uid);
  Rede.subscribe(uid);
  V.focus = uid + ":screen";
  schedule("stage");
}
function unwatch(uid) {
  if (V.controlling && V.controlling.uid === uid) stopControlling();
  if (V.ctrlAsk === uid) V.ctrlAsk = null;
  V.watching.delete(uid);
  const st = S.voice.get(uid);
  Rede.unsubscribe(uid, st && st.screen);
  if (V.focus === uid + ":screen") V.focus = null;
  schedule("stage");
  updateMini();
}

/* --- câmera --- */
function addCamTo(p) {
  if (!V.cam || p.senders.cam) return;
  const t = V.cam.getVideoTracks()[0];
  if (!t) return;
  p.senders.cam = p.pc.addTransceiver(t, { direction: "sendonly", streams: [V.cam], sendEncodings: [{ maxBitrate: 600000, maxFramerate: 24 }] });
  preferCodec(p.senders.cam, "video", ["video/H264", "video/VP8", "video/VP9"]);
}
async function toggleCam() {
  if (!V.channelId) { toast("Entre em uma sala de voz para ligar a câmera.", "warn"); return; }
  if (V.cam) { stopCam(); return; }
  if (V.camBusy) return;                     // segundo clique enquanto a câmera abre: antes ligava duas, e uma ficava acesa sem dono
  const cid = V.channelId;
  V.camBusy = true;
  try {
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ video: camConstraints(V.camFacing || "user"), audio: false }); }
    catch { toast("Câmera indisponível.", "error"); return; }
    if (V.channelId !== cid) { s.getTracks().forEach(t => t.stop()); return; }      // saiu da call enquanto a câmera abria
    V.cam = s;
  } finally { V.camBusy = false; }
  const t = V.cam.getVideoTracks()[0], mine = V.cam;
  if ("contentHint" in t) t.contentHint = "motion";
  t.addEventListener("ended", () => stopCam());
  await emit("voice:update", { cam: V.cam.id });
  if (V.cam !== mine) return;                // desligou enquanto avisava o servidor
  Rede.publish("cam");
  renderAll();
}
function camConstraints(facing, exact) {
  return { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 }, facingMode: exact ? { exact: facing } : { ideal: facing } };
}
// Celular: o botão "Virar" só aparece onde dá para trocar entre câmera frontal e traseira
function canFlipCam() { return !!V.cam && (matchMedia("(pointer: coarse)").matches || !!ANDROID); }
let flippingCam = false;
async function flipCam() {
  if (!V.cam || flippingCam) return;
  flippingCam = true;
  const next = (V.camFacing || "user") === "user" ? "environment" : "user";
  const old = V.cam.getVideoTracks()[0];
  try {
    // muitos celulares não abrem duas câmeras ao mesmo tempo: solta a atual antes de abrir a outra
    if (old) old.stop();
    let fresh;
    try { fresh = await navigator.mediaDevices.getUserMedia({ video: camConstraints(next, true), audio: false }); }
    catch { fresh = await navigator.mediaDevices.getUserMedia({ video: camConstraints(next), audio: false }); }
    const t = fresh.getVideoTracks()[0];
    if (!V.cam) { fresh.getTracks().forEach(x => x.stop()); return; }   // desligou a câmera enquanto trocava
    if ("contentHint" in t) t.contentHint = "motion";
    t.addEventListener("ended", () => stopCam());
    // mesma MediaStream e mesmos transceivers: quem assiste continua recebendo sem renegociar
    if (old) V.cam.removeTrack(old);
    V.cam.addTrack(t);
    await Rede.replace("cam", t);
    V.camFacing = next;
    toast(next === "user" ? "Câmera frontal." : "Câmera traseira.", "ok", 1800);
  } catch {
    // não conseguiu abrir a outra câmera: volta para a que estava
    try {
      const back = await navigator.mediaDevices.getUserMedia({ video: camConstraints(V.camFacing || "user"), audio: false });
      const t = back.getVideoTracks()[0];
      if (V.cam && t) {
        if (old) V.cam.removeTrack(old);
        V.cam.addTrack(t);
        t.addEventListener("ended", () => stopCam());
        await Rede.replace("cam", t);
      }
    } catch { stopCam(); }
    toast("Não foi possível virar a câmera.", "error");
  } finally {
    flippingCam = false;
    renderAll();
  }
}
function stopCam(silent) {
  if (!V.cam) return;
  Rede.unpublish("cam");
  V.cam.getTracks().forEach(t => t.stop());
  V.cam = null;
  if (!silent) { emit("voice:update", { cam: null }); renderAll(); }
}

/* ------------------------------------------------------------------ */
/* Controle remoto e co-op pela tela                                   */
/* O vídeo vai pelo WebRTC; mouse/teclado/controle vão por um canal de */
/* dados direto entre os dois PCs. Quem transmite precisa da Auryx Nexos    */
/* Agente aberto e aceitar o pedido — nada acontece sem permissão.     */
/* ------------------------------------------------------------------ */
// ver = versão do agente (2 = controles virtuais + mouse relativo); pad = "ok" | "nodriver" | "erro" | ""
const AG = { ws: null, ver: 0, pad: "" };
const agentOk = () => !!(AG.ws && AG.ws.readyState === 1);
const VIGEM_URL = "https://github.com/nefarius/ViGEmBus/releases/latest";
const padReady = () => agentOk() && AG.pad === "ok";
// App de PC novo: o driver de controles (ViGEmBus) vem dentro do app — "Ativar controles" instala com um clique
const padCanInstall = () => !!(DESKTOP && DESKTOP.installPadDriver);
// Agente velho (app de PC até 3.0.8 ou Agente baixado antes): não lista nem reordena controles e às vezes nem cria controle.
// O problema aí NÃO é o driver — é o agente; então o aviso manda atualizar o app/agente, não baixar o ViGEmBus.
const agentOld = () => agentOk() && AG.ver < 3;
const deskVer = () => (/AuryxDesktop\/([\d.]+)/.exec(navigator.userAgent) || [])[1] || "";
const agentOldMsg = () => DESKTOP
  ? `Seu app de PC${deskVer() ? ` (versão ${deskVer()})` : ""} é antigo e o controle remoto que vem dentro dele não usa os controles de verdade. Baixe e instale a versão nova por cima — não perde nada, nem o login. (O driver não é o problema.)`
  : "Seu Agente Auryx é antigo. Feche a janela dele, baixe o novo aqui e abra de novo (o driver não é o problema).";
const agentUpdBtn = () => DESKTOP
  ? `<a class="btn sm primary" href="${DESKTOP_URL}" target="_blank" rel="noopener">${ic("arrowDown", "sm")}Baixar app de PC novo</a>`
  : `<a class="btn sm primary" href="/agente/Auryx-Agente.zip" download>${ic("arrowDown", "sm")}Baixar o Agente novo</a>`;
const padDriverBtn = (cls = "btn sm primary") => padCanInstall()
  ? `<button class="${cls}" data-act="pad-install">${ic("gamepad", "sm")}Ativar controles</button>`
  : `<a class="${cls}" href="${VIGEM_URL}" target="_blank" rel="noopener">${ic("arrowDown", "sm")}Baixar ViGEmBus</a>`;
async function padInstall() {
  if (!padCanInstall()) { window.open(VIGEM_URL, "_blank", "noopener"); return; }
  if (V.padInstalling) return;
  V.padInstalling = true;
  $$('[data-act="pad-install"]').forEach(b => b.classList.add("loading"));
  toast("Ativando os controles… se o Windows perguntar se pode fazer alterações, clique em Sim.", "info", 9000);
  let r;
  // já instalado e rodando: não roda o instalador de novo, só faz o agente enxergar
  const ja = DESKTOP.padDriverState ? await DESKTOP.padDriverState().catch(() => "") : "";
  if (ja === "ok") r = { ok: true, reboot: false };
  else try { r = await DESKTOP.installPadDriver(); } catch (e) { r = { ok: false, msg: e.message }; }
  V.padInstalling = false;
  $$('[data-act="pad-install"]').forEach(b => b.classList.remove("loading"));
  if (r.cancelled) return toast("Não ativou: o Windows precisa do seu Sim para instalar o driver. Clique em Ativar controles de novo quando quiser.", "warn", 8000);
  if (!r.ok) return toast(`Não deu para ativar os controles (${r.msg || "código " + r.code}). Tente de novo ou reinicie o PC.`, "error", 9000);
  if (r.reboot) return toast("Driver instalado! Reinicie o PC uma vez e os controles do co-op passam a funcionar.", "ok", 12000);
  // driver pronto: o agente confere de novo, sem derrubar quem já está jogando
  if (agentOk()) {
    agentSend("pc");
    for (let i = 0; i < 20 && AG.pad !== "ok"; i++) await new Promise(res => setTimeout(res, 150));
  } else { try { await agentConnect(); } catch {} }
  if (AG.pad === "ok") padDriverReady();
  const good = AG.pad === "ok" || !agentOk();
  toast(good ? "🎮 Controles ativados! Cada amigo vai aparecer no jogo como um controle de Xbox (Jogador 2, 3…)." : "Driver instalado, mas o agente ainda não enxergou. Reinicie o PC se não funcionar.", good ? "ok" : "warn", 8000);
  if (V.remoteRerender && $("[data-pad-check]")) V.remoteRerender();   // tela Configurações › Controle remoto aberta
}
function padAskActivate(name) {
  if (V.padAsked) return;
  V.padAsked = true;
  modal({
    title: "Ativar controles neste PC?", sub: `Para o controle de ${esc(name)} funcionar no jogo como outro jogador.`,
    body: `<p style="margin:0 0 10px">O driver de controles já vem dentro do app. Clique em <b>Ativar</b> e responda <b>Sim</b> quando o Windows perguntar. É uma vez só — nos próximos co-ops já está pronto.</p>
      <div class="hint" style="margin:0">Sem isso, o controle do amigo não funciona (só o teclado dele).</div>
      <div class="modal-foot"><button class="btn ghost" data-no>Agora não</button><button class="btn primary" data-yes>${ic("gamepad", "sm")}Ativar</button></div>`,
    onMount(m, close) {
      m.querySelector("[data-no]").onclick = close;
      m.querySelector("[data-yes]").onclick = () => { close(); padInstall(); };
    }
  });
}
// quem já está jogando sem controle passa a ter controle de verdade na hora
function padDriverReady() {
  for (const [sock, g] of V.granted) {
    if (g.pad) continue;
    g.pad = true;
    sig(sock, { ctrlGrant: g.mode, pad: 2 });
  }
  padPanelDraw();
  renderCtrlBar();
}
// No app de PC o agente já vem embutido: o app abre ele sozinho, escondido.
async function agentConnect(code) {
  if (agentOk()) return;
  if (DESKTOP && DESKTOP.startAgent) {
    const c = await DESKTOP.startAgent();
    for (let i = 0; i < 16; i++) {
      try { await agentConnectRaw(c); return; } catch { await new Promise(r => setTimeout(r, 600)); }
    }
    throw new Error("Não foi possível iniciar o controle remoto do app.");
  }
  return agentConnectRaw(code || S.settings.agentCode);
}
function agentConnectRaw(code) {
  return new Promise((res, rej) => {
    if (agentOk()) return res();
    if (!code) return rej(new Error("Abra o Agente Auryx e digite o código em Configurações › Controle remoto."));
    let ws;
    try { ws = new WebSocket(`ws://127.0.0.1:47800/?t=${encodeURIComponent(code)}`); }
    catch { return rej(new Error("O navegador bloqueou a conexão com o Agente Auryx.")); }
    const t = setTimeout(() => { try { ws.close(); } catch {} rej(new Error("Agente Auryx não respondeu. Ele está aberto?")); }, 4000);
    let helloWait = 0;
    const done = () => { clearTimeout(helloWait); helloWait = -1; res(); renderCtrlBar(); };
    ws.onopen = () => {
      clearTimeout(t); AG.ws = ws; AG.ver = 0; AG.pad = "";
      helloWait = setTimeout(done, 1500);       // agente antigo não se apresenta: segue sem controle virtual
    };
    ws.onmessage = e => {
      const line = String(e.data || "");
      if (line.startsWith("hello ")) {
        AG.ver = parseInt(line.split(" ")[1], 10) || 1;
        AG.pad = (/pad=(\w+)/.exec(line) || [])[1] || "";
        if (helloWait !== -1) done();
      } else for (const l of line.split("\n")) onAgentMsg(l);
    };
    ws.onerror = () => { clearTimeout(t); rej(new Error("Agente Auryx não encontrado ou código errado.")); };
    ws.onclose = () => {
      if (AG.ws !== ws) return;
      AG.ws = null; AG.ver = 0;
      V.padUsed.clear(); V.padPlayer.clear(); V.padBusy = null; AG.list = null;
      if (V.granted.size) { for (const sock of [...V.granted.keys()]) endGrant(sock); toast("O Agente Auryx foi fechado — controle encerrado.", "warn"); }
    };
  });
}
// respostas do agente sobre os controles virtuais: "pad <vaga> ok <jogador>" ou "pad <vaga> erro <motivo>"
function onAgentMsg(line) {
  const a = line.split(" ");
  // "pads a b c d": o que o Windows tem em cada número de jogador (agente v3, para a aba Controles)
  if (a[0] === "padst") { AG.pad = a[1] || ""; if (AG.pad === "ok") padDriverReady(); return; }
  if (a[0] === "pads") { AG.list = a.slice(1, 5); AG.listAt = Date.now(); padPanelDraw(); return; }
  if (a[0] !== "pad") return;
  const slot = +a[1];
  const quiet = V.padBusy && V.padBusy.has(slot);          // resposta de "Aplicar ordem": sem avisos repetidos
  if (quiet) V.padBusy.delete(slot);
  const last = quiet && !V.padBusy.size;                   // última resposta: resumo depois de gravar o número
  try { padReply(a, slot, quiet); } finally { if (last) padOrderDone(); }
}
function padReply(a, slot, quiet) {
  for (const [sock, g] of V.granted) {
    if (!g.pads) continue;
    for (const [i, s] of g.pads) {
      if (s !== slot) continue;
      const name = user(g.uid).username;
      if (a[2] === "ok") {
        const player = +a[3] >= 0 ? +a[3] + 1 : 0;
        V.padPlayer.set(slot, player);
        if (!quiet) toast(`🎮 Controle de ${name} conectado no seu PC${player ? ` como Jogador ${player}` : ""}. Veja em Controles.`, "ok", 5000);
        sig(sock, { ctrlPad: { i, ok: true, player, quiet } });
      } else {
        toast(`Não deu para criar o controle virtual de ${name}: ${a.slice(3).join(" ") || "erro"}. Reinstale o ViGEmBus e reinicie o PC.`, "warn", 7000);
        sig(sock, { ctrlPad: { i, ok: false } });
        g.pads.delete(i); V.padUsed.delete(s); V.padPlayer.delete(s);
      }
      padPanelDraw();
      renderCtrlBar();
      return;
    }
  }
}
// vaga do agente (0–3) para o controle número i de quem joga junto; o Windows aceita no máximo 4 controles
function padSlot(g, i) {
  g.pads = g.pads || new Map();
  if (g.pads.has(i)) return g.pads.get(i);
  for (let s = 0; s < 4; s++) if (!V.padUsed.has(s)) { V.padUsed.add(s); g.pads.set(i, s); return s; }
  if (!g.padFull) { g.padFull = true; toast("Limite de 4 controles virtuais atingido.", "warn"); }
  return -1;
}
function freePads(g) {
  if (!g || !g.pads) return;
  for (const s of g.pads.values()) { agentSend(`px ${s}`); V.padUsed.delete(s); V.padPlayer.delete(s); }
  g.pads.clear();
  padPanelDraw();
}
const agentSend = line => { if (agentOk()) AG.ws.send(line); };

/* --- Aba Controles (quem transmite): ver os controles, identificar e escolher Jogador 1, 2, 3… --- */
// a pessoa que joga junto conta quais controles tem (nome e número)
function onCtrlPads(p, list) {
  const g = V.granted.get(p.sock);
  if (!g || !Array.isArray(list)) return;
  const prev = (g.info || []).length;
  g.info = list.slice(0, 4).map(x => ({ i: Math.round(+x.i), name: String(x.name || "").slice(0, 48), std: !!x.std }))
    .filter(x => x.i >= 0 && x.i <= 3);
  if (g.pad && g.info.length > 1 && g.info.length > prev && !V.padPanel) toast(`${user(g.uid).username} tem ${g.info.length} controles. Em 🎮 Controles você escolhe quem é o Jogador 1, 2…`, "info", 7000);
  padPanelDraw();
}
const padKey = e => `${e.g.uid}|${e.i}`;
// todos os controles de quem joga junto, na ordem da aba (sem mexer: na ordem de jogador atual)
function padEntries() {
  const out = [];
  for (const [sock, g] of V.granted) {
    if (!g.pad) continue;
    const seen = new Set();
    for (const x of g.info || []) { out.push({ sock, g, i: x.i, name: x.name || `Controle ${x.i + 1}` }); seen.add(x.i); }
    for (const i of (g.pads || new Map()).keys()) if (!seen.has(i)) { out.push({ sock, g, i, name: i === KB_PAD ? "Teclado usado como controle" : `Controle ${i + 1}` }); seen.add(i); }
  }
  const player = e => { const s = e.g.pads && e.g.pads.get(e.i); const n = s === undefined ? 0 : V.padPlayer.get(s) || 0; return n || 99; };
  if (!V.padOrderTouched) out.sort((a, b) => player(a) - player(b) || V.padOrder.indexOf(padKey(a)) - V.padOrder.indexOf(padKey(b)));
  for (const e of out) if (!V.padOrder.includes(padKey(e))) V.padOrder.push(padKey(e));
  if (V.padOrderTouched) out.sort((a, b) => V.padOrder.indexOf(padKey(a)) - V.padOrder.indexOf(padKey(b)));
  else V.padOrder = out.map(padKey).concat(V.padOrder.filter(k => !out.some(e => padKey(e) === k)));
  return out;
}
function padPanelHTML() {
  const now = Date.now();
  const dot = on => `<i class="padp-dot${on ? " on" : ""}" title="${on ? "mexendo agora" : "parado"}"></i>`;
  let h = `<span class="label">Neste PC (o seu)</span>`;
  if (!agentOk()) h += `<div class="padp-empty">O Agente Auryx não está conectado.</div>`;
  else if (AG.ver < 3) h += `<div class="padp-empty">⚠️ ${esc(agentOldMsg())}<div style="margin-top:8px">${agentUpdBtn()}</div></div>`;
  else if (AG.pad !== "ok") h += `<div class="padp-empty">⚠️ Os controles de quem joga junto ainda não estão ativados neste PC.${padCanInstall() ? " É um clique (o Windows pede um Sim, uma vez só)." : " Instale o driver gratuito ViGEmBus e reinicie o PC — ou use o app de PC, que ativa com um clique."}<div style="margin-top:8px">${padDriverBtn()}</div></div>`;
  else {
    const phys = (AG.list || []).map((v, n) => ({ v, n })).filter(x => x.v && x.v[0] === "f");
    h += phys.length ? phys.map(x => `<div class="padp-row me">${dot(+x.v.slice(1) !== 0)}<b class="padp-pl">Jogador ${x.n + 1}</b><span><span><b>Seu controle</b><small>ligado neste PC (de quem transmite)</small></span></span></div>`).join("")
      : `<div class="padp-empty">Nenhum controle ligado neste PC${AG.list ? "" : " (lendo…)"} — quem joga junto começa no Jogador 1.</div>`;
  }
  const ents = padEntries();
  h += `<span class="label" style="margin-top:14px">Quem joga junto — ordem dos jogadores</span>`;
  if (!ents.length) h += `<div class="padp-empty">Ninguém ligou um controle ainda. Quando a pessoa ligar o controle, ele aparece aqui.</div>`;
  ents.forEach((e, n) => {
    const s = e.g.pads && e.g.pads.get(e.i), off = e.g.off && e.g.off.has(e.i);
    const pl = s === undefined ? 0 : V.padPlayer.get(s) || 0;
    const busy = V.padBusy && s !== undefined && V.padBusy.has(s);
    const st = off ? "Desligado" : busy ? "Trocando…" : pl ? `Jogador ${pl}` : s !== undefined ? "Conectando…" : "Esperando apertar um botão";
    const u = user(e.g.uid), k = esc(padKey(e));
    h += `<div class="padp-row${off ? " off" : ""}">${dot(!off && now - (e.g.act.get(e.i) || 0) < 400)}<b class="padp-pl${pl && !off ? "" : " dim"}">${esc(st)}</b>
      <span>${avatar(u, 22)}<span><b>${esc(u.username)} · ${e.i === KB_PAD ? "teclado" : `controle ${e.i + 1}`}</b><small>${esc(e.name)}</small></span></span>
      <span class="padp-btns">
        <button class="icon-btn sm" data-pp="up" data-k="${k}" ${n === 0 ? "disabled" : ""} data-tip="Subir (jogador antes)">${ic("arrowUp", "sm")}</button>
        <button class="icon-btn sm" data-pp="down" data-k="${k}" ${n === ents.length - 1 ? "disabled" : ""} data-tip="Descer (jogador depois)">${ic("arrowDown", "sm")}</button>
        ${e.i === KB_PAD ? "" : `<button class="btn sm" data-pp="buzz" data-k="${k}" data-tip="Faz o controle da pessoa vibrar">Identificar</button>`}
        <button class="btn sm${off ? " primary" : ""}" data-pp="off" data-k="${k}">${off ? "Ligar" : "Desligar"}</button>
      </span></div>`;
  });
  const can = agentOk() && AG.ver >= 3 && AG.pad === "ok" && ents.some(e => !e.g.off.has(e.i));
  h += `<div class="padp-foot"><small class="padp-note">${V.padOrderTouched ? "⚠️ Ordem mudada — clique em <b>Aplicar ordem</b>." : "A bolinha acende quando o controle mexe."}</small><button class="btn primary" data-pp="apply" ${can && !V.padBusy ? "" : "disabled"}>${V.padBusy ? "Aplicando…" : "Aplicar ordem"}</button></div>`;
  return h;
}
function padPanelDraw() {
  const P = V.padPanel;
  if (!P) return;
  const h = padPanelHTML();
  if (h !== P.last) { P.last = h; P.box.innerHTML = h; }
}
function padFind(k) { return padEntries().find(e => padKey(e) === k); }
// religa os controles virtuais na ordem da lista: o Windows dá o menor número de jogador livre para cada um
function padApply() {
  if (!agentOk() || AG.ver < 3) return toast(agentOldMsg(), "warn", 9000);
  if (V.padBusy) return;
  const slots = [];
  for (const e of padEntries()) {
    if (e.g.off.has(e.i)) continue;
    const s = padSlot(e.g, e.i);
    if (s >= 0) slots.push(s);
  }
  if (!slots.length) return;
  V.padBusy = new Set(slots);
  clearTimeout(V.padBusyT);
  V.padBusyT = setTimeout(padOrderDone, 8000);
  agentSend(`po ${slots.join(" ")}`);
  padPanelDraw();
}
function padOrderDone() {
  clearTimeout(V.padBusyT);
  const fail = V.padBusy && V.padBusy.size;
  V.padBusy = null;
  V.padOrderTouched = false;
  const names = padEntries().map(e => { const s = e.g.pads.get(e.i), pl = s === undefined ? 0 : V.padPlayer.get(s); return pl ? `Jogador ${pl}: ${user(e.g.uid).username}` : ""; }).filter(Boolean);
  if (fail) toast("O agente não respondeu a tempo. Tente aplicar de novo.", "warn");
  else toast(`🎮 Ordem aplicada — ${names.join(" · ")}. No jogo, pode ser preciso apertar Start de novo.`, "ok", 7000);
  agentSend("pl");
  padPanelDraw();
  renderCtrlBar();
}
function openPadPanel() {
  if (V.padPanel) return;
  if (agentOk() && AG.ver >= 3) agentSend("pl");
  modal({
    title: "Controles do co-op", cls: "padp",
    sub: "Veja cada controle, identifique qual é qual e escolha quem é o Jogador 1, 2, 3… Os controles chegam no seu PC como controles de Xbox de verdade — nunca como teclado.",
    body: `<div data-pp-list></div><div class="hint" style="margin:10px 0 0">Os controles ligados neste PC vêm sempre primeiro. Para um amigo ser o <b>Jogador 1</b>: desligue o seu controle, clique em <b>Aplicar ordem</b> e ligue o seu de novo — ele vira o próximo jogador.</div>`,
    onMount(m) {
      V.padPanel = { box: m.querySelector("[data-pp-list]"), last: "" };
      padPanelDraw();
      let tick = 0;
      V.padPanel.t = setInterval(() => { if (++tick % 4 === 0 && agentOk() && AG.ver >= 3 && !V.padBusy) agentSend("pl"); padPanelDraw(); }, 250);
      m.addEventListener("click", ev => {
        const b = ev.target.closest("[data-pp]");
        if (!b || b.disabled) return;
        const act = b.dataset.pp;
        if (act === "apply") return padApply();
        const e = padFind(b.dataset.k);
        if (!e) return;
        if (act === "up" || act === "down") {
          const o = padEntries().map(padKey), at = o.indexOf(padKey(e)), to = at + (act === "up" ? -1 : 1);
          if (to < 0 || to >= o.length) return;
          [o[at], o[to]] = [o[to], o[at]];
          V.padOrder = o.concat(V.padOrder.filter(k => !o.includes(k)));
          V.padOrderTouched = true;
        } else if (act === "buzz") {
          sig(e.sock, { ctrlBuzz: { i: e.i } });
          toast(`Pedimos para o controle ${e.i + 1} de ${user(e.g.uid).username} vibrar.`, "info", 3000);
        } else if (act === "off") {
          if (e.g.off.has(e.i)) e.g.off.delete(e.i);
          else {
            e.g.off.add(e.i);
            const s = e.g.pads.get(e.i);
            if (s !== undefined) { agentSend(`px ${s}`); e.g.pads.delete(e.i); V.padUsed.delete(s); V.padPlayer.delete(s); }
          }
          sig(e.sock, { ctrlPadCfg: { off: [...e.g.off] } });
          renderCtrlBar();
        }
        padPanelDraw();
      });
    },
    onClose() { if (V.padPanel) clearInterval(V.padPanel.t); V.padPanel = null; }
  });
}

// KeyboardEvent.code -> [código virtual do Windows, tecla estendida]
const VK = (() => {
  const m = {
    Enter: [13], Escape: [27], Backspace: [8], Tab: [9], Space: [32], CapsLock: [20],
    ShiftLeft: [160], ShiftRight: [161], ControlLeft: [162], ControlRight: [163, 1], AltLeft: [164], AltRight: [165, 1],
    MetaLeft: [91, 1], MetaRight: [92, 1], ContextMenu: [93, 1],
    ArrowLeft: [37, 1], ArrowUp: [38, 1], ArrowRight: [39, 1], ArrowDown: [40, 1],
    Insert: [45, 1], Delete: [46, 1], Home: [36, 1], End: [35, 1], PageUp: [33, 1], PageDown: [34, 1],
    Minus: [189], Equal: [187], BracketLeft: [219], BracketRight: [221], Backslash: [220], Semicolon: [186], Quote: [222],
    Backquote: [192], Comma: [188], Period: [190], Slash: [191], IntlBackslash: [226], IntlRo: [193],
    NumpadAdd: [107], NumpadSubtract: [109], NumpadMultiply: [106], NumpadDivide: [111, 1], NumpadDecimal: [110], NumpadEnter: [13, 1], NumpadComma: [194],
    PrintScreen: [44, 1], ScrollLock: [145], Pause: [19], NumLock: [144, 1]
  };
  for (let i = 0; i < 26; i++) m["Key" + String.fromCharCode(65 + i)] = [65 + i];
  for (let i = 0; i < 10; i++) { m["Digit" + i] = [48 + i]; m["Numpad" + i] = [96 + i]; }
  for (let i = 1; i <= 12; i++) m["F" + i] = [111 + i];
  return m;
})();
// (O controle NUNCA vira teclado: sem o driver de controle virtual no PC de quem transmite, ele simplesmente não é enviado.)
const EXT_VK = new Set([33, 34, 35, 36, 37, 38, 39, 40, 45, 46, 91, 92, 93, 163, 165]);

function setupDc(p, dc) {
  p.dc = dc;
  dc.onmessage = e => onRemoteInput(p, e.data);
  dc.onclose = () => { if (p.dc === dc) p.dc = null; };
}

/* --- lado de quem transmite --- */
// Segurança do controle: pedidos só com a sua permissão, no máximo um pedido aberto por pessoa,
// espera de 20 s depois de uma recusa, opção de bloquear todos os pedidos e fim automático
// do controle depois de 15 min sem uso. Cada sessão fica no histórico deste aparelho.
const CTRL_IDLE = 15 * 60e3, CTRL_RETRY = 20e3;
let ctrlIdleTimer = 0, agentStopTimer = 0;
function ctrlLogAdd(entry) {
  const list = store.get("ctrlLog", []);
  list.unshift(entry);
  store.set("ctrlLog", list.slice(0, 30));
}
function ctrlLogEnd(g, why) {
  if (!g || !g.logAt) return;
  const list = store.get("ctrlLog", []), e = list.find(x => x.at === g.logAt && x.uid === g.uid);
  if (e && !e.end) { e.end = Date.now(); e.why = why || ""; store.set("ctrlLog", list); }
}
function ctrlWatch() {
  // um relógio só enquanto alguém tem permissão; desliga sozinho depois
  if (V.granted.size && !ctrlIdleTimer) ctrlIdleTimer = setInterval(() => {
    const now = Date.now();
    for (const [sock, g] of [...V.granted]) if (now - (g.last || g.since) > CTRL_IDLE) {
      endGrant(sock, false, "inativo");
      toast(`O controle de ${user(g.uid).username} terminou sozinho depois de 15 min sem uso.`, "info", 6000);
    }
    if (!V.granted.size) { clearInterval(ctrlIdleTimer); ctrlIdleTimer = 0; }
  }, 30e3);
  // app de PC: o agente embutido fecha 2 min depois que ninguém mais tem permissão (não fica escutando à toa)
  clearTimeout(agentStopTimer);
  if (!V.granted.size && DESKTOP && DESKTOP.stopAgent) agentStopTimer = setTimeout(() => {
    if (V.granted.size) return;
    if (AG.ws) { const ws = AG.ws; AG.ws = null; try { ws.close(); } catch {} }
    DESKTOP.stopAgent().catch(() => {});
  }, 120e3);
}
function askControl(p) {
  const u = user(p.userId);
  if (!V.screen) { sig(p.sock, { ctrlDeny: "Essa pessoa não está transmitindo a tela agora." }); return; }
  if (V.granted.has(p.sock)) { const g = V.granted.get(p.sock); sig(p.sock, { ctrlGrant: g.mode, pad: g.pad ? 2 : 0 }); return; }
  if (S.settings.noCtrl) { sig(p.sock, { ctrlDeny: "Essa pessoa não está aceitando pedidos de controle agora." }); return; }
  if (p.ctrlAsking) return;                                                     // já tem um pedido aberto na tela
  if (p.ctrlDeniedAt && Date.now() - p.ctrlDeniedAt < CTRL_RETRY) { sig(p.sock, { ctrlDeny: "Pedido recusado há pouco. Espere alguns segundos para pedir de novo." }); return; }
  p.ctrlAsking = true;
  const surface = (V.screen.getVideoTracks()[0]?.getSettings() || {}).displaySurface;
  sfx("mention");
  let mode = "coop", answered = false;
  modal({
    title: `${esc(u.username)} quer controlar`, sub: "Escolha o que essa pessoa pode fazer no seu PC.",
    body: `<div class="invite-card" style="--c:${esc(u.color)}">${avatar(u, 48)}<div><b>${esc(u.username)}</b><small>está assistindo sua transmissão</small></div></div>
      <label class="radio-card on">${ic("gamepad", "lg")}<span><b>Co-op (jogar junto)</b><small>Só teclado e controle — ideal para co-op local. Mouse bloqueado.</small></span><input type="radio" name="cm" value="coop" checked></label>
      <label class="radio-card">${ic("pointer", "lg")}<span><b>Controle total</b><small>Mouse e teclado, como AnyDesk.${surface && surface !== "monitor" ? " <b style='color:var(--yellow)'>Transmita a tela inteira para o mouse cair no lugar certo.</b>" : ""}</small></span><input type="radio" name="cm" value="full"></label>
      <div class="hint" style="margin:10px 0 0">${DESKTOP || agentOk() ? "✅ Controle remoto pronto." : "⚠️ O Agente Auryx precisa estar aberto neste PC (Configurações › Controle remoto) — ou use o app de PC, que já vem com ele."} Você pode encerrar a qualquer momento.</div>
      ${agentOk() && AG.pad && AG.pad !== "ok" ? `<div class="hint" style="margin:8px 0 0">🎮 Para o jogo reconhecer o controle dessa pessoa como <b>Jogador 2</b>, ${padCanInstall() ? "ative os controles neste PC (um clique, uma vez só)" : `instale o driver gratuito <a href="${VIGEM_URL}" target="_blank" rel="noopener">ViGEmBus</a> (uma vez só)`}. Sem isso, o controle dessa pessoa não funciona (ele nunca vira teclado).${padCanInstall() ? `<div style="margin-top:8px">${padDriverBtn()}</div>` : ""}</div>` : ""}
      <div class="modal-foot"><button class="btn ghost" data-no>Recusar</button><button class="btn primary" data-yes>Permitir</button></div>`,
    onMount(m, close) {
      m.addEventListener("change", e => { if (e.target.name === "cm") { mode = e.target.value; $$(".radio-card", m).forEach(r => r.classList.toggle("on", r.querySelector("input").checked)); } });
      m.querySelector("[data-no]").onclick = () => { answered = true; p.ctrlDeniedAt = Date.now(); close(); sig(p.sock, { ctrlDeny: true }); };
      m.querySelector("[data-yes]").onclick = async () => {
        const b = m.querySelector("[data-yes]");
        b.classList.add("loading");
        try { await agentConnect(); }
        catch (err) {
          b.classList.remove("loading");
          toast(err.message, "error", 6000);
          return;
        }
        answered = true;
        close();
        if (!V.peers.has(p.sock) || !V.screen) return;
        const now = Date.now(), pad = padReady();
        // info = controles que a pessoa tem (nome), off = desligados na aba Controles, act = último movimento de cada um
        V.granted.set(p.sock, { uid: p.userId, mode, keys: new Set(), since: now, last: now, logAt: now, pad, pads: new Map(), info: [], off: new Set(), act: new Map() });
        ctrlLogAdd({ at: now, uid: p.userId, name: u.username, mode });
        ctrlWatch();
        // pad: 2 = este PC cria controles de Xbox virtuais (cada pessoa vira outro jogador no jogo)
        sig(p.sock, { ctrlGrant: mode, pad: pad ? 2 : 0 });
        toast(`${u.username} agora pode ${mode === "full" ? "controlar seu PC" : "jogar com você"}.`, "ok");
        if (agentOld() && !V.oldWarned) { V.oldWarned = true; toast(agentOldMsg(), "warn", 12000); }
        else if (!pad && mode === "coop" && padCanInstall() && AG.pad === "nodriver") padAskActivate(u.username);
        else if (!pad && mode === "coop") toast(`Sem o driver ViGEmBus neste PC, o controle de ${u.username} não funciona — só o teclado dele. Veja Configurações › Controle remoto.`, "warn", 9000);
        renderCtrlBar();
      };
    },
    onClose() { p.ctrlAsking = false; if (!answered) { p.ctrlDeniedAt = Date.now(); sig(p.sock, { ctrlDeny: true }); } }
  });
}
function endGrant(sock, silent, why) {
  const g = V.granted.get(sock);
  if (!g) return;
  V.granted.delete(sock);
  // solta o que ficou apertado (a pessoa pode ter caído segurando uma tecla)
  agentSend(["u 0", "u 1", "u 2", ...[...g.keys].map(vk => `k 0 ${vk} ${EXT_VK.has(vk) ? 1 : 0}`)].join("\n"));
  freePads(g);                                   // tira os controles virtuais dessa pessoa do Windows
  if (!silent) sig(sock, { ctrlEnd: true });
  ctrlLogEnd(g, why);
  ctrlWatch();
  renderCtrlBar();
}
function onRemoteInput(p, data) {
  const g = V.granted.get(p.sock);
  if (!g || !agentOk() || typeof data !== "string" || data.length > 2000) return;
  g.last = Date.now();
  const out = [];
  for (const line of data.split("\n")) {
    const a = line.split(" ");
    if (a[0] === "m" && g.mode === "full") {
      const x = +a[1], y = +a[2];
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) out.push(`m ${x.toFixed(5)} ${y.toFixed(5)}`);
    } else if ((a[0] === "d" || a[0] === "u") && g.mode === "full") {
      const b = +a[1];
      if (b === 0 || b === 1 || b === 2) out.push(`${a[0]} ${b}`);
    } else if (a[0] === "w" && g.mode === "full") {
      const d = Math.round(clamp(+a[1] || 0, -1200, 1200));
      if (d) out.push(`w ${d}`);
    } else if (a[0] === "r" && g.mode === "full") {
      // mouse relativo (jogos 3D): só no controle total
      const dx = Math.round(clamp(+a[1] || 0, -800, 800)), dy = Math.round(clamp(+a[2] || 0, -800, 800));
      if (dx || dy) out.push(`r ${dx} ${dy}`);
    } else if (a[0] === "p" && g.pad) {
      // estado do controle: p <nº do controle> <botões> <LT> <RT> <LX> <LY> <RX> <RY>
      // nº 0–3 = controles da pessoa; 4 = o teclado dela usado como controle
      const i = Math.round(+a[1]);
      if (!(i >= 0 && i <= KB_PAD) || a.length < 9) continue;
      if (g.off && g.off.has(i)) continue;                 // desligado na aba Controles
      if (V.padBusy && !g.pads.has(i)) continue;           // reordenando: nenhum controle novo entra no meio
      if (V.padBusy && V.padBusy.has(g.pads.get(i))) continue;
      if (g.act && a.slice(2, 9).join(" ") !== PAD_IDLE) g.act.set(i, Date.now());
      const slot = padSlot(g, i);
      if (slot < 0) continue;
      const n = (v, lo, hi) => Math.round(clamp(+v || 0, lo, hi));
      // botão Guia (0x0400) bloqueado: abriria a Xbox Game Bar no seu PC
      out.push(`p ${slot} ${n(a[2], 0, 0xffff) & ~0x0400} ${n(a[3], 0, 255)} ${n(a[4], 0, 255)} ${n(a[5], -32768, 32767)} ${n(a[6], -32768, 32767)} ${n(a[7], -32768, 32767)} ${n(a[8], -32768, 32767)}`);
    } else if (a[0] === "px") {
      const i = Math.round(+a[1]), s = g.pads && g.pads.get(i);
      if (s !== undefined) { out.push(`px ${s}`); g.pads.delete(i); V.padUsed.delete(s); V.padPlayer.delete(s); padPanelDraw(); }
    } else if (a[0] === "k") {
      const down = a[1] === "1", vk = Math.round(+a[2]);
      if (!(vk > 0 && vk < 255)) continue;
      if (down && g.mode !== "full" && coopKeyBlocked(g.keys, vk)) continue;
      if (down) g.keys.add(vk); else if (!g.keys.delete(vk)) continue;                     // só solta o que foi apertado de verdade
      out.push(`k ${down ? 1 : 0} ${vk} ${EXT_VK.has(vk) || a[3] === "1" ? 1 : 0}`);
    }
  }
  if (out.length) agentSend(out.join("\n"));
}

/* Co-op: só teclas de jogo chegam ao PC de quem transmite. Ficam de fora as que não existem no teclado do app
   (mídia, suspender, abrir programas) e as combinações que tiram a pessoa do jogo: tecla Windows, Menu,
   Alt+Tab, Alt+Esc, Alt+F4, Alt+Espaço, Ctrl+Esc e Ctrl+Shift+Esc. No "Controle total" elas passam: é acesso completo, com permissão. */
const COOP_VK = new Set(Object.values(VK).map(k => k[0]).concat(16, 17, 18).filter(vk => vk < 91 || vk > 93));
const VK_ALT = [18, 164, 165], VK_CTRL = [17, 162, 163];
function coopKeyBlocked(held, vk) {
  if (!COOP_VK.has(vk)) return true;
  const alt = VK_ALT.some(k => held.has(k)), ctrl = VK_CTRL.some(k => held.has(k));
  if (alt && (vk === 9 || vk === 27 || vk === 32 || vk === 115)) return true;
  return ctrl && vk === 27;
}

/* --- lado de quem controla --- */
function requestControl(uid) {
  const p = peerByUser(uid), st = S.voice.get(uid);
  if (!p || !st || !st.screen) { toast("Essa pessoa não está transmitindo.", "warn"); return; }
  if (!V.watching.has(uid)) watch(uid);
  V.ctrlAsk = uid;                            // só quem eu pedi pode me colocar no modo "controlando"
  sig(p.sock, { ctrlReq: true });
  toast(`Pedido enviado para ${user(uid).username}. Aguarde a resposta…`, "info");
}
function onGranted(p, mode, pad) {
  const prev = V.controlling && V.controlling.sock === p.sock ? V.controlling : null;
  V.controlling = { uid: p.userId, sock: p.sock, mode: mode === "full" ? "full" : "coop", kb: false, keys: new Set(),
    // pad: o PC de quem transmite cria controles de Xbox virtuais (cada controle seu vira um jogador no jogo)
    // off = controles desligados por quem transmite; mine = desligados por você; listKey = última lista de controles enviada
    pad: +pad >= 2, kbPad: store.get("kbPad", false), padSent: new Map(), padFail: new Set(), player: {}, kbState: new Set(), off: new Set(), mine: new Set(), listKey: "" };
  if (prev) { V.controlling.padSent = prev.padSent; V.controlling.player = prev.player; V.controlling.off = prev.off; V.controlling.mine = prev.mine; }
  V.focus = p.userId + ":screen";
  mediaTick();                               // controlando: o buffer cai na hora para a resposta ficar imediata
  sfx("live");
  const padTip = V.controlling.pad ? " Cada controle seu aparece no PC dele como um controle de Xbox de verdade (outro jogador) — no jogo, aperte Start para entrar." : " O PC dele não tem o driver de controle virtual: por enquanto só o teclado funciona.";
  toast(mode === "full" ? `Você está controlando o PC de ${user(p.userId).username}. Clique na transmissão para usar mouse e teclado.${padTip}` : `Co-op liberado! Clique na transmissão para jogar.${padTip}`, "ok", 7000);
  if (S.view !== "stage" && V.channelId) openChannel(V.channelId, false);
  schedule("stage");
  renderCtrlBar();
  padLoop();
}
function dcSend(line) {
  const c = V.controlling, p = c && V.peers.get(c.sock);
  if (p && p.dc && p.dc.readyState === "open") p.dc.send(line);
}
// resposta do PC de quem transmite sobre o controle virtual número i
function onCtrlPad(p, d) {
  const c = V.controlling;
  if (!c || c.sock !== p.sock || !d) return;
  const i = +d.i;
  if (!(i >= 0 && i <= KB_PAD)) return;
  if (d.ok) {
    const was = c.player[i];
    c.player[i] = +d.player || 0;
    const nome = i === KB_PAD ? "Seu teclado (como controle)" : `Seu controle ${i + 1}`;
    if (!d.quiet) toast(`🎮 ${nome} está conectado${c.player[i] ? ` como Jogador ${c.player[i]}` : ""}. No jogo, aperte Start para entrar.`, "ok", 6000);
    else if (was !== c.player[i] && c.player[i]) toast(`🎮 ${user(c.uid).username} mudou a ordem: ${nome.toLowerCase()} agora é o Jogador ${c.player[i]}.`, "info", 6000);
  } else { c.padFail.add(i); toast("O PC de quem transmite não conseguiu criar o controle virtual. Seu controle não vai funcionar até ele reinstalar o driver ViGEmBus.", "warn", 7000); }
  renderCtrlBar();
}
// quem transmite desligou/ligou controles seus na aba Controles
function onCtrlPadCfg(p, d) {
  const c = V.controlling;
  if (!c || c.sock !== p.sock || !d || !Array.isArray(d.off)) return;
  const off = new Set(d.off.map(Number).filter(i => i >= 0 && i <= KB_PAD));
  for (const i of off) if (!c.off.has(i)) { c.padSent.delete(i); delete c.player[i]; toast(`${user(c.uid).username} desligou ${i === KB_PAD ? "seu teclado-controle" : `seu controle ${i + 1}`} no co-op.`, "info", 5000); }
  for (const i of c.off) if (!off.has(i)) toast(`${user(c.uid).username} ligou ${i === KB_PAD ? "seu teclado-controle" : `seu controle ${i + 1}`} de novo.`, "info", 4000);
  c.off = off;
  renderCtrlBar();
}
// "Identificar": quem transmite pede para o seu controle vibrar (assim cada um sabe qual é qual)
function onCtrlBuzz(p, d) {
  const c = V.controlling;
  if (!c || c.sock !== p.sock || !d) return;
  const i = +d.i;
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.index === i) : null;
  const va = gp && gp.vibrationActuator;
  if (va && va.playEffect) va.playEffect("dual-rumble", { duration: 600, strongMagnitude: 1, weakMagnitude: 1 }).catch(() => {});
  toast(`🎮 ${user(c.uid).username} está identificando ${i === KB_PAD ? "seu teclado-controle" : `o seu controle ${i + 1}`}${c.player[i] ? ` (Jogador ${c.player[i]})` : ""}${va ? " — ele vai vibrar" : ""}.`, "info", 5000);
}
function stopControlling(silent, msg) {
  const c = V.controlling;
  if (!c) return;
  const ups = [...c.keys].map(vk => `k 0 ${vk} 0`);
  if (ups.length) dcSend(ups.join("\n"));
  if (c.pad) { const px = [...c.padSent.keys()].map(i => `px ${i}`); if (px.length) dcSend(px.join("\n")); }
  if (document.pointerLockElement) document.exitPointerLock();
  if (c.mode === "full") dcSend("u 0\nu 1\nu 2");
  if (!silent) { const p = V.peers.get(c.sock); if (p) sig(p.sock, { ctrlEnd: true }); }
  V.controlling = null;
  mediaTick();
  if (msg) toast(msg, "info");
  schedule("stage");
  renderCtrlBar();
}
function ctrlVideo() {
  const c = V.controlling;
  return c ? $(`#stageGrid .tile[data-key="${c.uid}:screen"] video`) : null;
}
function videoPoint(video, e) {
  const r = video.getBoundingClientRect(), vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const sc = Math.min(r.width / vw, r.height / vh), w = vw * sc, h = vh * sc;
  const x = (e.clientX - (r.left + (r.width - w) / 2)) / w, y = (e.clientY - (r.top + (r.height - h) / 2)) / h;
  return x < 0 || y < 0 || x > 1 || y > 1 ? null : { x, y };
}
let pendingMove = null, moveRaf = 0, relMove = null;
// Mouse travado (Pointer Lock): manda movimento relativo, que é o que jogos 3D/FPS leem para girar a câmera
const mouseLocked = () => { const v = ctrlVideo(); return !!(v && document.pointerLockElement === v); };
function toggleMouseLock() {
  const c = V.controlling, v = ctrlVideo();
  if (!c || c.mode !== "full" || !v) return;
  if (document.pointerLockElement) { document.exitPointerLock(); return; }
  c.kb = true; v.closest(".tile").classList.add("kb");
  const r = v.requestPointerLock && v.requestPointerLock();
  if (r && r.catch) r.catch(() => toast("O navegador não deixou travar o mouse. Clique na transmissão e tente de novo.", "warn"));
  toast("Mouse travado no jogo (bom para jogos 3D). Aperte Esc para soltar.", "info", 5000);
}
// Teclado como controle de Xbox (para quem não tem controle): vira o controle nº 4 no PC de quem transmite
const KBPAD = {
  KeyW: ["ly", 1], KeyS: ["ly", -1], KeyA: ["lx", -1], KeyD: ["lx", 1], KeyI: ["ry", 1], KeyK: ["ry", -1], KeyJ: ["rx", -1], KeyL: ["rx", 1],
  ArrowUp: 0x0001, ArrowDown: 0x0002, ArrowLeft: 0x0004, ArrowRight: 0x0008, Space: 0x1000, KeyE: 0x2000, KeyQ: 0x4000, KeyR: 0x8000,
  Digit1: 0x0100, Digit3: 0x0200, KeyZ: "lt", KeyC: "rt", Enter: 0x0010, Tab: 0x0020, KeyF: 0x0040, KeyH: 0x0080
};
const KBPAD_HELP = [["W A S D", "analógico esquerdo"], ["I J K L", "analógico direito"], ["Setas", "direcional"], ["Espaço", "A"], ["E", "B"], ["Q", "X"], ["R", "Y"], ["1 / 3", "LB / RB"], ["Z / C", "LT / RT"], ["Enter", "Start"], ["Tab", "Back"], ["F / H", "L3 / R3"]];
const KB_PAD = 4;   // nº reservado ao teclado-controle (os controles de verdade usam 0–3, como no navegador)
function kbPadState(set) {
  let btn = 0, lt = 0, rt = 0;
  const ax = { lx: 0, ly: 0, rx: 0, ry: 0 };
  for (const code of set) {
    const v = KBPAD[code];
    if (typeof v === "number") btn |= v; else if (v === "lt") lt = 255; else if (v === "rt") rt = 255; else if (Array.isArray(v)) ax[v[0]] += v[1];
  }
  const s = v => Math.round(clamp(v, -1, 1) * 32767);
  return `${btn} ${lt} ${rt} ${s(ax.lx)} ${s(ax.ly)} ${s(ax.rx)} ${s(ax.ry)}`;
}
function sendPad(c, i, st) {
  if (c.padSent.get(i) === st) return;
  c.padSent.set(i, st);
  dcSend(`p ${i} ${st}`);
}
function wireControlInput() {
  const grid = () => $("#stageGrid");
  const onTarget = e => { const v = ctrlVideo(); return v && (e.target === v || (e.target.closest && e.target.closest(".tile") === v.closest(".tile") && !e.target.closest("button"))) ? v : null; };
  const btnOf = e => (e.button === 2 ? 2 : e.button === 1 ? 1 : 0);
  document.addEventListener("pointerlockchange", () => {
    const c = V.controlling;
    if (!document.pointerLockElement && c && c.mode === "full") { relMove = null; dcSend("u 0\nu 1\nu 2"); }
    renderCtrlBar();
  });
  document.addEventListener("pointermove", e => {
    const c = V.controlling;
    if (!c || c.mode !== "full") return;
    if (mouseLocked()) {
      // soma o movimento e manda no máximo uma vez por quadro
      relMove = relMove || { x: 0, y: 0 };
      relMove.x += e.movementX || 0; relMove.y += e.movementY || 0;
      if (!moveRaf) moveRaf = requestAnimationFrame(() => {
        moveRaf = 0;
        const r = relMove; relMove = null;
        if (r && (r.x || r.y)) dcSend(`r ${Math.round(r.x)} ${Math.round(r.y)}`);
      });
      return;
    }
    const v = onTarget(e); if (!v) return;
    const pt = videoPoint(v, e); if (!pt) return;
    pendingMove = pt;
    if (!moveRaf) moveRaf = requestAnimationFrame(() => { moveRaf = 0; if (pendingMove) dcSend(`m ${pendingMove.x.toFixed(5)} ${pendingMove.y.toFixed(5)}`); pendingMove = null; });
  }, { passive: true });
  document.addEventListener("pointerdown", e => {
    const c = V.controlling;
    if (!c) return;
    if (c.mode === "full" && mouseLocked()) { e.preventDefault(); dcSend(`d ${btnOf(e)}`); return; }
    const v = onTarget(e);
    c.kb = !!v;
    v && v.closest(".tile").classList.add("kb");
    if (!v) { $$(".tile.kb").forEach(t => t.classList.remove("kb")); releaseKeys(); return; }
    if (c.mode !== "full") return;
    const pt = videoPoint(v, e);
    if (!pt) return;
    e.preventDefault();
    dcSend(`m ${pt.x.toFixed(5)} ${pt.y.toFixed(5)}\nd ${btnOf(e)}`);
  }, true);
  document.addEventListener("pointerup", e => {
    const c = V.controlling;
    if (!c || c.mode !== "full" || (!mouseLocked() && !onTarget(e))) return;
    dcSend(`u ${btnOf(e)}`);
  }, true);
  document.addEventListener("contextmenu", e => { if (V.controlling && onTarget(e)) e.preventDefault(); }, true);
  document.addEventListener("wheel", e => {
    const c = V.controlling;
    if (!c || c.mode !== "full" || (!mouseLocked() && !onTarget(e))) return;
    e.preventDefault();
    dcSend(`w ${-Math.sign(e.deltaY) * 120}`);
  }, { passive: false, capture: true });
  const key = down => e => {
    const c = V.controlling;
    if (!c || !c.kb) return;
    // teclado como controle de Xbox (só quando o PC de quem transmite tem controle virtual)
    if (c.pad && c.kbPad && !c.padFail.has(KB_PAD) && KBPAD[e.code] !== undefined) {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (down) c.kbState.add(e.code); else c.kbState.delete(e.code);
      sendPad(c, KB_PAD, kbPadState(c.kbState));
      return;
    }
    const k = VK[e.code];
    if (!k) return;
    e.preventDefault(); e.stopPropagation();
    if (down && c.mode !== "full" && coopKeyBlocked(c.keys, k[0])) return;
    if (down) c.keys.add(k[0]); else c.keys.delete(k[0]);
    dcSend(`k ${down ? 1 : 0} ${k[0]} ${k[1] ? 1 : 0}`);
  };
  window.addEventListener("keydown", key(true), true);
  window.addEventListener("keyup", key(false), true);
  window.addEventListener("blur", () => releaseKeys());
  void grid;
}
function releaseKeys() {
  const c = V.controlling;
  if (!c) return;
  c.kb = false;
  if (c.keys.size) dcSend([...c.keys].map(vk => `k 0 ${vk} 0`).join("\n"));
  c.keys.clear();
  if (c.kbState && c.kbState.size) { c.kbState.clear(); sendPad(c, KB_PAD, kbPadState(c.kbState)); }
}
// Botões no padrão do navegador (Xbox, PlayStation e a maioria dos genéricos) -> botões do controle de Xbox
// 0 A · 1 B · 2 X · 3 Y · 4 LB · 5 RB · 6 LT · 7 RT · 8 Back/Share · 9 Start/Options · 10 L3 · 11 R3 · 12–15 direcional · 16 Guia
const XB_BTN = [0x1000, 0x2000, 0x4000, 0x8000, 0x0100, 0x0200, 0, 0, 0x0020, 0x0010, 0x0040, 0x0080, 0x0001, 0x0002, 0x0004, 0x0008, 0x0400];
const PAD_IDLE = "0 0 0 0 0 0 0";
function padState(gp) {
  let btn = 0;
  for (let i = 0; i < XB_BTN.length; i++) if (XB_BTN[i] && gp.buttons[i] && gp.buttons[i].pressed) btn |= XB_BTN[i];
  const trig = i => { const b = gp.buttons[i]; return b ? Math.round(clamp(b.value || (b.pressed ? 1 : 0), 0, 1) * 255) : 0; };
  // zona morta de 10% (controle parado não manda nada) e 256 degraus por lado (menos mensagens, sem perda perceptível)
  const ax = i => { let v = +gp.axes[i] || 0; if (Math.abs(v) < 0.1) v = 0; return Math.round(Math.round(clamp(v, -1, 1) * 255) / 255 * 32767); };
  // no navegador "para cima" é negativo; no controle de Xbox é positivo
  return `${btn} ${trig(6)} ${trig(7)} ${ax(0)} ${-ax(1) || 0} ${ax(2)} ${-ax(3) || 0}`;
}
// nome curto do controle para mostrar na aba Controles ("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e…)" -> "Xbox Wireless Controller")
const padName = gp => String(gp.id || "").replace(/\s*\(.*$/, "").replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, "").trim().slice(0, 48) || `Controle ${gp.index + 1}`;
// Controle (gamepad) de quem controla -> controle de Xbox virtual no PC de quem transmite.
// O controle NUNCA vira teclado: sem o driver no PC de quem transmite, ele não é enviado.
function padLoop(ref) {
  const c = V.controlling;
  if (!c || (ref && ref !== c) || (!ref && c.looping)) return;
  c.looping = true;
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected !== false && g.index <= 3) : [];
  // conta para quem transmite quais controles você tem (nome e número), para a aba Controles dele
  const key = pads.map(g => g.index + ":" + g.id).join("|");
  if (key !== c.listKey) {
    c.listKey = key;
    const p = V.peers.get(c.sock);
    if (p) sig(p.sock, { ctrlPads: pads.map(g => ({ i: g.index, name: padName(g), std: g.mapping === "standard" })) });
    renderCtrlBar();
  }
  for (const gp of pads) {
    const i = gp.index;
    if (!c.pad || c.padFail.has(i) || c.off.has(i) || c.mine.has(i)) continue;
    sendPad(c, i, padState(gp));
    if (!c.padSeen) { c.padSeen = true; renderCtrlBar(); }
    if (gp.mapping !== "standard" && !c.padOdd) { c.padOdd = true; toast("Esse controle não usa o mapeamento padrão do navegador: alguns botões podem ficar trocados.", "warn", 6000); }
  }
  // controle desconectado deste lado: solta tudo no controle virtual (a vaga continua dele)
  for (const [i, st] of c.padSent) if (i !== KB_PAD && st !== PAD_IDLE && !pads.some(gp => gp.index === i)) sendPad(c, i, PAD_IDLE);
  if (pads.length) requestAnimationFrame(() => padLoop(c));   // controle ligado: lê a cada quadro
  else setTimeout(() => padLoop(c), 500);                       // sem controle: verifica de vez em quando (economiza CPU)
}
// você mesmo liga/desliga um controle seu (ex.: o DS4Windows faz o mesmo controle aparecer 2 vezes)
function padMine(i, on) {
  const c = V.controlling;
  if (!c) return;
  if (on) c.mine.delete(i);
  else { c.mine.add(i); if (c.padSent.has(i)) { dcSend(`px ${i}`); c.padSent.delete(i); delete c.player[i]; } }
  renderCtrlBar();
}
function renderCtrlBar() {
  const el = $("#ctrlBar");
  const c = V.controlling;
  let h = "";
  for (const [sock, g] of V.granted) {
    const n = g.pads ? g.pads.size : 0;
    const players = [...(g.pads || new Map()).values()].map(s => V.padPlayer.get(s)).filter(Boolean).sort();
    h += `<div class="cb-row host">${ic(g.mode === "full" ? "pointer" : "gamepad", "sm")}<span><b>${esc(user(g.uid).username)}</b> ${g.mode === "full" ? "está controlando seu PC" : "está jogando com você (co-op)"}${n ? ` · 🎮 ${players.length ? `Jogador ${players.join(", ")}` : `${n} ${n === 1 ? "controle" : "controles"}`}` : ""}</span><button class="btn sm" data-act="pad-panel" data-tip="Controles: ver, identificar e escolher Jogador 1, 2…">${ic("gamepad", "sm")}Controles</button><button class="btn danger sm" data-act="ctrl-revoke" data-sock="${esc(sock)}">Encerrar</button></div>`;
  }
  if (c) {
    const players = Object.entries(c.player || {}).filter(([, v]) => v).map(([i, v]) => `${+i === KB_PAD ? "teclado" : `controle ${+i + 1}`} = Jogador ${v}`);
    const padTxt = c.pad ? ` · 🎮 ${players.length ? players.join(", ") : "aperte um botão do controle para entrar"}`
      : c.listKey ? ` · <b style="color:var(--yellow)">🎮 seu controle não é enviado: o PC dele não tem o driver ViGEmBus</b>` : "";
    h += `<div class="cb-row">${ic(c.mode === "full" ? "pointer" : "gamepad", "sm")}<span>${c.mode === "full" ? "Controlando" : "Co-op com"} <b>${esc(user(c.uid).username)}</b> · clique na tela para usar o teclado${padTxt}</span>${c.mode === "full" ? `<button class="btn sm" data-act="ctrl-lock" data-tip="${document.pointerLockElement ? "Soltar o mouse (Esc)" : "Travar o mouse no jogo (jogos 3D)"}">${ic("pointer", "sm")}</button>` : ""}<button class="btn sm" data-act="pad-preset" data-tip="Meus controles">${ic("gamepad", "sm")}</button><button class="btn sm" data-act="ctrl-stop">Parar</button></div>`;
  }
  el.innerHTML = h;
  el.classList.toggle("hidden", !h);
}
function kbPadHelp() {
  modal({
    title: "Teclado como controle", sub: "Cada tecla vira um botão do controle de Xbox no PC de quem transmite.",
    body: `<div class="steps">${KBPAD_HELP.map(([k, v]) => `<div class="step"><b>${ic("gamepad", "xs")}</b><div><b><span class="kbd">${esc(k)}</span></b><small>${esc(v)}</small></div></div>`).join("")}</div><div class="modal-foot"><button class="btn primary" data-ok>Entendi</button></div>`,
    onMount(m, close) { m.querySelector("[data-ok]").onclick = close; }
  });
}
function onVoiceState(st) {
  const prev = S.voice.get(st.userId);
  S.voice.set(st.userId, st);
  const me = S.me && st.userId === S.me.id;
  if (!me && V.channelId) {
    if (st.channelId === V.channelId && (!prev || prev.channelId !== st.channelId)) sfx("join");
    if (prev && prev.sock !== st.sock) { const p = V.peers.get(prev.sock); if (p) closePeer(p); }
  }
  if (!prev && !st.screen && V.watching.has(st.userId) && Date.now() > (V.watchKeep || 0)) V.watching.delete(st.userId);
  if (prev && prev.screen && prev.screen !== st.screen && V.watching.has(st.userId)) {
    V.watching.delete(st.userId);
    if (st.screen) setTimeout(() => watch(st.userId), 400);
  }
  if (!me && prev && st.screen && !prev.screen && st.channelId === V.channelId) toast(`${user(st.userId).username} está ao vivo! Clique em Assistir na sala.`, "info", 3500);
  schedule("side", "stage", "members", "rail", "home", "top");
}
function onVoiceLeave({ sock, userId, channelId }) {
  const cur = S.voice.get(userId);
  if (cur && cur.sock === sock) S.voice.delete(userId);
  const p = V.peers.get(sock);
  if (p) closePeer(p);
  if (S.me && userId !== S.me.id) {
    V.watching.delete(userId);
    if (V.channelId && channelId === V.channelId) sfx("leave");
  }
  schedule("side", "stage", "members", "rail", "home", "top", "vpanel");
}

async function statsTick() {
  if (!V.channelId || document.hidden) return;
  // "Conectando…" aparece depois de um tempo, sem nenhum evento para avisar
  for (const p of V.peers.values()) { const c = peerState(p); if (c !== p.shown) { p.shown = c; schedule("vpanel", "stage"); } }
  const first = [...V.peers.values()].find(p => p.pc.connectionState === "connected");
  if (first) {
    try {
      const r = await first.pc.getStats();
      r.forEach(x => { if (x.type === "candidate-pair" && x.nominated && x.state === "succeeded" && x.currentRoundTripTime != null) V.ping = Math.round(x.currentRoundTripTime * 1000); });
      const el = $("#voicePanel [data-ping]");
      if (el) el.dataset.tip = `Latência: ${V.ping ?? "?"} ms`;
    } catch {}
  }
  if (S.view !== "stage") return;
  for (const tile of $$("#stageGrid .tile")) {
    const out = tile.querySelector("[data-stats]"), vid = tile.querySelector("video");
    if (!out) continue;
    if (!vid || !vid.srcObject) { out.textContent = ""; continue; }
    const uid = tile.dataset.key.split(":")[0];
    let fps = null;
    const track = vid.srcObject.getVideoTracks()[0];
    if (uid === S.me.id) { const st = track && track.getSettings(); fps = st && st.frameRate ? Math.round(st.frameRate) : null; }
    else {
      const p = peerByUser(uid);
      if (p && track) try { (await p.pc.getStats()).forEach(x => { if (x.type === "inbound-rtp" && x.kind === "video" && x.trackIdentifier === track.id && x.framesPerSecond) fps = Math.round(x.framesPerSecond); }); } catch {}
    }
    out.textContent = vid.videoHeight ? `${vid.videoHeight}p${fps ? " · " + fps + " FPS" : ""}` : "";
  }
}

/* --- palco (grade de participantes) --- */
// Escolhe quantas colunas usar para que todos os quadros fiquem do mesmo tamanho,
// o maior possível, sem passar da tela e sem um ficar por cima do outro.
function layoutGrid(grid) {
  if (!grid || grid.classList.contains("focus")) { if (grid) { grid.style.removeProperty("--tw"); grid.style.removeProperty("--th"); } return; }
  const n = grid.querySelectorAll(":scope > .tile").length;
  if (!n) return;
  const cs = getComputedStyle(grid), gap = parseFloat(cs.columnGap) || 10;
  const W = grid.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H = grid.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (W <= 0 || H <= 0) return;
  const ratio = W < 560 ? 4 / 3 : 16 / 10;
  let best = { w: 0, h: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    let w = (W - gap * (cols - 1)) / cols, h = w / ratio;
    if (h * rows + gap * (rows - 1) > H) { h = (H - gap * (rows - 1)) / rows; w = h * ratio; }
    if (w > best.w) best = { w, h };
  }
  const w = Math.max(120, Math.floor(best.w)), h = Math.max(90, Math.floor(best.h));
  grid.style.setProperty("--tw", w + "px");
  grid.style.setProperty("--th", h + "px");
  grid.classList.toggle("small-tiles", w < 260);
}
function stageTiles(cid) {
  const people = [...S.voice.values()].filter(v => v.channelId === cid).sort((a, b) => a.at - b.at);
  const tiles = [];
  for (const v of people) {
    const mine = v.userId === S.me.id;
    if (v.screen) {
      const watching = mine || V.watching.has(v.userId);
      const stream = mine ? V.screen : watching ? Rede.stream(v.userId, v.screen) : null;
      tiles.push({ key: v.userId + ":screen", kind: "screen", v, stream, watching });
    }
    const cam = v.cam ? (mine ? V.cam : Rede.stream(v.userId, v.cam)) : null;
    tiles.push({ key: v.userId + ":user", kind: "user", v, stream: cam });
  }
  return tiles;
}
function updateTile(el, t) {
  const u = user(t.v.userId), mine = t.v.userId === S.me.id;
  const vt = t.stream && t.stream.getVideoTracks().find(x => x.readyState === "live");
  const hasVideo = !!vt;
  el.style.setProperty("--c", u.color);
  el.className = "tile" + (t.kind === "user" && hasVideo ? " cam" : "") + (mine && t.kind === "user" ? " mirror" : "") + (t.kind === "screen" && !hasVideo ? " screen-off" : "") + (V.focus === t.key ? " big" : "") + (t.kind === "user" && V.speaking.has(u.id) ? " speaking" : "");
  if (t.kind === "user") el.dataset.voiceUser = u.id; else delete el.dataset.voiceUser;
  let video = el.querySelector("video");
  if (hasVideo) {
    if (!video) { video = document.createElement("video"); video.autoplay = true; video.playsInline = true; video.muted = true; el.prepend(video); }
    if (video.srcObject !== t.stream) { video.srcObject = t.stream; video.play().catch(() => {}); }
  } else if (video) { video.srcObject = null; video.remove(); }
  const ctrl = t.kind === "screen" && V.controlling && V.controlling.uid === u.id;
  el.classList.toggle("controlling", !!ctrl);
  const peer = mine || t.kind !== "user" ? null : peerByUser(u.id), conn = peer ? peerState(peer) : "";
  const sig = [conn, t.kind, hasVideo, t.v.muted, t.v.deaf, u.username, u.avatar, u.color, u.banner, JSON.stringify(u.bp || ""), S.settings.reduceMotion, t.watching, V.focus === t.key, ctrl && V.controlling.mode].join("|");
  if (el._sig === sig) return;
  el._sig = sig;
  const btn = (act, icon, tip) => `<button data-act="${act}" data-uid="${u.id}" data-tip="${tip}">${ic(icon)}</button>`;
  let h = "";
  if (t.kind === "screen") {
    h += `<div class="tile-top"><b class="live-tag">AO VIVO</b><span class="tile-stats" data-stats></span></div>`;
    if (!hasVideo) {
      h += mine ? `<div class="tile-watch">${ic("monitor", "lg")}<b>Você está transmitindo</b><small>Ninguém recebe vídeo até clicar em Assistir</small></div>`
        : t.watching ? `<div class="tile-watch">${avatar(u, 56)}<b>Carregando transmissão…</b><button class="btn sm" data-act="unwatch" data-uid="${u.id}">Cancelar</button></div>`
        : `<div class="tile-watch">${avatar(u, 56)}<button class="btn primary sm" data-act="watch" data-uid="${u.id}">${ic("eye", "sm")}Assistir transmissão</button><small>A transmissão só é enviada quando você assiste</small></div>`;
    }
    h += `<div class="tile-name">${ic("monitor", "scr")}<span>${esc(u.username)}${mine ? " (você)" : ""}</span></div>`;
    if (ctrl) h += `<div class="tile-ctrl">${ic(V.controlling.mode === "full" ? "pointer" : "gamepad", "xs")}${V.controlling.mode === "full" ? "Controlando" : "Co-op"}</div>`;
    h += `<div class="tile-btns">${!mine && hasVideo ? (ctrl ? btn("ctrl-stop", "x", "Parar de controlar") : btn("ctrl-request", "gamepad", "Pedir controle / jogar junto")) : ""}${hasVideo ? btn("tile-focus", "focus", V.focus === t.key ? "Sair do foco" : "Focar") + btn("fullscreen", "maximize", "Tela cheia") : ""}${mine ? btn("share-stop", "stop", "Parar transmissão") : hasVideo ? btn("unwatch", "eyeOff", "Parar de assistir") : ""}</div>`;
  } else {
    if (!hasVideo && u.banner && u.banner.startsWith("/f/")) h += tileBanner(u);
    if (!hasVideo) h += `<div class="tile-av">${avatar(u, 84)}</div>`;
    h += `<div class="tile-name">${t.v.deaf ? ic("headOff") : t.v.muted ? ic("micOff") : ""}<span>${esc(u.username)}${mine ? " (você)" : ""}</span></div>`;
    if (conn === "lost") h += `<div class="tile-conn lost" data-tip="As duas redes não conseguiram se ligar direto. Trocar de rede (Wi-Fi ou 4G) costuma resolver.">${ic("signal", "xs")}<span>Sem conexão</span><button data-act="voice-retry" data-uid="${u.id}">Tentar de novo</button></div>`;
    else if (conn) h += `<div class="tile-conn" data-tip="Sem conexão de voz com essa pessoa: tentando de novo">${ic("signal", "xs")}${conn === "wait" ? "Conectando…" : "Reconectando…"}</div>`;
    h += `<div class="tile-btns">${btn("tile-focus", "focus", V.focus === t.key ? "Sair do foco" : "Focar")}${hasVideo ? btn("fullscreen", "maximize", "Tela cheia") : ""}</div>`;
  }
  keepImages(el, () => {
    for (const n of [...el.children]) if (n.tagName !== "VIDEO") n.remove();
    el.insertAdjacentHTML("beforeend", h);
  });
}
function renderStage() {
  updateMini();
  if (S.view !== "stage") return;
  const root = $("#stageView"), c = chan();
  if (!c) return;
  if (V.channelId !== c.id) {
    const people = [...S.voice.values()].filter(v => v.channelId === c.id);
    const names = people.slice(0, 3).map(v => esc(user(v.userId).username)).join(", ");
    const full = people.length >= S.voiceLimit;
    root.innerHTML = `<div class="stage-empty">${people.length ? `<div class="faces">${people.slice(0, 6).map(v => avatar(user(v.userId), 56)).join("")}</div>` : `<div style="width:76px;height:76px;border-radius:50%;background:#1a1e30;display:grid;place-items:center">${ic("volume", "lg")}</div>`}<h2>${esc(c.dm ? dmTitle(c) : c.name)}</h2><p>${people.length ? `${names}${people.length > 3 ? ` e mais ${people.length - 3}` : ""} ${people.length === 1 ? "está" : "estão"} na sala` : "Ninguém por aqui ainda. Que tal começar a conversa?"}</p><button class="btn green big" style="width:auto;padding:0 28px" data-act="join-voice" data-id="${c.id}" ${full || V.joining ? "disabled" : ""}>${V.joining ? "Conectando…" : full ? "Sala cheia" : c.dm ? "Entrar na chamada" : "Entrar na sala"}</button></div>`;
    return;
  }
  if (!root.querySelector(".stage")) root.innerHTML = `<div class="stage"><div class="stage-grid" id="stageGrid"></div><div class="stage-bar" id="stageBar"></div></div>`;
  const grid = $("#stageGrid");
  const tiles = stageTiles(c.id);
  if (V.focus && V.focus !== "__act" && !tiles.some(t => t.key === V.focus)) V.focus = null;
  if (V.act && !V.focus && !V.actMin) V.focus = "__act";
  if (!V.act && V.focus === "__act") V.focus = null;
  grid.classList.toggle("focus", !!V.focus);
  const existing = new Map($$(".tile", grid).map(el => [el.dataset.key, el]));
  existing.delete("__act");
  const els = tiles.map(t => {
    let el = existing.get(t.key);
    existing.delete(t.key);
    if (!el) { el = document.createElement("div"); el.dataset.key = t.key; el.tabIndex = 0; }
    updateTile(el, t);
    return el;
  });
  if (V.act) els.unshift(actElement());
  existing.forEach(el => { const v = el.querySelector("video"); if (v) v.srcObject = null; el.remove(); });
  // moveBefore() muda o elemento de lugar sem recarregar o que está dentro (o player de música é um <iframe>)
  const place = (parent, node, ref) => { if (parent.moveBefore && node.isConnected && parent.isConnected) parent.moveBefore(node, ref); else parent.insertBefore(node, ref); };
  let strip = grid.querySelector(":scope > .strip");
  if (V.focus) {
    if (!strip) { strip = document.createElement("div"); strip.className = "strip"; grid.append(strip); }
    const big = els.find(e => e.dataset.key === V.focus);
    if (grid.firstElementChild !== big) place(grid, big, grid.firstElementChild);
    const rest = els.filter(e => e !== big);
    rest.forEach((e, i) => { if (strip.children[i] !== e) place(strip, e, strip.children[i] || null); });
    if (grid.lastElementChild !== strip) place(grid, strip, null);
    strip.classList.toggle("hidden", !rest.length);
  } else {
    if (strip) { [...strip.children].forEach(e => place(grid, e, null)); strip.remove(); }
    els.forEach((e, i) => { if (grid.children[i] !== e) place(grid, e, grid.children[i] || null); });
  }
  layoutGrid(grid);
  if (!grid._ro && window.ResizeObserver) { grid._ro = new ResizeObserver(() => layoutGrid(grid)); grid._ro.observe(grid); }
  let wait = root.querySelector(".stage-wait");
  const alone = c.dm && ![...S.voice.values()].some(v => v.channelId === c.id && v.userId !== S.me.id);
  if (alone && !wait) { wait = document.createElement("div"); wait.className = "stage-wait"; root.querySelector(".stage").prepend(wait); }
  if (alone) wait.innerHTML = `${ic("phone", "sm")}<span>Chamando <b>${esc(dmTitle(c))}</b>… você pode ficar na call esperando.</span>`;
  else if (wait) wait.remove();
  renderCallChat();
  const micOff = S.muted || S.deaf;
  $("#stageBar").innerHTML = `<button class="ctl${micOff ? " off" : ""}" data-act="mute" data-tip="${micOff ? "Ativar microfone" : "Silenciar"}">${ic(micOff ? "micOff" : "mic")}</button><button class="ctl${S.deaf ? " off" : ""}" data-act="deafen" data-tip="${S.deaf ? "Ativar áudio" : "Desativar áudio"}">${ic(S.deaf ? "headOff" : "headphones")}</button><button class="ctl${V.cam ? " on" : ""}" data-act="cam" data-tip="${V.cam ? "Desligar câmera" : "Ligar câmera"}">${ic(V.cam ? "camera" : "cameraOff")}</button><button class="ctl${V.screen ? " on" : ""}" data-act="share" data-tip="${V.screen ? "Opções da transmissão" : "Transmitir tela"}">${ic("monitorUp")}</button><span class="ctl-sep"></span><button class="ctl${V.act ? " on" : ""}" data-act="act-menu" data-tip="Atividades: música, lousa, jogos">${ic("rocket")}</button><button class="ctl" data-act="sound-menu" data-tip="Sons para todos">${ic("speaker")}</button><button class="ctl" data-act="react-menu" data-tip="Reações">${ic("smile")}</button><button class="ctl cc-btn${CC.open ? " on" : ""}" data-act="call-chat" data-tip="Chat da call">${ic("message")}${CC.unread && !CC.open ? `<span class="cc-badge">${CC.unread > 9 ? "9+" : CC.unread}</span>` : ""}</button><span class="ctl-sep"></span><button class="ctl red" data-act="voice-leave" data-tip="Desconectar">${ic("phoneOff")}</button>`;
}

/* --- sobreposição de jogo (app de PC): quem está na call, por cima do jogo --- */
let ovLast = "";
function overlayState() {
  if (!V.channelId || !S.me || S.settings.overlay === false) return { on: false };
  const c = chan(V.channelId);
  const people = [...S.voice.values()].filter(v => v.channelId === V.channelId).map(v => {
    const u = user(v.userId);
    return {
      id: v.userId, name: u.username || "?", color: u.color || "#555",
      // "?ov=1": cópia separada no cache, com a permissão para a janela da sobreposição (que não é deste site) mostrar a imagem
      av: IS_IMG(u.avatar) ? new URL(u.avatar + (u.avatar.startsWith("/f/") ? "?ov=1" : ""), location.origin).href : u.avatar || "",
      speaking: V.speaking.has(v.userId) && !(v.userId === S.me.id && (S.muted || S.deaf)),
      muted: v.userId === S.me.id ? !!(S.muted || S.deaf) : !!v.muted, deaf: v.userId === S.me.id ? !!S.deaf : !!v.deaf, live: !!v.screen
    };
  });
  return { on: true, pos: S.settings.overlayPos || "tl", title: c ? (c.dm ? dmTitle(c) : c.name) : "Call", people };
}
if (window.nexoraDesktop && window.nexoraDesktop.overlay) setInterval(() => {
  let st;
  try { st = overlayState(); } catch { return; }
  const j = JSON.stringify(st);
  if (j === ovLast) return;
  ovLast = j;
  try { window.nexoraDesktop.overlay(st); } catch {}
}, 200);
function renderOverlaySettings() {
  const pos = S.settings.overlayPos || "tl", P = [["tl", "↖ Em cima, à esquerda"], ["tr", "↗ Em cima, à direita"], ["bl", "↙ Embaixo, à esquerda"], ["br", "↘ Embaixo, à direita"]];
  const desk = !!(window.nexoraDesktop && window.nexoraDesktop.overlay);
  return `${desk ? "" : `<div class="hint" style="margin:-4px 0 14px">⚠️ A sobreposição funciona no <b>app da Auryx para Windows</b>. No navegador ela não aparece.</div>`}
    ${toggleRow("overlay", "Mostrar sobreposição nos jogos", "Quando você está numa call e vai para o jogo, aparece no canto da tela quem está na call — e acende quem está falando", S.settings.overlay !== false)}
    <span class="label" style="display:block;margin-top:16px">Posição na tela</span>
    <div class="ov-pos" style="margin-top:8px">${P.map(([k, t]) => `<button type="button" class="qopt${k === pos ? " on" : ""}" data-ovpos="${k}"><b>${t}</b></button>`).join("")}</div>
    <div class="hint" style="margin-top:16px">💡 Funciona com jogos em <b>janela</b> ou <b>tela cheia sem bordas</b> (borderless). Em jogos com "tela cheia exclusiva" o Windows não deixa nada aparecer por cima — troque para "sem bordas" nas opções de vídeo do jogo. Os cliques passam direto para o jogo.</div>`;
}
function mountOverlaySettings(p) {
  bindToggles(p);
  p.addEventListener("click", e => {
    const b = e.target.closest("[data-ovpos]");
    if (!b) return;
    S.settings.overlayPos = b.dataset.ovpos; saveSettings();
    $$("[data-ovpos]", p).forEach(x => x.classList.toggle("on", x === b));
  });
}

/* --- chat da call: mensagens de texto ao lado da chamada --- */
const CC = { open: false, unread: 0, cid: null };
function ccMsg(m, prev) {
  if (m.sys) return `<div class="cc-sys">${esc(m.t || "")}</div>`;
  const u = user(m.a), same = prev && !prev.sys && prev.a === m.a && m.ts - prev.ts < 300000;
  return `<div class="cc-msg${same ? " same" : ""}" data-id="${esc(m.id || "")}">${same ? "" : `<div class="cc-head">${avatar(u, 22)}<b>${esc(u.username)}</b><small>${fmtTime(m.ts)}</small></div>`}<div class="cc-t">${m.t ? renderText(m.t).html : ""}${filesHTML(m)}</div></div>`;
}
function ccList() {
  const b = S.msgs.get(V.channelId);
  return b ? b.list.slice(-80) : [];
}
function renderCallChat() {
  const stage = $("#stageView .stage");
  if (!stage) return;
  let el = stage.querySelector(".cc-panel");
  if (!CC.open || !V.channelId) { if (el) el.remove(); return; }
  if (CC.cid !== V.channelId) { CC.cid = V.channelId; if (el) { el.remove(); el = null; } }
  if (!el) {
    el = document.createElement("aside");
    el.className = "cc-panel";
    el.innerHTML = `<header><b>${ic("message", "sm")} Chat da call</b><button class="icon-btn" data-act="call-chat" aria-label="Fechar chat">${ic("x", "sm")}</button></header><div class="cc-list"></div><form class="cc-form"><input maxlength="${msgLimit()}" placeholder="Mensagem para a call…" autocomplete="off"><button class="icon-btn send" aria-label="Enviar">${ic("send", "sm")}</button></form>`;
    el.querySelector("form").onsubmit = e => { e.preventDefault(); sendCallChat(el.querySelector("input")); };
    stage.append(el);
    const b = S.msgs.get(V.channelId);
    if (!b || !b.loaded) loadHistory(V.channelId).then(() => fillCallChat());
    fillCallChat();
    if (!matchMedia("(pointer: coarse)").matches) el.querySelector("input").focus({ preventScroll: true });
  }
}
function fillCallChat() {
  const list = $("#stageView .cc-list");
  if (!list) return;
  const ms = ccList();
  list.innerHTML = ms.length ? ms.map((m, i) => ccMsg(m, ms[i - 1])).join("") : `<p class="cc-empty">Ninguém escreveu ainda. Mande um link, um print ou um oi pra galera da call 👋</p>`;
  list.scrollTop = list.scrollHeight;
  markRead(V.channelId);
}
async function sendCallChat(inp) {
  const text = inp.value.trim();
  if (!text || !V.channelId) return;
  inp.value = "";
  const r = await emit("send", { channelId: V.channelId, text, nonce: Math.random().toString(36).slice(2) });
  if (r && r.error) { toast(r.error, "error"); inp.value = text; }
}
function toggleCallChat() {
  CC.open = !CC.open;
  if (CC.open) CC.unread = 0;
  schedule("stage");
}
function callChatOnMsg(channelId, m) {
  if (!V.channelId || channelId !== V.channelId) return;
  const open = CC.open && S.view === "stage" && $("#stageView .cc-list");
  if (open) { fillCallChat(); return; }
  if (m.a !== S.me.id && !m.sys) { CC.unread++; if (!isDm(channelId)) sfx("mention"); schedule("stage"); }
}

/* ------------------------------------------------------------------ */
/* Atividades na call: música, lousa, jogo da velha,                   */
/* sons para todos e reações voando na tela                            */
/* ------------------------------------------------------------------ */
const ACT_NAMES = { music: "🎵 a música", board: "🎨 a Lousa", ttt: "❌⭕ Jogo da velha" };
const nowServer = () => Date.now() + (S.clockOff || 0);
/* Relógio do servidor para a música: a hora dele chega atrasada pela metade da ida e volta. Mede algumas vezes e fica com a
   resposta mais rápida, que é a mais exata. Sem isto, quem está no 4G ouvia atrás de quem está na fibra. */
async function syncClock() {
  let best = Infinity;
  for (let i = 0; i < 4 && V.channelId; i++) {
    const t0 = performance.now(), r = await emit("time"), rtt = performance.now() - t0;
    if (r.now && rtt < best) { best = rtt; S.clockOff = r.now + rtt / 2 - Date.now(); }
    await new Promise(ok => setTimeout(ok, 120));
  }
}
function startActivity(type) {
  if (!V.channelId) { toast("Entre numa sala de voz primeiro.", "warn"); return; }
  emit("act:start", { type }).then(r => r.error && toast(r.error, "error"));
}
function actMenu(at) {
  menu(at, [
    { label: "Ouvir música juntos", icon: "music", hint: "YouTube e Spotify", run: () => startActivity("music") },
    { label: "Lousa", icon: "brush", hint: "desenhar junto", run: () => startActivity("board") },
    { label: "Jogo da velha", icon: "grid3", hint: "2 jogadores", run: () => startActivity("ttt") },
    V.act && "-",
    V.act && { label: "Encerrar atividade", icon: "x", danger: true, run: () => emit("act:stop", {}) }
  ]);
}
function actElement() {
  const a = V.act;
  let el = V.actEl;
  if (!el || el._type !== a.type) {
    destroyAct();
    el = document.createElement("div");
    el.className = "tile act-panel";
    el.dataset.key = "__act";
    el._type = a.type;
    V.actEl = el;
    ({ music: mountMusic, board: mountBoard, ttt: mountTTT })[a.type](el);
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-mm]");
      if (!b) return;
      e.stopPropagation();
      if (b.dataset.mm === "mute") {
        store.set("musicMute", !musicMuted());
        $$('[data-mm="mute"]', el).forEach(x => { x.innerHTML = ic(musicMuted() ? "volumeX" : "volume"); });
        toast(musicMuted() ? "Música mutada só para você 🔇" : "Música de volta 🔊", "info", 2000);
        if (el._update) el._update(V.act);
      } else { V.actMin = V.focus === "__act"; V.focus = V.actMin ? null : "__act"; schedule("stage"); }
    });
  }
  el.classList.toggle("big", V.focus === "__act");
  return el;
}
const musicMuted = () => !!store.get("musicMute", false);
function destroyAct() {
  if (!V.actEl) return;
  try { V.actEl._destroy && V.actEl._destroy(); } catch {}
  V.actEl.remove();
  V.actEl = null;
}
function onAct(a) {
  if (!V.channelId || a.channelId !== V.channelId) return;
  const prev = V.act && V.act.type;
  V.act = a.type ? a : null;
  if (!V.act) destroyAct();
  else if (V.actEl && V.actEl._type === a.type && V.actEl._update) V.actEl._update(a);
  if (a.type && a.type !== prev) { V.actMin = false; V.focus = "__act"; if (a.by !== S.me.id) toast(`${user(a.by).username} abriu ${ACT_NAMES[a.type]} na call!`, "info"); }
  schedule("stage");
}
const fmtSec = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/* --- YouTube --- */
let ytApi = null;
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApi) return ytApi;
  ytApi = new Promise((res, rej) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch {} res(); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { s.remove(); window.onYouTubeIframeAPIReady = prev; ytApi = null; rej(new Error("Não foi possível carregar o YouTube.")); };      // bloqueado: não deixa um <script> morto a cada tentativa
    document.head.append(s);
  });
  return ytApi;
}
function ytId(url) {
  const s = String(url || "").trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/) || s.match(/^([A-Za-z0-9_-]{11})$/);
  return m ? m[1] : "";
}
/* --- Spotify: player oficial embutido e conta conectada --- */
let spApi = null;
function loadSpotify() {
  if (window.__spIFrameAPI) return Promise.resolve(window.__spIFrameAPI);
  if (spApi) return spApi;
  spApi = new Promise((res, rej) => {
    const prev = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = api => { window.__spIFrameAPI = api; if (prev) try { prev(api); } catch {} res(api); };
    const s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    s.onerror = () => { s.remove(); spApi = null; rej(new Error("Não foi possível carregar o Spotify.")); };
    document.head.append(s);
    setTimeout(() => { if (!window.__spIFrameAPI) { spApi = null; rej(new Error("O Spotify demorou para responder. Tente de novo.")); } }, 15000);
  });
  return spApi;
}
// aceita link (open.spotify.com/intl-pt/track/…), link curto de app e "spotify:track:…"
function spUri(text) {
  const s = String(text || "").trim();
  let m = s.match(/^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]{10,40})$/);
  if (m) return `spotify:${m[1]}:${m[2]}`;
  m = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{10,40})/);
  return m ? `spotify:${m[1]}:${m[2]}` : "";
}
const SP_KIND = { track: "Música", album: "Álbum", playlist: "Playlist", episode: "Episódio", show: "Podcast", artist: "Artista" };
const spKind = uri => (uri || "").split(":")[1] || "";
const spSingle = uri => ["track", "episode"].includes(spKind(uri));      // posição exata só em música/episódio
// Entrar no Spotify sem sair da Auryx: o login fica guardado no app e o player passa a tocar a música inteira
const SP_LOGIN = "https://accounts.spotify.com/login?continue=" + encodeURIComponent("https://open.spotify.com/");
function spotifyLogin(done) {
  if (ANDROID && ANDROID.spotifyLogin) { try { ANDROID.spotifyLogin(); } catch {} window.__axSpotifyDone = () => { toast("Pronto! Se entrou, a música toca inteira agora.", "ok"); done && done(); }; return; }
  if (ANDROID) { toast("Atualize o app Android para entrar no Spotify por aqui.", "warn", 6000); return; }
  const w = window.open(SP_LOGIN, "spotify-login", "width=480,height=720");
  if (!w) { toast("O navegador bloqueou a janela. Entre em open.spotify.com nesta mesma janela do navegador e volte.", "warn", 8000); return; }
  toast("Entre na sua conta do Spotify e feche a janela quando terminar.", "info", 6000);
  const t = setInterval(() => { if (w.closed) { clearInterval(t); toast("Pronto! Se entrou, a música toca inteira agora.", "ok"); done && done(); } }, 800);
}
/* Conta do Spotify (Premium) conectada: o player oficial (Web Playback SDK) toca a música inteira e deixa mudar o volume.
   Login OAuth com PKCE: não precisa de segredo no servidor, só do Client ID (SPOTIFY_CLIENT_ID no Render). */
const SP_SCOPES = "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state";
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const spConnected = () => !!(S.spotifyId && store.get("spTok"));
async function spotifyConnect(done) {
  if (!S.spotifyId) { spotifyLogin(done); return; }
  if (!crypto.subtle) { toast("Abra a Auryx pelo endereço https para conectar o Spotify.", "warn"); return; }
  const verifier = b64u(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = b64u(crypto.getRandomValues(new Uint8Array(12)));
  const redirect = location.origin + "/spotify-callback.html";
  store.set("spPkce", { verifier, state, redirect, client: S.spotifyId, android: !!(ANDROID && ANDROID.spotifyAuth) });
  const url = "https://accounts.spotify.com/authorize?" + new URLSearchParams({ response_type: "code", client_id: S.spotifyId, scope: SP_SCOPES, redirect_uri: redirect, state, code_challenge_method: "S256", code_challenge: challenge });
  window.__axSpotifyDone = () => { if (store.get("spTok")) { toast("Spotify conectado! 🎧 Música inteira e volume liberados.", "ok"); done && done(); } };
  if (ANDROID) { if (ANDROID.spotifyAuth) { try { ANDROID.spotifyAuth(url); } catch {} } else toast("Atualize o app Android para conectar o Spotify.", "warn", 6000); return; }
  const w = window.open(url, "spotify-login", "width=480,height=760");
  if (!w) location.href = url;   // janela bloqueada: faz o login nesta aba e volta sozinho
  else toast("Entre na sua conta do Spotify na janela que abriu.", "info", 5000);
}
window.addEventListener("message", e => { if (e.origin === location.origin && e.data && "axSpotify" in e.data && window.__axSpotifyDone) window.__axSpotifyDone(); });
let spRefreshing = null;
function spToken() {
  const t = store.get("spTok");
  if (!t) return Promise.resolve("");
  if (Date.now() < t.exp) return Promise.resolve(t.a);
  return spRefreshing || (spRefreshing = fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.r, client_id: t.c }) })
    .then(r => r.json()).then(j => {
      if (!j.access_token) throw new Error("refresh");
      store.set("spTok", { a: j.access_token, r: j.refresh_token || t.r, exp: Date.now() + (j.expires_in - 60) * 1000, c: t.c });
      return j.access_token;
    }).catch(() => { store.del("spTok"); return ""; }).finally(() => { spRefreshing = null; }));
}
let spSdk = null;
function loadSpotifySDK() {
  if (spSdk) return spSdk;
  return (spSdk = new Promise((res, rej) => {
    if (window.Spotify) return res(window.Spotify);
    window.onSpotifyWebPlaybackSDKReady = () => res(window.Spotify);
    const sc = document.createElement("script");
    sc.src = "https://sdk.scdn.co/spotify-player.js";
    sc.onerror = () => { sc.remove(); spSdk = null; rej(new Error("load")); };
    document.head.append(sc);
    setTimeout(() => { if (!window.Spotify) { spSdk = null; rej(new Error("load")); } }, 15000);
  }));
}
// Player da conta com a mesma "cara" do controle do embed (loadUri/play/pause/resume/seek/destroy) + volume
async function spSdkController() {
  const Sp = await loadSpotifySDK();
  const ls = {}, fire = (n, d) => (ls[n] || []).forEach(f => { try { f(d); } catch {} });
  const player = new Sp.Player({ name: "Auryx Nexos", getOAuthToken: cb => spToken().then(cb), volume: store.get("musicVol", 60) / 100 });
  const call = async (method, path, body) => {
    const t = await spToken();
    if (!t) throw new Error("conecte sua conta de novo");
    const r = await fetch("https://api.spotify.com/v1/me/player" + path, { method, headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status >= 400) { const j = await r.json().catch(() => ({})); throw new Error((j.error && j.error.message) || "HTTP " + r.status); }
  };
  return new Promise((res, rej) => {
    let device = "", cur = "", loaded = false, lastPlay = 0, settled = false;
    const fail = m => { if (!settled) { settled = true; try { player.disconnect(); } catch {} rej(new Error(m)); } };
    player.addListener("initialization_error", () => fail("init"));
    player.addListener("authentication_error", () => { store.del("spTok"); fail("auth"); });
    player.addListener("account_error", () => fail("premium"));
    player.addListener("player_state_changed", st => { if (st) fire("playback_update", { data: { isPaused: st.paused, position: st.position, duration: st.duration } }); });
    player.addListener("ready", ({ device_id }) => {
      if (settled) return;
      device = device_id; settled = true;
      const play = () => {
        if (!cur || Date.now() - lastPlay < 1500) return;
        lastPlay = Date.now(); loaded = true;
        const single = /^spotify:(track|episode):/.test(cur);
        call("PUT", "/play?device_id=" + encodeURIComponent(device), single ? { uris: [cur] } : { context_uri: cur }).catch(e => toast("Spotify: " + e.message, "error"));
      };
      res({
        sdk: true,
        addListener(n, f) { (ls[n] = ls[n] || []).push(f); },
        activate() { try { player.activateElement(); } catch {} },
        loadUri(uri) { cur = uri; loaded = false; lastPlay = 0; },
        play,
        resume() { if (!loaded) play(); else player.resume(); },
        pause() { player.pause(); },
        seek(sec) { if (loaded) player.seek(Math.max(0, sec * 1000)); },
        setVolume(v) { player.setVolume(Math.max(0, Math.min(1, v))); },
        destroy() { try { player.disconnect(); } catch {} }
      });
    });
    player.connect().then(ok => { if (!ok) fail("connect"); });
    setTimeout(() => fail("timeout"), 15000);
  });
}
const SP_ERR = { premium: "O player do Spotify só funciona com conta Premium — usando o player comum.", auth: "Sua conexão com o Spotify expirou. Conecte de novo.", init: "Este app não roda o player do Spotify (use o navegador ou o Android) — usando o player comum.", load: "Não foi possível carregar o player do Spotify — usando o player comum.", connect: "O Spotify não aceitou a conexão — usando o player comum.", timeout: "O Spotify demorou para responder — usando o player comum." };

/* ---------- Música da call: um player só, fila mista ----------
   A fila é do servidor (lib/musica.js). Aqui há três partes:
   - um motor para cada fonte (YouTube, Spotify), que recebe o estado desejado em sync() e se ajusta sozinho;
   - o controle, que escolhe o motor da faixa atual;
   - a tela: tocando agora, fila e playlists. */
const musicRef = text => ytId(text) || spUri(text);
const musicOp = (op, arg) => emit("music:op", { op, ...arg }).then(r => { if (r.error) toast(r.error, "warn"); return r; });

/* Motor: { sync({ track, playing, pos, hush }), time(), volume(0–100), canVolume(), stop(), destroy() }
   ev: { dur(id, segundos), ended(id), fail(id), changed() } */
/* Cada aparelho demora um tempo próprio para começar a tocar e para pular. O ajuste fino mede o erro depois de cada pulo e
   desconta no seguinte ("lead"); são no máximo 4 por música, para não virar soluço. Erro acima de 1,5 s corrige sempre. */
function ytEngine(box, ev) {
  let player = null, ready = false, alive = true, cur = null, want = null;
  let lead = clamp(+store.get("ytLead", 0.2) || 0, 0, 4), fine = 0, seekAt = 0, learn = false;
  function jump(pos) {
    seekAt = performance.now(); learn = true;
    player.seekTo(pos + (want.playing ? lead : 0), true);
  }
  function tune(w) {
    if (performance.now() - seekAt < 1200 || (player.getVideoData && player.getVideoData().isLive)) return;      // acabou de pular; ao vivo não tem "ponto certo"
    const err = (player.getCurrentTime() || 0) - w.pos, on = w.playing && player.getPlayerState() === 1;
    if (on && learn) { learn = false; lead = clamp(lead - err, 0, 4); store.set("ytLead", Math.round(lead * 100) / 100); }
    if (Math.abs(err) > 1.5) { fine = 0; jump(w.pos); }
    else if (on && Math.abs(err) > 0.12 && fine < 4) { fine++; jump(w.pos); }
  }
  loadYT().then(() => {
    if (!alive) return;
    const f = document.createElement("div");
    box.replaceChildren(f);
    player = new YT.Player(f, {
      width: "100%", height: "100%",
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3, origin: location.origin },
      events: {
        onReady: () => { ready = true; player.setVolume(store.get("musicVol", 60)); if (want) sync(want); },
        onStateChange: e => {
          if (!cur) return;
          const live = player.getVideoData && player.getVideoData().isLive;
          if (e.data === 1 && !live) ev.dur(cur.id, player.getDuration() || 0);
          if (e.data === 1) setTimeout(() => { if (alive) ev.again(); }, 1300);      // começou (ou pulou): confere logo se caiu no ponto
          if (e.data === 0) ev.ended(cur.id);
        },
        onError: () => { if (cur) ev.fail(cur.id); }
      }
    });
  }).catch(e => { if (alive) toast(e.message, "error"); });
  function sync(w) {
    want = w;
    if (!ready) return;
    if (w.hush) player.mute(); else player.unMute();
    if (!cur || cur.id !== w.track.id) {
      cur = w.track; fine = 0; learn = false; seekAt = 0;
      player[w.playing ? "loadVideoById" : "cueVideoById"]({ videoId: cur.ref, startSeconds: w.pos });
      return;
    }
    const ps = player.getPlayerState();
    if (ps !== 3) tune(w);
    if (w.playing && ps !== 1 && ps !== 3 && ps !== 0) player.playVideo();
    if (!w.playing && ps === 1) player.pauseVideo();
  }
  return {
    sync,
    time: () => ({ dur: ready && cur ? player.getDuration() || 0 : 0 }),
    volume(v) { if (ready) player.setVolume(v); },
    canVolume: () => true,
    stop() { want = cur = null; if (ready) try { player.stopVideo(); } catch {} },
    destroy() { alive = false; try { if (player) player.destroy(); } catch {} box.replaceChildren(); }
  };
}
function spEngine(box, ev) {
  let ctl = null, ready = false, creating = false, sdkFailed = false, api = null, alive = true, cur = null, want = null;
  let pb = { paused: true, pos: 0, dur: 0 };
  const useSdk = () => spConnected() && !sdkFailed;
  const secs = () => (want && spSingle(want.track.ref) ? want.pos : 0);
  function drop() {
    if (ctl) try { ctl.destroy(); } catch {}
    ctl = null; ready = creating = false; cur = null; pb = { paused: true, pos: 0, dur: 0 };
    box.replaceChildren();
  }
  function wire(c) {
    c.addListener("playback_update", e => {
      const d = e && e.data;
      if (!d) return;
      const over = pb.dur > 0 && !pb.paused && d.isPaused && d.position === 0 && pb.pos > 1000;
      pb = { paused: d.isPaused, pos: d.position || 0, dur: d.duration || 0 };
      if (!cur) return;
      if (pb.dur && spSingle(cur.ref)) ev.dur(cur.id, pb.dur / 1000);
      if (over) ev.ended(cur.id);
    });
  }
  function begin() {                          // toca do ponto em que a call está
    if (!want || !want.playing || want.hush) return;
    ctl.play();
    const at = secs();
    if (at > 2) setTimeout(() => { if (alive && ctl && cur === want?.track) ctl.seek(secs()); }, 900);
  }
  function create() {
    if (creating || ctl) return;
    creating = true;
    if (useSdk()) {
      spSdkController().then(c => {
        if (!alive) { c.destroy(); return; }
        ctl = c; ready = true; creating = false;
        wire(c); c.setVolume(store.get("musicVol", 60) / 100); ev.changed();
        if (want) sync(want);
      }).catch(e => { creating = false; sdkFailed = true; toast(SP_ERR[e.message] || "Spotify: " + e.message, "warn", 7000); ev.changed(); if (alive && want) create(); });
      return;
    }
    loadSpotify().then(x => {
      if (!alive || !want) { creating = false; return; }
      api = x;
      const f = document.createElement("div");
      box.replaceChildren(f);
      cur = want.track;
      api.createController(f, { width: "100%", height: "100%", uri: cur.ref }, c => {
        creating = false;
        if (!alive) { try { c.destroy(); } catch {} return; }
        ctl = c;
        c.addListener("ready", () => { if (ready) return; ready = true; begin(); });
        wire(c); ev.changed();
      });
    }).catch(e => { creating = false; if (alive) toast(e.message, "error"); });
  }
  function sync(w) {
    want = w;
    if (!ctl) { create(); return; }
    if (!ready) return;
    if (!cur || cur.id !== w.track.id) {
      cur = w.track; pb = { paused: true, pos: 0, dur: 0 };
      ctl.loadUri(cur.ref);
      setTimeout(() => { if (alive && ctl && cur === w.track) begin(); }, ctl.sdk ? 0 : 600);
      return;
    }
    if (w.playing && !w.hush && pb.paused) ctl.resume();
    if ((!w.playing || w.hush) && !pb.paused) ctl.pause();
    if (w.playing && !w.hush && spSingle(cur.ref) && pb.dur && w.pos * 1000 < pb.dur && Math.abs(pb.pos / 1000 - w.pos) > 2.5) ctl.seek(w.pos);
  }
  return {
    sync,
    time: () => ({ dur: pb.dur / 1000, pos: pb.pos / 1000 }),
    volume(v) { if (ctl && ctl.sdk) ctl.setVolume(v / 100); },
    canVolume: () => !!(ctl && ctl.sdk),
    activate() { if (ctl && ctl.activate) ctl.activate(); },
    account: () => (ctl && ctl.sdk ? "sdk" : spConnected() ? "falhou" : ""),
    login() { spotifyConnect(() => { if (!alive) return; sdkFailed = false; drop(); if (want) create(); ev.changed(); }); },
    logout() { store.del("spTok"); sdkFailed = false; drop(); if (want) create(); ev.changed(); },
    stop() { want = null; cur = null; if (ctl && ready && !pb.paused) ctl.pause(); },
    destroy() { alive = false; drop(); }
  };
}

function mountMusic(el) {
  const vol0 = store.get("musicVol", 60);
  el.innerHTML = `<div class="ms">
    <div class="ms-main">
      <div class="ms-screen"><div class="ms-eng" data-src="youtube"></div><div class="ms-eng" data-src="spotify"></div><div class="ms-card"></div>
        <div class="ms-empty">${ic("music", "lg")}<b>Nada tocando ainda</b><small>Cole um link do YouTube ou do Spotify. Todo mundo na call ouve junto.</small></div></div>
      <div class="ms-now"><span class="eq"><i></i><i></i><i></i></span><div><b></b><small></small></div></div>
      <div class="ms-bar"><button class="icon-btn ms-play" type="button" data-ms="toggle" aria-label="Tocar ou pausar para todos">${ic("play")}</button><button class="icon-btn" type="button" data-ms="skip" data-tip="Próxima">${ic("skip")}</button>
        <span class="ms-t">0:00</span><input type="range" class="ms-seek" min="0" max="100" value="0" step="0.5" aria-label="Posição da música"><span class="ms-d">0:00</span>
        <button class="icon-btn" type="button" data-mm="mute" data-tip="Mutar a música só para você">${ic(musicMuted() ? "volumeX" : "volume")}</button><input type="range" class="ms-vol" min="0" max="100" step="5" value="${vol0}" aria-label="Volume só para você"><button class="icon-btn" type="button" data-mm="min" data-tip="Diminuir ou ampliar">${ic("minimize")}</button></div>
      <div class="ms-sp hidden"></div>
    </div>
    <div class="ms-side">
      <form class="ms-add"><input placeholder="${S.musicSearch ? "Nome da música ou link" : "Cole o link da música"}" aria-label="Adicionar música" spellcheck="false" enterkeyhint="${S.musicSearch ? "search" : "done"}"><button class="btn primary">Adicionar</button></form>
      ${S.musicSearch ? "" : `<p class="ms-hint">A busca por nome ainda não está ligada: por enquanto, cole o link da música.${S.me && S.me.admin ? " ADM: defina <b>YOUTUBE_API_KEY</b> no servidor para ligar." : ""}</p>`}
      <div class="ms-results hidden"></div>
      <div class="ms-tabs" role="tablist"><button type="button" role="tab" data-mstab="queue" class="on">Fila</button><button type="button" role="tab" data-mstab="lists">Playlists</button></div>
      <div class="ms-list" data-pane="queue"></div><div class="ms-list hidden" data-pane="lists"></div>
    </div></div>`;
  const q = s => el.querySelector(s), st = () => (V.act && V.act.type === "music" ? V.act.state : null);
  const posOf = s => s.pos + (s.playing ? (nowServer() - s.at) / 1000 : 0);
  const single = t => t.source === "youtube" || spSingle(t.ref);
  const engines = {}, reported = new Set();
  let tab = "queue", seeking = false, lists = null;
  const ev = {
    dur(id, d) { const s = st(), k = id + ":" + Math.round(d); if (s && s.now && s.now.id === id && d > (s.dur || 0) && !reported.has(k)) { reported.add(k); musicOp("dur", { from: id, dur: d }); } },
    ended(id) { musicOp("ended", { from: id }); },
    fail(id) { musicOp("fail", { from: id }); },
    changed() { drawAccount(); drawVolume(); },
    again() { sync(); }
  };
  const engine = src => engines[src] || (engines[src] = (src === "youtube" ? ytEngine : spEngine)(q(`[data-src="${src}"]`), ev));
  function sync() {
    const s = st();
    if (!s) return;
    for (const [src, e] of Object.entries(engines)) if (!s.now || s.now.source !== src) e.stop();
    $$(".ms-eng", el).forEach(b => b.classList.toggle("on", !!s.now && b.dataset.src === s.now.source));
    if (s.now) engine(s.now.source).sync({ track: s.now, playing: s.playing, pos: Math.max(0, posOf(s)), hush: S.deaf || musicMuted() });
  }
  const label = t => t.title || (t.source === "youtube" ? "Vídeo do YouTube" : `${SP_KIND[spKind(t.ref)] || "Faixa"} do Spotify`);
  const thumb = t => (t.source === "youtube" ? `<img src="https://i.ytimg.com/vi/${esc(t.ref)}/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer">` : t.img ? `<img src="${esc(t.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="ms-ph">${ic("music", "sm")}</span>`);
  const srcName = t => (t.source === "youtube" ? "YouTube" : "Spotify");
  function draw() {
    const s = st();
    if (!s) return;
    const t = s.now;
    q(".ms-empty").classList.toggle("hidden", !!t);
    q(".ms-now").classList.toggle("hidden", !t);
    if (t) { q(".ms-now b").textContent = label(t); q(".ms-now small").textContent = `${srcName(t)}, pedida por ${user(t.by).username}`; }
    q(".ms-now .eq").classList.toggle("on", s.playing);
    q('[data-ms="toggle"]').innerHTML = ic(s.playing ? "pause" : "play");
    q('[data-ms="toggle"]').disabled = q('[data-ms="skip"]').disabled = !t;
    q(".ms-seek").disabled = !t || !single(t);
    q('[data-mstab="queue"]').textContent = s.queue.length ? `Fila (${s.queue.length})` : "Fila";
    q('[data-pane="queue"]').innerHTML = s.queue.length
      ? `<ol>${s.queue.map((x, i) => `<li draggable="true" data-qid="${esc(x.id)}">${thumb(x)}<div><b>${esc(label(x))}</b><small>${srcName(x)}, por ${esc(user(x.by).username)}</small></div>
        <span class="ms-acts"><button class="icon-btn" type="button" data-q="jump" data-tip="Tocar agora" aria-label="Tocar agora">${ic("play", "sm")}</button><button class="icon-btn ms-up" type="button" data-q="up" ${i ? "" : "disabled"} data-tip="Subir" aria-label="Subir na fila">${ic("chevron", "sm")}</button><button class="icon-btn" type="button" data-q="down" ${i < s.queue.length - 1 ? "" : "disabled"} data-tip="Descer" aria-label="Descer na fila">${ic("chevron", "sm")}</button><button class="icon-btn" type="button" data-q="remove" data-tip="Tirar da fila" aria-label="Tirar da fila">${ic("x", "sm")}</button></span></li>`).join("")}</ol>
        <button class="btn sm ghost" type="button" data-ms="clear">Esvaziar a fila</button>`
      : `<p class="ms-hint">A fila está vazia. As próximas músicas aparecem aqui, na ordem em que chegarem.</p>`;
    drawCard(); drawAccount(); drawVolume();
  }
  // Spotify pela conta da pessoa não tem janela própria: mostra a capa
  function drawCard() {
    const s = st(), t = s && s.now, on = !!t && t.source === "spotify" && engines.spotify && engines.spotify.account() === "sdk";
    q(".ms-card").classList.toggle("on", !!on);
    q(".ms-card").innerHTML = on ? `${thumb(t)}<div><b>${esc(label(t))}</b><small>Tocando pela sua conta do Spotify</small></div>` : "";
  }
  function drawVolume() { const s = st(), e = s && s.now && engines[s.now.source], can = !e || e.canVolume(); q(".ms-vol").disabled = !can; q(".ms-vol").title = can ? "Volume só para você" : "Conecte sua conta do Spotify para mudar o volume"; }
  function drawAccount() {
    const s = st(), box = q(".ms-sp"), on = !!(s && s.now && s.now.source === "spotify" && engines.spotify);
    box.classList.toggle("hidden", !on);
    if (!on) return;
    const a = engines.spotify.account(), full = S.musicSearch ? `<button class="btn sm" type="button" data-ms="full">Tocar pelo YouTube</button>` : "";
    box.innerHTML = a === "sdk" ? `<small>Música inteira, pela sua conta do Spotify.</small><button class="btn sm ghost" type="button" data-ms="sp-out">Desconectar</button>`
      : a === "falhou" ? `<small>O player da sua conta não abriu neste aparelho. Você está ouvindo pelo player comum.</small>${full}<button class="btn sm ghost" type="button" data-ms="sp-out">Desconectar</button>`
      : `<small>Ouvindo só 30 segundos? ${S.spotifyId ? "Conecte sua conta Premium para ouvir a música inteira." : "O Spotify só toca inteira para quem está logado nele."}</small><button class="btn sm primary" type="button" data-ms="sp-in">${S.spotifyId ? "Conectar minha conta" : "Entrar no Spotify"}</button>${full}`;
  }
  /* playlists do servidor */
  const inServer = !isDm(V.channelId);
  async function loadLists() {
    if (!inServer) { lists = []; drawLists(); return; }
    const r = await emit("playlist:list", {});
    if (r.error) { toast(r.error, "warn"); return; }
    lists = r.lists; el._max = r; drawLists();
  }
  function drawLists() {
    const p = q('[data-pane="lists"]');
    if (!inServer) { p.innerHTML = `<p class="ms-hint">Playlists ficam guardadas nos servidores. Numa call privada, use a fila.</p>`; return; }
    if (!lists) { p.innerHTML = `<p class="ms-hint">Carregando…</p>`; return; }
    p.innerHTML = `<form class="ms-save"><input maxlength="40" placeholder="Nome da playlist" aria-label="Nome da playlist"><button class="btn sm">Salvar a fila atual</button></form>` + (lists.length
      ? `<ul>${lists.map(l => `<li data-lid="${esc(l.id)}"><span class="ms-ph">${ic("music", "sm")}</span><div><b>${esc(l.name)}</b><small>${l.count} ${l.count === 1 ? "música" : "músicas"}, de ${esc(user(l.by).username)}</small></div>
        <span class="ms-acts"><button class="btn sm" type="button" data-l="add">Pôr na fila</button><button class="icon-btn" type="button" data-l="more" aria-label="Mais opções" data-tip="Mais opções">${ic("chevron", "sm")}</button></span></li>`).join("")}</ul>`
      : `<p class="ms-hint">Nenhuma playlist neste servidor. Monte uma fila e salve aqui para usar outro dia.</p>`);
  }
  const loadList = async (id, replace) => { const r = await emit("playlist:load", { id, replace }); if (r.error) return toast(r.error, "warn"); toast(replace ? "Playlist tocando." : `${r.count} ${r.count === 1 ? "música adicionada" : "músicas adicionadas"} à fila.`, "ok"); setTab("queue"); };
  function listMenu(at, l) {
    menu(at, [
      { label: "Tocar agora", icon: "play", hint: "troca a fila atual", run: () => loadList(l.id, true) },
      { label: "Pôr no fim da fila", icon: "plus", run: () => loadList(l.id) },
      l.edit && "-",
      l.edit && { label: "Renomear", icon: "edit", run: () => askName("Renomear playlist", l.name, async name => { const r = await emit("playlist:rename", { id: l.id, name }); if (r.error) toast(r.error, "warn"); return !r.error; }) },
      l.edit && { label: "Atualizar com a fila atual", icon: "refresh", run: async () => { const r = await emit("playlist:save", { id: l.id, name: l.name }); toast(r.error || "Playlist atualizada.", r.error ? "warn" : "ok"); } },
      l.edit && { label: "Excluir", icon: "trash", danger: true, run: () => modal({ title: "Excluir playlist", sub: esc(l.name), body: `<p style="color:var(--text-2)">Ela some para todo mundo do servidor. Não dá para desfazer.</p><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>Excluir</button></div>`,
        onMount(m, close) { m.querySelector("[data-go]").onclick = async () => { const r = await emit("playlist:delete", { id: l.id }); if (r.error) { toast(r.error, "warn"); return; } close(); toast("Playlist excluída.", "ok"); }; } }) }
    ]);
  }
  const askName = (title, value, save) => modal({ title, body: `<label class="field"><span>Nome</span><input data-n maxlength="40" value="${esc(value)}"></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Salvar</button></div>`,
    onMount(m, close) { const i = m.querySelector("[data-n]"), go = async () => { if (await save(i.value.trim())) close(); }; m.querySelector("[data-go]").onclick = go; i.addEventListener("keydown", e => { if (e.key === "Enter") go(); }); i.focus(); i.select(); } });
  function setTab(t) {
    tab = t;
    $$("[data-mstab]", el).forEach(b => { b.classList.toggle("on", b.dataset.mstab === t); b.setAttribute("aria-selected", b.dataset.mstab === t); });
    $$("[data-pane]", el).forEach(p => p.classList.toggle("hidden", p.dataset.pane !== t));
    if (t === "lists") { drawLists(); loadLists(); }
  }
  const results = q(".ms-results");
  const add = async (ref, swap) => { const r = await emit("music:add", { ref, swap }); if (r.error) { toast(r.error, "warn"); return false; } if (r.queued) toast("Adicionada à fila.", "ok", 1800); return true; };
  function showResults(r, swap) {
    results.innerHTML = `<div class="ms-rh"><b>${r.from ? `Escolha a versão de “${esc(r.from)}”` : "Escolha a música"}</b><button class="icon-btn" type="button" data-rx aria-label="Fechar resultados">${ic("x", "sm")}</button></div>` + r.results.map(x => `<button type="button" data-r="${esc(x.id)}"><img src="${esc(x.thumb)}" alt="" referrerpolicy="no-referrer"><span><b>${esc(x.title)}</b><small>${esc(x.channel)}</small></span></button>`).join("");
    results._swap = swap;
    results.classList.remove("hidden");
  }
  async function search(text, swap) {
    if (!S.musicSearch) { toast("A busca por nome ainda não está ligada. Cole o link da música do YouTube ou do Spotify.", "warn", 6000); return false; }
    const r = await emit("music:search", { q: text });
    if (r.error) { toast(r.error, "warn", 7000); return false; }
    if (!r.results.length) { toast("Nada encontrado com esse nome.", "warn"); return false; }
    showResults(r, swap);
    return true;
  }
  q(".ms-add").addEventListener("submit", async e => {
    e.preventDefault();
    const inp = q(".ms-add input"), text = inp.value.trim(), ref = musicRef(text), b = q(".ms-add button");
    if (!text) return;
    b.classList.add("loading");
    const ok = await (ref ? add(ref) : /^https?:\/\//i.test(text) ? (toast("Esse link não é do YouTube nem do Spotify.", "warn"), false) : search(text));
    b.classList.remove("loading");
    if (ok) { inp.value = ""; if (ref) results.classList.add("hidden"); }
  });
  results.addEventListener("click", async e => {
    if (e.target.closest("[data-rx]")) { results.classList.add("hidden"); return; }
    const b = e.target.closest("[data-r]");
    if (b && await add(b.dataset.r, results._swap)) results.classList.add("hidden");
  });
  q('[data-pane="lists"]').addEventListener("submit", async e => {
    e.preventDefault();
    const i = e.target.querySelector("input"), r = await emit("playlist:save", { name: i.value });
    if (r.error) { toast(r.error, "warn", 5000); return; }
    i.value = ""; toast(`Playlist “${r.list.name}” salva.`, "ok");
  });
  el.addEventListener("click", e => {
    const s = st(), t = e.target.closest("[data-mstab]"), b = e.target.closest("[data-ms]"), row = e.target.closest("[data-qid]"), a = e.target.closest("[data-q]"), l = e.target.closest("[data-l]");
    if (!s) return;
    if (t) return setTab(t.dataset.mstab);
    if (l) { const it = lists.find(x => x.id === l.closest("[data-lid]").dataset.lid); if (it) l.dataset.l === "add" ? loadList(it.id) : listMenu(l, it); return; }
    if (a && row) {
      const id = row.dataset.qid, i = s.queue.findIndex(x => x.id === id), k = a.dataset.q;
      return void (k === "up" || k === "down" ? musicOp("reorder", { id, to: i + (k === "up" ? -1 : 1) }) : musicOp(k, { id }));
    }
    if (!b) return;
    const from = s.now && s.now.id, k = b.dataset.ms;
    if (k === "toggle" && from) musicOp(s.playing ? "pause" : "play", { from });
    if (k === "skip" && from) musicOp("skip", { from });
    if (k === "clear") musicOp("clear");
    if (k === "sp-in") engines.spotify.login();
    if (k === "sp-out") { engines.spotify.logout(); toast("Conta do Spotify desconectada.", "info"); }
    if (k === "full" && s.now) search("https://open.spotify.com/" + s.now.ref.split(":").slice(1).join("/"), from);
  });
  /* arrastar para reordenar (no celular, as setas) */
  let drag = "";
  el.addEventListener("dragstart", e => { const r = e.target.closest && e.target.closest("[data-qid]"); if (r) { drag = r.dataset.qid; e.dataTransfer.effectAllowed = "move"; r.classList.add("drag"); } });
  el.addEventListener("dragover", e => { if (drag && e.target.closest("[data-qid]")) e.preventDefault(); });
  el.addEventListener("drop", e => { const r = e.target.closest("[data-qid]"), s = st(); if (!drag || !r || !s) return; e.preventDefault(); musicOp("reorder", { id: drag, to: s.queue.findIndex(x => x.id === r.dataset.qid) }); });
  el.addEventListener("dragend", () => { drag = ""; $$(".drag", el).forEach(x => x.classList.remove("drag")); });
  el.addEventListener("pointerdown", () => { if (engines.spotify && engines.spotify.activate) engines.spotify.activate(); });
  const seek = q(".ms-seek");
  seek.addEventListener("input", () => { seeking = true; });
  seek.addEventListener("change", () => { seeking = false; const s = st(); if (s && s.now) musicOp("seek", { from: s.now.id, pos: +seek.value }); });
  q(".ms-vol").addEventListener("input", e => { store.set("musicVol", +e.target.value); for (const x of Object.values(engines)) x.volume(+e.target.value); });
  const clock = setInterval(() => {
    const s = st(), t = s && s.now, e = t && engines[t.source], tm = e ? e.time() : {}, dur = t ? s.dur || tm.dur || 0 : 0;
    const cur = !t ? 0 : single(t) ? Math.min(posOf(s), dur || Infinity) : tm.pos || 0;
    if (!seeking) { seek.max = Math.max(1, dur); seek.value = Math.min(cur, dur || cur); }
    q(".ms-t").textContent = fmtSec(cur); q(".ms-d").textContent = fmtSec(dur);
  }, 500);
  const drift = setInterval(sync, 3000);
  el._update = () => { draw(); sync(); };
  el._lists = () => { if (tab === "lists") loadLists(); };
  el._destroy = () => { clearInterval(clock); clearInterval(drift); for (const e of Object.values(engines)) e.destroy(); };
  draw(); sync();
  syncClock().then(sync);
}

/* --- Lousa para desenhar junto --- */
const BOARD_COLORS = ["#ffffff", "#f87171", "#fbbf24", "#34d399", "#22d3ee", "#7c5cff", "#f472b6", "#111111"];
const BOARD_BG = "#151826";
function mountBoard(el) {
  let color = store.get("boardColor", "#ffffff"), size = store.get("boardSize", 6), eraser = false;
  el.innerHTML = `<div class="board"><div class="board-area"><canvas width="1600" height="900"></canvas></div><div class="board-tools">${BOARD_COLORS.map(c => `<button class="bcol" style="--c:${c}" data-col="${c}" data-tip="Cor"></button>`).join("")}<input type="range" min="2" max="40" value="${size}" class="bsize" data-tip="Espessura"><button class="icon-btn" data-bt="eraser" data-tip="Borracha">${ic("x")}</button><span class="ctl-sep"></span><button class="btn sm" data-bt="clear">Limpar</button><button class="btn sm" data-bt="save">${ic("download", "sm")}Salvar</button></div></div>`;
  const cv = el.querySelector("canvas"), g = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  const clear = () => { g.fillStyle = BOARD_BG; g.fillRect(0, 0, W, H); };
  const drawSeg = s => {
    const p = s.p;
    if (!p || p.length < 2) return;
    g.strokeStyle = s.e ? BOARD_BG : s.c;
    g.lineWidth = s.w * (W / 1000);
    g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath();
    g.moveTo(p[0] * W, p[1] * H);
    if (p.length === 2) g.lineTo(p[0] * W + 0.1, p[1] * H);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * W, p[i + 1] * H);
    g.stroke();
  };
  const tools = () => {
    $$(".bcol", el).forEach(b => b.classList.toggle("on", !eraser && b.dataset.col === color));
    el.querySelector('[data-bt="eraser"]').classList.toggle("on", eraser);
  };
  clear();
  for (const s of (V.act && V.act.strokes) || []) drawSeg(s);
  tools();
  let drawing = null, buf = [], last = null, flushT = 0;
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
  const flush = () => {
    flushT = 0;
    if (buf.length < 2) return;
    const seg = { k: "seg", id: drawing, c: color, w: size, e: eraser, p: buf.map(v => Math.round(v * 10000) / 10000) };
    if (S.socket) S.socket.emit("act:ev", seg);
    buf = buf.slice(-2);
  };
  cv.addEventListener("pointerdown", e => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    drawing = Math.random().toString(36).slice(2, 10);
    last = pt(e);
    buf = [...last];
    drawSeg({ c: color, w: size, e: eraser, p: buf });
  });
  cv.addEventListener("pointermove", e => {
    if (!drawing) return;
    const p = pt(e);
    drawSeg({ c: color, w: size, e: eraser, p: [...last, ...p] });
    last = p;
    buf.push(...p);
    if (buf.length > 380) flush();
    else if (!flushT) flushT = setTimeout(flush, 45);
  });
  const end = () => { if (!drawing) return; clearTimeout(flushT); flush(); drawing = null; buf = []; };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);
  el.addEventListener("click", e => {
    const c = e.target.closest("[data-col]");
    if (c) { color = c.dataset.col; eraser = false; store.set("boardColor", color); tools(); return; }
    const b = e.target.closest("[data-bt]");
    if (!b) return;
    if (b.dataset.bt === "eraser") { eraser = !eraser; tools(); }
    if (b.dataset.bt === "clear") { clear(); if (S.socket) S.socket.emit("act:ev", { k: "clear" }); }
    if (b.dataset.bt === "save") { const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "lousa-nexora.png"; a.click(); }
  });
  el.querySelector(".bsize").addEventListener("input", e => { size = +e.target.value; store.set("boardSize", size); });
  el._onEv = ev => { if (ev.k === "clear") clear(); else drawSeg(ev); };
}

/* --- Jogo da velha --- */
// As regras ficam no servidor (lib/velha.js). Aqui só se desenha o estado e se manda a intenção da jogada.
// O texto entra por textContent, nunca como HTML.
function mountTTT(el) {
  const st = () => (V.act && V.act.type === "ttt" ? V.act.state : null);
  const send = msg => emit("act:ttt", msg).then(r => r.error && toast(r.error, "warn"));
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const button = (cls, text, msg) => { const b = node("button", cls, text); b.type = "button"; b.onclick = () => send(msg); return b; };
  const nameOf = id => user(id).username || "?";
  let lastWin = "";
  const draw = () => {
    const s = st();
    if (!s) return;
    const mine = s.x === S.me.id ? "X" : s.o === S.me.id ? "O" : "", who = m => (m === "X" ? s.x : s.o);
    const root = node("div", "ttt"), players = node("div", "ttt-players"), board = node("div", "ttt-board");
    for (const m of ["X", "O"]) {
      const tp = node("div", "tp" + (s.turn === m && !s.win ? " on" : ""));
      tp.append(node("span", "mark " + m.toLowerCase(), m));
      if (who(m)) { tp.insertAdjacentHTML("beforeend", avatar(user(who(m)), 26)); tp.append(node("b", "", nameOf(who(m)))); }
      else if (!mine) tp.append(button("btn sm", "Jogar como " + m, { op: "join", as: m }));
      else tp.append(node("b", "", "Esperando…"));
      tp.append(node("em", "", String(s.score[m])));
      players.append(tp);
    }
    s.b.forEach((v, i) => {
      const c = button("cell" + (v === "X" ? " x" : v === "O" ? " o" : "") + (s.line.includes(i) ? " win" : ""), v, { op: "play", i });
      c.disabled = !!v || !!s.win || !mine || mine !== s.turn || !s.x || !s.o;
      c.setAttribute("aria-label", `Casa ${i + 1}${v ? ": " + v : ""}`);
      board.append(c);
    });
    const status = s.win === "draw" ? "Deu velha! 🤝" : s.win ? `${nameOf(who(s.win))} venceu! 🏆` : !s.x || !s.o ? "Esperando jogadores…" : s.turn === mine ? "Sua vez!" : `Vez de ${nameOf(who(s.turn))} (${s.turn})`;
    root.append(players, board, node("div", "ttt-status", status));
    if (s.win && mine) root.append(button("btn primary sm", "Nova rodada", { op: "again" }));
    if (mine) root.append(button("btn ghost sm", "Sair do jogo", { op: "quit" }));
    el.replaceChildren(root);
    const key = s.win ? s.win + s.b.join("") + s.score.X + s.score.O : "";
    if (key && key !== lastWin) { if (s.win !== "draw" && who(s.win) === S.me.id) confetti(); sfx(s.win === "draw" ? "unlive" : "live"); }
    lastWin = key;
  };
  draw();
  el._update = draw;
}

/* --- sons para todos (gerados na hora, sem baixar nada) --- */
const SOUNDS = { buzina: "📯 Buzina", palmas: "👏 Palmas", tada: "🎉 Tadã", badum: "🥁 Ba-dum-tss", erro: "❌ Errou!", grilo: "🦗 Grilos", suspense: "😱 Suspense", vitoria: "🏆 Vitória", sino: "🔔 Sino", boing: "🤪 Boing" };
function synth() {
  sfxCtx = sfxCtx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
  if (sfxCtx.state === "suspended") sfxCtx.resume();
  clearTimeout(sfxIdle);
  sfxIdle = setTimeout(() => sfxCtx && sfxCtx.suspend(), 8000);
  return sfxCtx;
}
function playSound(k) {
  if (S.deaf || !SOUNDS[k]) return;
  const c = synth(), t0 = c.currentTime + 0.02, out = c.createGain();
  out.gain.value = 0.35;
  out.connect(c.destination);
  const tone = (f, t, d, type = "sine", v = 0.5, f2) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
  };
  const noise = (t, d, v = 0.5, fType = "highpass", freq = 1000) => {
    const len = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, len, c.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = fType; f.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f).connect(g).connect(out); s.start(t);
  };
  switch (k) {
    case "buzina": for (const f of [415, 523, 622]) for (let i = 0; i < 3; i++) tone(f, t0 + i * 0.32, 0.28 + (i === 2 ? 0.5 : 0), "sawtooth", 0.18); break;
    case "palmas": for (let i = 0; i < 18; i++) noise(t0 + i * 0.07 + Math.random() * 0.04, 0.09, 0.6, "bandpass", 1400 + Math.random() * 800); break;
    case "tada": [523, 659, 784, 1047].forEach((f, i) => tone(f, t0 + i * 0.09, i === 3 ? 0.9 : 0.25, "triangle", 0.4)); break;
    case "badum": tone(150, t0, 0.25, "sine", 0.9, 50); noise(t0 + 0.28, 0.18, 0.5, "bandpass", 1800); tone(120, t0 + 0.28, 0.2, "sine", 0.6, 60); noise(t0 + 0.62, 1.1, 0.35, "highpass", 6000); break;
    case "erro": tone(300, t0, 0.25, "square", 0.25, 280); tone(220, t0 + 0.28, 0.5, "square", 0.25, 150); break;
    case "grilo": for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) tone(4200, t0 + i * 0.22 + j * 0.035, 0.03, "sine", 0.15); break;
    case "suspense": tone(220, t0, 1.6, "sawtooth", 0.25, 110); tone(233, t0, 1.6, "sawtooth", 0.2, 116); break;
    case "vitoria": [[523, 0], [523, 0.15], [523, 0.3], [659, 0.45], [784, 0.75], [659, 1.05], [784, 1.2]].forEach(([f, d], i) => tone(f, t0 + d, i === 6 ? 0.8 : 0.2, "square", 0.18)); break;
    case "sino": for (const [f, v] of [[880, 0.4], [1760, 0.15], [2640, 0.08]]) tone(f, t0, 1.8, "sine", v); break;
    case "boing": tone(180, t0, 0.5, "sine", 0.6, 600); tone(600, t0 + 0.5, 0.3, "sine", 0.4, 300); break;
  }
}
function sendSound(k) {
  playSound(k);
  if (S.socket) S.socket.emit("call:fx", { k: "sound", v: k });
  floatFx(SOUNDS[k].split(" ")[0], S.me.id);
}
function soundMenu(at) {
  popover(at, `<span class="label">Sons para todos da call</span><div class="sound-grid">${Object.entries(SOUNDS).map(([k, n]) => `<button data-snd="${k}">${n}</button>`).join("")}</div>`, "emoji-pop", el => {
    el.addEventListener("click", e => { const b = e.target.closest("[data-snd]"); if (b) sendSound(b.dataset.snd); });
  });
}
/* --- reações voando na tela --- */
const CALL_REACTS = ["😂", "❤️", "🔥", "👏", "😮", "😢", "🎉", "💀", "👀", "🤯", "🫡", "💯"];
function sendReaction(e) {
  floatFx(e, S.me.id);
  if (S.socket) S.socket.emit("call:fx", { k: "emoji", v: e });
}
function reactMenu(at) {
  popover(at, `<span class="label">Reagir na call</span><div class="emoji-row big">${CALL_REACTS.map(e => `<button data-e="${e}">${e}</button>`).join("")}</div>`, "emoji-pop", el => {
    el.addEventListener("click", ev => { const b = ev.target.closest("[data-e]"); if (b) sendReaction(b.dataset.e); });
  });
}
function floatFx(emoji, uid) {
  if (S.settings.reduceMotion) return;
  const layer = S.view === "stage" ? $("#stageView") : document.body;
  const el = document.createElement("div");
  el.className = "float-fx";
  el.style.left = (10 + Math.random() * 80) + "%";
  el.style.setProperty("--dx", (Math.random() * 80 - 40).toFixed(0) + "px");
  el.innerHTML = `<span>${esc(emoji)}</span><small>${esc(user(uid).username)}</small>`;
  layer.append(el);
  setTimeout(() => el.remove(), 3000);
}
function onCallFx({ k, v, userId }) {
  if (k === "sound") { playSound(v); floatFx((SOUNDS[v] || "🔊").split(" ")[0], userId); }
  else if (k === "emoji") floatFx(v, userId);
}

/* --- confete (comemorações) --- */
function confetti() {
  if (S.settings.reduceMotion) return;
  const cv = document.createElement("canvas");
  cv.className = "confetti";
  cv.width = innerWidth; cv.height = innerHeight;
  document.body.append(cv);
  const g = cv.getContext("2d"), cols = ["#7c5cff", "#22d3ee", "#f472b6", "#fbbf24", "#34d399", "#f87171"];
  const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4 }));
  const t0 = performance.now();
  const step = t => {
    const el = t - t0;
    g.clearRect(0, 0, cv.width, cv.height);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = Math.max(0, 1 - el / 2600);
      g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore();
    }
    if (el < 2600) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
function updateMini() {
  const el = $("#miniPlayer");
  const uid = S.view !== "stage" && V.channelId ? [...V.watching][0] : null;
  const st = uid && S.voice.get(uid);
  const stream = st && st.screen ? Rede.stream(uid, st.screen) : null;
  if (!stream || !stream.getVideoTracks().some(t => t.readyState === "live")) {
    if (!el.classList.contains("hidden")) { const v = el.querySelector("video"); if (v) v.srcObject = null; el.innerHTML = ""; el.classList.add("hidden"); }
    return;
  }
  if (el._uid !== uid || !el.querySelector("video")) {
    el._uid = uid;
    el.innerHTML = `<video autoplay playsinline muted></video><div class="mini-bar">${ic("monitor", "sm")}<span>${esc(user(uid).username)}</span><button data-act="mini-close" data-uid="${uid}" data-tip="Parar de assistir">${ic("x", "sm")}</button></div>`;
  }
  const v = el.querySelector("video");
  if (v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => {}); }
  el.classList.remove("hidden");
}

/* ------------------------------------------------------------------ */
/* Camadas: modal, menus, popovers, toasts, dicas                      */
/* ------------------------------------------------------------------ */
function modal({ title = "", sub = "", body = "", cls = "", onMount, onClose }) {
  closeMenus();
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${title ? `<header class="modal-head"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}<button class="icon-btn modal-x" type="button" data-close aria-label="Fechar">${ic("x")}</button></header>` : ""}<div class="modal-body">${body}</div></div>`;
  $("#layer").append(wrap);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    wrap.classList.add("out");
    setTimeout(() => wrap.remove(), 180);
    if (onClose) onClose();
  };
  wrap._close = close;
  wrap.addEventListener("mousedown", e => { if (e.target === wrap) close(); });
  wrap.addEventListener("click", e => { if (e.target.closest("[data-close]")) close(); });
  const m = wrap.querySelector(".modal");
  if (onMount) onMount(m, close);
  requestAnimationFrame(() => { const f = m.querySelector("[autofocus], input:not([type=hidden]):not([readonly]), textarea"); if (f) f.focus(); });
  return close;
}
function confirmBox({ title, html, ok = "Confirmar", danger = true }) {
  return new Promise(res => {
    let done = false;
    modal({
      title: esc(title),
      body: `<div style="color:var(--text-2)">${html}</div><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn ${danger ? "danger" : "primary"}" data-ok>${esc(ok)}</button></div>`,
      onMount(m, close) { const b = m.querySelector("[data-ok]"); b.onclick = () => { done = true; close(); res(true); }; setTimeout(() => b.focus(), 50); },
      onClose() { if (!done) res(false); }
    });
  });
}
function closeMenus() { $$("body > .menu, body > .popover").forEach(e => e.remove()); const h = $("#sideHead"); if (h) h.classList.remove("open"); }
function closeTop() {
  const pops = $$("body > .menu, body > .popover");
  if (pops.length) { closeMenus(); return true; }
  const lb = $(".lightbox");
  if (lb) { lb.remove(); return true; }
  const layers = $$("#layer > *").filter(e => e._close && !e.classList.contains("out"));
  if (layers.length) { layers[layers.length - 1]._close(); return true; }
  return false;
}
function placeAt(el, x, y) {
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = clamp(x, 8, innerWidth - w - 8) + "px";
  el.style.top = (y + h > innerHeight - 8 ? Math.max(8, y - h) : y) + "px";
}
function placeNear(el, anchor) {
  const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let x = r.right + 8, y = r.top;
  if (x + w > innerWidth - 8) x = r.left - w - 8;
  if (x < 8) { x = clamp(r.left, 8, innerWidth - w - 8); y = r.bottom + 8; if (y + h > innerHeight - 8) y = r.top - h - 8; }
  el.style.left = x + "px";
  el.style.top = clamp(y, 8, innerHeight - h - 8) + "px";
}
function menu(at, items) {
  closeMenus();
  items = items.filter(Boolean);
  const el = document.createElement("div");
  el.className = "menu";
  el.innerHTML = items.map((it, i) => it === "-" ? "<hr>" : it.html ? `<div class="menu-custom" data-i="${i}">${it.html}</div>` : `<button type="button" data-i="${i}" class="${it.danger ? "danger" : ""}">${it.icon ? ic(it.icon) : ""}<span>${esc(it.label)}</span>${it.hint ? `<small>${esc(it.hint)}</small>` : ""}</button>`).join("");
  document.body.append(el);
  if (at instanceof Element) placeNear(el, at); else placeAt(el, at.x, at.y);
  el.addEventListener("click", e => {
    const b = e.target.closest("button[data-i]");
    if (!b) return;
    const it = items[+b.dataset.i];
    closeMenus();
    if (it && it.run) it.run(e);
  });
  items.forEach((it, i) => { if (it.mount) it.mount(el.querySelector(`[data-i="${i}"]`)); });
  return el;
}
function popover(anchor, html, cls, onMount) {
  closeMenus();
  const el = document.createElement("div");
  el.className = "popover " + cls;
  el.innerHTML = html;
  document.body.append(el);
  if (anchor instanceof Element) placeNear(el, anchor); else placeAt(el, anchor.x, anchor.y);
  const close = () => el.remove();
  if (onMount) onMount(el, close);
  return close;
}
function toast(text, type = "info", ms = 3200) {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${ic(type === "error" ? "x" : type === "ok" ? "check" : type === "warn" ? "info" : "bell")}<span>${esc(text)}</span>`;
  $("#toasts").append(el);
  while ($("#toasts").children.length > 4) $("#toasts").firstElementChild.remove();
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 260); }, ms);
}
function emojiPicker(anchor, onPick) {
  const recent = store.get("recentEmoji", []).slice(0, 9);
  const b = e => `<button type="button" data-e="${e}">${e}</button>`;
  popover(anchor, `${recent.length ? `<span class="label">Recentes</span><div class="emoji-row">${recent.map(b).join("")}</div>` : ""}<span class="label" style="margin-top:8px">Emojis</span><div class="emoji-row">${EMOJIS.map(b).join("")}</div><small style="display:block;color:var(--dim);font-size:11.5px;margin-top:8px">Shift + clique para escolher vários</small>`, "emoji-pop", (el, close) => {
    el.addEventListener("click", e => {
      const t = e.target.closest("[data-e]");
      if (!t) return;
      const em = t.dataset.e;
      store.set("recentEmoji", [em, ...store.get("recentEmoji", []).filter(x => x !== em)].slice(0, 18));
      onPick(em);
      if (!e.shiftKey) close();
    });
  });
}
function profilePop(uid, anchor) {
  const u = user(uid), v = S.voice.get(uid), mine = S.me && uid === S.me.id, f = S.friends.get(uid);
  const steamId = /^\d{17}$/.test(u.steam || "") ? u.steam : "";
  const appid = u.game && /^\d+$/.test(u.game.appid || "") ? u.game.appid : "";
  const game = u.game ? `<div class="sec game-card"><span class="label">Jogando agora</span><div class="gc">${appid ? `<img src="https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/capsule_184x69.jpg" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="gi">${ic("gamepad")}</span>`}<b>${esc(u.game.name)}</b></div>${appid ? `<div class="gl"><a href="steam://run/${appid}">${ic("play", "xs")} Jogar também</a><a href="https://store.steampowered.com/app/${appid}" target="_blank" rel="noopener">Ver na loja</a></div>` : ""}</div>` : "";
  const steam = steamId ? `<div class="sec"><span class="label">Steam</span><div class="gl"><a href="https://steamcommunity.com/profiles/${steamId}" target="_blank" rel="noopener">${ic("steam", "xs")} Perfil Steam</a>${mine ? "" : `<a href="steam://friends/message/${steamId}">Conversar na Steam</a>`}</div></div>` : "";
  const acts = mine ? `<button class="btn sm" data-edit-profile>Editar perfil</button>`
    : `<button class="btn sm primary" data-dm>${ic("message", "sm")}Mensagem</button>${f === "friend" ? "" : f === "out" ? `<button class="btn sm" disabled>Pedido enviado</button>` : f === "in" ? `<button class="btn sm green" data-accept>Aceitar amizade</button>` : `<button class="btn sm" data-addf>${ic("userPlus", "sm")}Adicionar</button>`}${S.view === "chat" && !isDm(S.channelId) ? `<button class="btn sm ghost" data-mention>@</button>` : ""}`;
  popover(anchor, `${bannerHTML(u)}<div class="pc">${avatar(u, 76, true)}${badges(u)}<h3>${nameHTML(u)}${u.pron ? `<small class="pron">${esc(u.pron)}</small>` : ""}</h3><div class="status-line"><i class="dot st-${esc(u.status)}"></i>${STATUS[u.status] || ""}${f === "friend" ? " · Amigo" : ""}</div>${u.cs ? `<div class="cs-bubble">${csText(u)}</div>` : ""}${game}${u.about ? `<div class="sec"><span class="label">Sobre mim</span>${esc(u.about)}</div>` : ""}${steam}<div class="sec"><span class="label">No Auryx Nexos desde</span>${u.created ? new Date(u.created).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</div>${v ? `<div class="sec"><span class="label">Em chamada</span><a data-go-voice="${v.channelId}" style="cursor:pointer">${esc(chan(v.channelId)?.name || "Sala de voz")}</a>${v.screen ? ' <b class="live-tag">AO VIVO</b>' : ""}</div>` : ""}<div class="sec" style="display:flex;gap:8px;flex-wrap:wrap">${acts}</div></div>`, "profile-pop" + (u.pfx ? " pfx-" + u.pfx : ""), (el, close) => {
    el.addEventListener("click", e => {
      if (e.target.closest("[data-mention]")) { close(); insertAtCaret(`@${u.username} `); }
      if (e.target.closest("[data-edit-profile]")) { close(); userSettings("account"); }
      if (e.target.closest("[data-dm]")) { close(); startDM(uid); }
      if (e.target.closest("[data-addf]")) { close(); addFriend(u.username); }
      if (e.target.closest("[data-accept]")) { close(); emit("friend:accept", { userId: uid }).then(r => r.error && toast(r.error, "error")); }
      const g = e.target.closest("[data-go-voice]");
      if (g) { close(); openChannel(g.dataset.goVoice); }
    });
  });
}
const tipEl = () => $("#tip");
let tipTarget = null;
function showTip(t) {
  const tip = tipEl();
  if (!t || !t.dataset.tip || matchMedia("(pointer: coarse)").matches) { tip.classList.remove("show"); return; }
  tip.textContent = t.dataset.tip;
  tip.classList.add("show");
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  let x, y;
  if (t.closest(".rail")) { x = r.right + 12; y = r.top + r.height / 2 - h / 2; }
  else { x = r.left + r.width / 2 - w / 2; y = r.top - h - 8; if (y < 6) y = r.bottom + 8; }
  tip.style.left = clamp(x, 6, innerWidth - w - 6) + "px";
  tip.style.top = clamp(y, 6, innerHeight - h - 6) + "px";
}

/* ------------------------------------------------------------------ */
/* Imagens (avatar / ícone) — reduzidas no navegador antes de enviar   */
/* ------------------------------------------------------------------ */
async function resizeImage(file, size = 128) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Imagem muito grande (máximo 15 MB).");
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const s = Math.min(bmp.width, bmp.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  if (bmp.close) bmp.close();
  let url = c.toDataURL("image/webp", 0.86);
  if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", 0.86);
  if (url.length > 55000) url = c.toDataURL("image/jpeg", 0.6);
  return url;
}
function pickImage(cb) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif";
  inp.onchange = async () => { try { cb(await resizeImage(inp.files[0])); } catch (e) { toast(e.message || "Imagem inválida.", "error"); } };
  inp.click();
}
function iconMenu(anchor, onPick, allowClear = true) {
  popover(anchor, `<div style="display:flex;gap:8px;margin-bottom:10px"><button class="btn sm primary" data-img>${ic("image", "sm")}Enviar imagem</button>${allowClear ? `<button class="btn sm" data-clear>Usar iniciais</button>` : ""}</div><span class="label">Ou escolha um emoji</span><div class="emoji-row">${EMOJIS.map(e => `<button type="button" data-e="${e}">${e}</button>`).join("")}</div>`, "emoji-pop", (el, close) => {
    el.addEventListener("click", e => {
      if (e.target.closest("[data-img]")) { close(); pickImage(onPick); return; }
      if (e.target.closest("[data-clear]")) { close(); onPick(""); return; }
      const t = e.target.closest("[data-e]");
      if (t) { close(); onPick(t.dataset.e); }
    });
  });
}

/* ------------------------------------------------------------------ */
/* Modais de servidor, convite e canal                                 */
/* ------------------------------------------------------------------ */
function addServerModal() {
  modal({
    title: "Adicionar um servidor", sub: "Crie seu próprio espaço ou entre em um que já existe.",
    body: `<button class="choice" data-c="create" style="--k:var(--accent)"><span class="qi">${ic("plus")}</span><span><b>Criar meu servidor</b><small>Para amigos, clã, estudos ou comunidade</small></span>${ic("chevron", "chev")}</button>
      <button class="choice" data-c="join" style="--k:#23d18b"><span class="qi">${ic("link")}</span><span><b>Entrar com convite</b><small>Cole um link ou código de convite</small></span>${ic("chevron", "chev")}</button>
      <button class="choice" data-c="discover" style="--k:#0ea5c6"><span class="qi">${ic("compass")}</span><span><b>Explorar comunidades</b><small>Encontre servidores públicos</small></span>${ic("chevron", "chev")}</button>`,
    onMount(m, close) {
      m.addEventListener("click", e => {
        const b = e.target.closest("[data-c]");
        if (!b) return;
        close();
        setTimeout(() => ({ create: createServerModal, join: () => joinModal(), discover: goDiscover })[b.dataset.c](), 120);
      });
    }
  });
}
function createServerModal() {
  const st = { icon: "🎉", color: pick(COLORS), template: "friends", isPublic: false };
  modal({
    title: "Crie seu servidor", sub: "Dê uma cara ao seu servidor. Dá para mudar tudo depois.", cls: "wide",
    body: `<div class="icon-pick"><div data-icon-prev></div><div style="flex:1"><label class="field" style="margin:0"><span>Nome do servidor</span><input id="sName" maxlength="40" value="Servidor de ${esc(S.me.username)}" autofocus></label></div></div>
      <span class="label">Modelo</span>
      <div class="qgrid" style="margin-top:8px">${Object.entries(TEMPLATES).map(([k, t]) => `<button type="button" class="qopt${k === st.template ? " on" : ""}" data-tpl="${k}"><b>${t.icon} ${t.name}</b><small>${t.desc}</small></button>`).join("")}</div>
      <span class="label">Cor</span>
      <div class="swatches" style="margin:8px 0 18px">${COLORS.map(c => `<button type="button" class="swatch${c === st.color ? " on" : ""}" style="--c:${c}" data-color="${c}" aria-label="Cor ${c}"></button>`).join("")}</div>
      <label class="field"><span>Descrição (opcional)</span><input id="sDesc" maxlength="200" placeholder="Sobre o que é o seu servidor?"></label>
      <div class="toggle-row"><span><b>Servidor público</b><small>Aparece em Explorar e qualquer pessoa pode entrar</small></span><label class="switch"><input type="checkbox" id="sPublic"><i></i></label></div>
      <div class="modal-foot"><button class="btn ghost" data-back>Voltar</button><button class="btn primary" data-go>Criar servidor</button></div>`,
    onMount(m, close) {
      const prev = m.querySelector("[data-icon-prev]");
      const draw = () => { prev.innerHTML = serverIcon({ name: m.querySelector("#sName").value || "?", icon: st.icon, color: st.color }); };
      draw();
      m.querySelector("#sName").addEventListener("input", draw);
      prev.addEventListener("click", () => iconMenu(prev, v => { st.icon = v; draw(); }));
      m.addEventListener("click", e => {
        const tpl = e.target.closest("[data-tpl]");
        if (tpl) { st.template = tpl.dataset.tpl; $$("[data-tpl]", m).forEach(b => b.classList.toggle("on", b === tpl)); if (!IS_IMG(st.icon)) { st.icon = TEMPLATES[st.template].icon; draw(); } }
        const col = e.target.closest("[data-color]");
        if (col) { st.color = col.dataset.color; $$("[data-color]", m).forEach(b => b.classList.toggle("on", b === col)); draw(); }
        if (e.target.closest("[data-back]")) { close(); setTimeout(addServerModal, 120); }
      });
      const go = m.querySelector("[data-go]");
      const submit = async () => {
        const name = m.querySelector("#sName").value.trim();
        if (name.length < 2) { toast("Dê um nome com pelo menos 2 caracteres.", "warn"); return; }
        go.classList.add("loading");
        const r = await emit("server:create", { name, icon: st.icon, color: st.color, template: st.template, description: m.querySelector("#sDesc").value, isPublic: m.querySelector("#sPublic").checked });
        go.classList.remove("loading");
        if (r.error) { toast(r.error, "error"); return; }
        close();
        openServer(r.id);
        toast("Servidor criado! Chame a galera pelo botão de convite. 🎉", "ok", 4000);
        setTimeout(() => inviteModal(r.id), 600);
      };
      go.onclick = submit;
      m.querySelector("#sName").addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
    }
  });
}
function joinModal(code = "") {
  modal({
    title: "Entrar em um servidor", sub: "Cole o convite abaixo para entrar em um servidor existente.",
    body: `<label class="field"><span>Link ou código do convite</span><input id="invCode" placeholder="${esc(location.host)}/convite/hTKzmak2" value="${esc(code)}" autocomplete="off" spellcheck="false"></label>
      <div id="invPrev"></div>
      <div class="hint">Os convites são assim: <span class="kbd">hTKzmak2</span> ou <span class="kbd">${esc(location.host)}/convite/hTKzmak2</span></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Entrar no servidor</button></div>`,
    onMount(m, close) {
      const inp = m.querySelector("#invCode"), prev = m.querySelector("#invPrev"), go = m.querySelector("[data-go]");
      let info = null;
      const look = async () => {
        const v = inp.value.trim();
        info = null;
        if (v.length < 4) { prev.innerHTML = ""; return; }
        const r = await emit("invite:info", { code: v });
        if (inp.value.trim() !== v) return;
        if (r.error) { prev.innerHTML = `<p style="color:var(--red);margin:-6px 0 12px;font-size:13.5px">${esc(r.error)}</p>`; return; }
        info = r;
        const s = r.server;
        prev.innerHTML = `<div class="invite-card" style="--c:${esc(s.color)}">${serverIcon(s)}<div style="min-width:0"><small style="display:block;margin-bottom:2px">${r.inviter ? `${esc(r.inviter)} convidou você para` : "Você foi convidado para"}</small><b>${esc(s.name)}</b><small><span><i class="dot st-online"></i> ${s.online} online</span><span><i class="dot st-offline"></i> ${s.members} membros</span></small></div></div>`;
        go.textContent = r.joined ? "Abrir servidor" : "Aceitar convite";
      };
      inp.addEventListener("input", debounce(look, 350));
      if (code) look();
      const submit = async () => {
        const v = inp.value.trim();
        if (!v) { inp.focus(); return; }
        go.classList.add("loading");
        const r = await emit("invite:join", { code: v });
        go.classList.remove("loading");
        if (r.error) { toast(r.error, "error"); return; }
        close();
        openServer(r.serverId);
        if (!(info && info.joined)) toast(`Bem-vindo(a) a ${S.servers.get(r.serverId)?.name || "servidor"}! 🎉`, "ok");
      };
      go.onclick = submit;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
    }
  });
}
async function inviteModal(sid = S.serverId) {
  const s = S.servers.get(sid);
  if (!s) return;
  const r = await emit("invite:create", { serverId: sid });
  if (r.error) { toast(r.error, "error"); return; }
  let link = LOCAL ? r.code : `${location.origin}/convite/${r.code}`;
  const invHint = x => `Código: <span class="kbd">${esc(x.code)}</span> · ${x.exp ? "vale até " + new Date(x.exp).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "não expira"} · ${x.max ? `até ${x.max} ${x.max === 1 ? "pessoa" : "pessoas"} (${x.uses || 0} usado${(x.uses || 0) === 1 ? "" : "s"})` : "sem limite de pessoas"}`;
  const online = s.members.filter(id => user(id).status !== "offline").length;
  modal({
    title: `Convidar amigos para ${esc(s.name)}`, sub: "Quem abrir o link entra direto no servidor.",
    body: `<div class="invite-card" style="--c:${esc(s.color)}">${serverIcon(s)}<div><b>${esc(s.name)}</b><small><span><i class="dot st-online"></i> ${online} online</span><span><i class="dot st-offline"></i> ${s.members.length} membros</span></small></div></div>
      <span class="label">Link de convite</span>
      <div class="invite-box" style="margin-top:8px"><input readonly value="${esc(link)}"><button class="btn primary sm" type="button" data-copy>Copiar</button></div>
      <div class="hint" style="margin:10px 0 0" data-invhint>${invHint(r)}</div>
      <div class="inv-opts"><label class="field"><span>Expira em</span><select data-hours><option value="0">Nunca</option><option value="1">1 hora</option><option value="6">6 horas</option><option value="24">1 dia</option><option value="168">7 dias</option></select></label><label class="field"><span>Máximo de pessoas</span><select data-uses><option value="0">Sem limite</option><option value="1">1</option><option value="5">5</option><option value="10">10</option><option value="25">25</option><option value="100">100</option></select></label><button class="btn sm" type="button" data-newinv>Gerar link</button></div>
      ${navigator.share ? `<button class="btn ghost" style="margin-top:12px" type="button" data-share>${ic("link", "sm")}Compartilhar…</button>` : ""}`,
    onMount(m) {
      const b = m.querySelector("[data-copy]"), inp = m.querySelector(".invite-box input");
      b.onclick = async () => {
        try { await navigator.clipboard.writeText(link); } catch { inp.select(); document.execCommand("copy"); }
        b.textContent = "Copiado!"; b.classList.add("green");
        setTimeout(() => { b.textContent = "Copiar"; b.classList.remove("green"); }, 1800);
      };
      inp.addEventListener("focus", () => inp.select());
      m.querySelector("[data-newinv]").onclick = async () => {
        const nr = await emit("invite:create", { serverId: sid, hours: +m.querySelector("[data-hours]").value, maxUses: +m.querySelector("[data-uses]").value });
        if (nr.error) { toast(nr.error, "error"); return; }
        link = LOCAL ? nr.code : `${location.origin}/convite/${nr.code}`;
        inp.value = link;
        m.querySelector("[data-invhint]").innerHTML = invHint(nr);
        toast("Link novo gerado.", "ok");
      };
      const sh = m.querySelector("[data-share]");
      if (sh) sh.onclick = () => navigator.share({ title: `Entre no ${s.name} na Auryx Nexos`, url: link }).catch(() => {});
    }
  });
}
// emoji do canal e categoria (organização visual da lista de canais)
const serverCats = sid => [...new Set((S.servers.get(sid)?.channels || []).map(c => c.cat).filter(Boolean))];
const chDecorFields = (sid, emoji, cat) => `<div class="ch-decor"><label class="field" style="flex:none"><span>Emoji</span><button type="button" class="btn emo-pick" data-emo>${emoji ? esc(emoji) : "＋"}</button></label>
  <label class="field" style="flex:1"><span>Categoria (opcional)</span><input data-cat list="catList" maxlength="30" placeholder="Ex.: Geral, Jogos, Eventos" value="${esc(cat || "")}"><datalist id="catList">${serverCats(sid).map(c => `<option value="${esc(c)}">`).join("")}</datalist></label></div>`;
function bindDecor(m, st) {
  const b = m.querySelector("[data-emo]");
  b.onclick = () => emojiPicker(b, e => { st.emoji = e; b.textContent = e; });
  b.oncontextmenu = e => { e.preventDefault(); st.emoji = ""; b.textContent = "＋"; };
}
function channelModal(type = "text", sid = S.serverId, cat = "") {
  let t = type;
  const deco = { emoji: "" };
  modal({
    title: "Criar canal", sub: `em ${esc(S.servers.get(sid)?.name || "")}`,
    body: `<span class="label">Tipo de canal</span>
      <div style="margin:8px 0 16px">
        <label class="radio-card${t === "text" ? " on" : ""}">${ic("hash", "lg")}<span><b>Texto</b><small>Mensagens, imagens, opiniões e memes</small></span><input type="radio" name="ct" value="text" ${t === "text" ? "checked" : ""}></label>
        <label class="radio-card${t === "voice" ? " on" : ""}">${ic("volume", "lg")}<span><b>Voz</b><small>Conversem por voz, câmera e tela</small></span><input type="radio" name="ct" value="voice" ${t === "voice" ? "checked" : ""}></label>
      </div>
      <label class="field"><span>Nome do canal</span><input id="cName" maxlength="32" placeholder="${t === "text" ? "novo-canal" : "Nova sala"}" autofocus></label>
      <label class="field" data-topic ${t === "voice" ? 'style="display:none"' : ""}><span>Tópico (opcional)</span><input id="cTopic" maxlength="160" placeholder="Sobre o que se conversa aqui?"></label>
      ${chDecorFields(sid, "", cat)}
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Criar canal</button></div>`,
    onMount(m, close) {
      bindDecor(m, deco);
      m.addEventListener("change", e => {
        if (e.target.name !== "ct") return;
        t = e.target.value;
        $$(".radio-card", m).forEach(r => r.classList.toggle("on", r.querySelector("input").checked));
        m.querySelector("[data-topic]").style.display = t === "voice" ? "none" : "";
        m.querySelector("#cName").placeholder = t === "text" ? "novo-canal" : "Nova sala";
      });
      const go = m.querySelector("[data-go]");
      const submit = async () => {
        const name = m.querySelector("#cName").value.trim();
        if (!name) { m.querySelector("#cName").focus(); return; }
        go.classList.add("loading");
        const r = await emit("channel:create", { serverId: sid, name, type: t, topic: m.querySelector("#cTopic").value, emoji: deco.emoji, cat: m.querySelector("[data-cat]").value });
        go.classList.remove("loading");
        if (r.error) { toast(r.error, "error"); return; }
        close();
        if (t === "text") setTimeout(() => openChannel(r.id), 50);
      };
      go.onclick = submit;
      m.querySelector("#cName").addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
    }
  });
}
function channelSettings(cid) {
  const c = chan(cid);
  if (!c) return;
  const deco = { emoji: c.emoji || "" };
  const sid = serverOf(cid)?.id;
  modal({
    title: "Editar canal", sub: `${c.type === "text" ? "#" : "🔊 "}${esc(c.name)}`,
    body: `<label class="field"><span>Nome</span><input id="eName" maxlength="32" value="${esc(c.name)}"></label>
      ${c.type === "text" ? `<label class="field"><span>Tópico</span><textarea id="eTopic" maxlength="160" placeholder="Explique para que serve o canal">${esc(c.topic || "")}</textarea></label>` : ""}
      ${chDecorFields(sid, c.emoji, c.cat)}<small class="hint" style="display:block;margin:-6px 0 14px">Clique com o botão direito no emoji para tirar.</small>
      <div class="danger-zone" style="margin-top:6px"><span><b>Excluir canal</b><small>${c.type === "text" ? "Todas as mensagens serão apagadas." : "Quem estiver na sala será desconectado."}</small></span><button class="btn danger sm" data-del>Excluir</button></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Salvar</button></div>`,
    onMount(m, close) {
      bindDecor(m, deco);
      m.querySelector("[data-go]").onclick = async () => {
        const r = await emit("channel:update", { channelId: cid, name: m.querySelector("#eName").value, topic: m.querySelector("#eTopic")?.value, emoji: deco.emoji, cat: m.querySelector("[data-cat]").value });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Canal atualizado.", "ok");
      };
      m.querySelector("[data-del]").onclick = async () => {
        close();
        if (await confirmBox({ title: "Excluir canal", html: `Excluir <b>${esc(c.name)}</b>? Isso não pode ser desfeito.`, ok: "Excluir canal" })) {
          const r = await emit("channel:delete", { channelId: cid });
          if (r.error) toast(r.error, "error");
        }
      };
    }
  });
}
function switcher() {
  if ($(".switcher")) return;
  const items = [];
  for (const s of sortedServers()) {
    items.push({ kind: "server", id: s.id, name: s.name, sub: "servidor", s });
    for (const c of s.channels) items.push({ kind: c.type, id: c.id, name: c.name, sub: s.name, c });
  }
  let res = [], i = 0;
  modal({
    cls: "switcher",
    body: `<input class="input" id="swq" placeholder="Para onde você quer ir?" autocomplete="off" spellcheck="false"><div class="res" id="swr"></div><div class="hint" style="margin:12px 0 0">Use <span class="kbd">↑</span> <span class="kbd">↓</span> e <span class="kbd">Enter</span> · <span class="kbd">Ctrl</span>+<span class="kbd">K</span> abre de qualquer lugar</div>`,
    onMount(m, close) {
      const q = m.querySelector("#swq"), out = m.querySelector("#swr");
      const draw = () => {
        const t = q.value.trim().toLowerCase().replace(/^#/, "");
        res = items.map(it => {
          const n = it.name.toLowerCase();
          let score = !t ? 1 : n.startsWith(t) ? 3 : n.includes(t) ? 2 : it.sub.toLowerCase().includes(t) ? 1 : 0;
          if (score && it.c && isUnread(it.c)) score += 0.5;
          if (score && it.c && it.c.id === S.channelId) score -= 0.8;
          return { it, score };
        }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 12).map(x => x.it);
        i = clamp(i, 0, Math.max(0, res.length - 1));
        out.innerHTML = res.length ? res.map((it, k) => `<button type="button" class="${k === i ? "on" : ""}" data-k="${k}">${it.kind === "server" ? serverIcon(it.s, "mini") : ic(it.kind === "voice" ? "volume" : "hash", "sm")}<span>${esc(it.name)}</span><small>${esc(it.sub)}</small></button>`).join("") : `<p style="color:var(--muted);text-align:center">Nada encontrado.</p>`;
      };
      const go = k => { const it = res[k]; if (!it) return; close(); if (it.kind === "server") openServer(it.id); else openChannel(it.id); };
      q.addEventListener("input", () => { i = 0; draw(); });
      q.addEventListener("keydown", e => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); i = clamp(i + (e.key === "ArrowDown" ? 1 : -1), 0, res.length - 1); draw(); }
        if (e.key === "Enter") { e.preventDefault(); go(i); }
      });
      out.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) go(+b.dataset.k); });
      draw();
    }
  });
}
function shareModal() {
  const live = !!V.screen;
  let q = live ? V.screenCfg.quality : S.settings.shareQuality, mode = live ? V.screenCfg.mode : S.settings.shareMode;
  modal({
    title: live ? "Sua transmissão" : "Transmitir tela",
    sub: live ? "Ajuste a qualidade sem parar a transmissão." : "Escolha a qualidade e depois a janela, aba ou tela.",
    body: `<span class="label">Qualidade</span>
      <div class="qgrid" style="margin-top:8px">${Object.entries(QUALITY).map(([k, v]) => `<button type="button" class="qopt${k === q ? " on" : ""}" data-q="${k}">${v.tag ? `<span class="tag">${v.tag}</span>` : ""}<b>${v.label}</b><small>${v.sub}</small></button>`).join("")}</div>
      <span class="label">Otimizar para</span>
      <div style="margin:8px 0 6px">
        <label class="radio-card${mode === "auto" ? " on" : ""}">${ic("sparkles")}<span><b>Automático</b><small>Economiza internet com a tela parada e sobe os quadros quando algo se mexe</small></span><input type="radio" name="sm" value="auto" ${mode === "auto" ? "checked" : ""}></label>
        <label class="radio-card${mode === "detail" ? " on" : ""}">${ic("monitor")}<span><b>Texto e detalhes</b><small>Código, documentos e slides — prioriza nitidez</small></span><input type="radio" name="sm" value="detail" ${mode === "detail" ? "checked" : ""}></label>
        <label class="radio-card${mode === "motion" ? " on" : ""}">${ic("play")}<span><b>Movimento</b><small>Jogos e vídeos — prioriza fluidez</small></span><input type="radio" name="sm" value="motion" ${mode === "motion" ? "checked" : ""}></label>
      </div>
      ${live ? "" : `<div class="toggle-row" style="border:0"><span><b>Transmitir áudio</b><small>${ANDROID && ANDROID.screenAudio ? "Som do celular (jogos, vídeos e música) — Android 10 ou mais novo. As vozes da call não vão junto." : "Som da aba ou do PC. As vozes da call não vão junto."}</small></span><label class="switch"><input type="checkbox" id="shAudio" ${S.settings.shareAudio ? "checked" : ""}><i></i></label></div>`}
      <div class="hint" style="margin:6px 0 0">💡 O vídeo só é enviado para quem clicar em <b>Assistir</b> — economiza internet e processador.</div>
      <div class="modal-foot">${live ? `<button class="btn danger" data-stop>${ic("stop", "sm")}Parar transmissão</button>` : `<button class="btn ghost" data-close>Cancelar</button>`}<button class="btn primary" data-go>${live ? "Aplicar" : `${ic("monitorUp", "sm")}Ao vivo`}</button></div>`,
    onMount(m, close) {
      m.addEventListener("click", e => {
        const b = e.target.closest("[data-q]");
        if (b) { q = b.dataset.q; $$("[data-q]", m).forEach(x => x.classList.toggle("on", x === b)); }
      });
      m.addEventListener("change", e => {
        if (e.target.name === "sm") { mode = e.target.value; $$(".radio-card", m).forEach(r => r.classList.toggle("on", r.querySelector("input").checked)); }
      });
      const stop = m.querySelector("[data-stop]");
      if (stop) stop.onclick = () => { close(); stopScreen(); };
      m.querySelector("[data-go]").onclick = () => {
        const audio = live ? false : m.querySelector("#shAudio").checked;
        Object.assign(S.settings, { shareQuality: q, shareMode: mode }, live ? {} : { shareAudio: audio });
        saveSettings();
        close();
        if (live) { V.screenCfg = { ...V.screenCfg, quality: q, mode }; applyScreenQuality(); }
        else startScreen({ quality: q, mode, audio });
      };
    }
  });
}

/* ------------------------------------------------------------------ */
/* Configurações (tela cheia)                                          */
/* ------------------------------------------------------------------ */
function settingsShell(sections, initial) {
  closeMenus();
  const wrap = document.createElement("div");
  wrap.className = "settings-wrap";
  // menu com ícones do mesmo estilo (sem emojis misturados) e marca no item aberto
  const SEC_IC = { account: "users", security: "shield", turbo: "sparkles", plans: "gem", voice: "mic", stream: "monitorUp", app: "download", games: "gamepad", overlay: "grid", remote: "monitor", look: "brush", notif: "bell", keys: "settings", overview: "settings", roles: "shield", members: "users", bans: "x", log: "receipt", delete: "trash", invites: "link" };
  const secName = n => String(n).replace(/^[^\p{L}\p{N}]+/u, "").trim();
  wrap.innerHTML = `<div class="settings-nav"><nav>${sections.map(s => s === "-" ? "<hr>" : s.label ? `<span class="label">${esc(s.label)}</span>` : `<button type="button" data-sec="${s.id}" class="${s.danger ? "danger" : ""}">${ic(SEC_IC[s.id] || "settings", "sm")}<span>${esc(secName(s.name))}</span></button>`).join("")}</nav></div><div class="settings-main"></div><div class="settings-close"><button type="button" data-close aria-label="Fechar">${ic("x")}</button><small>ESC</small></div>`;
  $("#layer").append(wrap);
  const main = wrap.querySelector(".settings-main");
  let cleanup = null;
  const show = id => {
    const sec = sections.find(s => s.id === id);
    if (!sec) return;
    if (sec.action) { sec.action(close); return; }
    if (cleanup) { cleanup(); cleanup = null; }
    $$(".settings-nav button", wrap).forEach(b => b.classList.toggle("on", b.dataset.sec === id));
    main.innerHTML = `<div class="pane"><h2>${esc(String(sec.name).replace(/^[^\p{L}\p{N}]+/u, "").trim())}</h2>${sec.render()}</div>`;
    main.scrollTop = 0;
    cleanup = sec.mount ? sec.mount(main.querySelector(".pane"), () => show(id)) || null : null;
  };
  function close() {
    if (cleanup) { cleanup(); cleanup = null; }
    wrap.classList.add("out");
    setTimeout(() => wrap.remove(), 200);
  }
  wrap._close = close;
  wrap.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) close();
    const b = e.target.closest("[data-sec]");
    if (b) show(b.dataset.sec);
  });
  show(initial || sections.find(s => s.id).id);
  return close;
}
const toggleRow = (id, title, sub, on) => `<div class="toggle-row"><span><b>${title}</b><small>${sub}</small></span><label class="switch"><input type="checkbox" data-set="${id}" ${on ? "checked" : ""}><i></i></label></div>`;
function saveSettings() { store.set("settings", S.settings); applySettings(); }
/* Cor de destaque em camadas: cor temática do servidor aberto > Aurys da conta (Pro/Max) > cor escolhida neste aparelho */
function applyAccent() {
  const root = document.documentElement, s = (S.view === "chat" || S.view === "stage") ? srv() : null;
  const aur = S.me && S.me.accent;   // o servidor só manda se o plano libera
  const a1 = (s && s.accent) || (aur && aur[0]) || S.settings.accent || "#7c5cff";
  const a2 = (s && s.accent) ? `color-mix(in srgb, ${s.accent} 55%, #22d3ee)` : (aur && aur[1]) || "#22d3ee";
  root.style.setProperty("--accent", a1);
  root.style.setProperty("--accent-2", a2);
  root.classList.toggle("aurys", !!aur);
}
function applySettings() {
  const st = S.settings, root = document.documentElement;
  root.dataset.theme = st.theme;
  applyAccent();
  root.classList.toggle("reduce-motion", !!st.reduceMotion);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = st.theme === "light" ? "#e3e0f0" : st.theme === "midnight" ? "#000000" : "#100d1f";
}
function userSettings(initial) {
  settingsShell([
    { label: "Configurações do usuário" },
    { id: "account", name: "Minha conta", render: renderAccount, mount: mountAccount },
    ...(LOCAL ? [] : [{ id: "security", name: "🔒 Segurança", render: () => `<div id="secRoot"><p style="color:var(--muted)">Carregando…</p></div>`, mount: p => { mountSecurity(p); } }]),
    { id: "turbo", name: "⚡ Perfil Turbo", render: () => `<div id="turboRoot"></div>`, mount: mountTurbo },
    { id: "plans", name: "💎 Planos e pagamentos", action: close => { close(); goPremium(); } },
    { id: "voice", name: "Voz e vídeo", render: renderVoiceSettings, mount: mountVoiceSettings },
    { id: "stream", name: "Transmissão", render: () => `<p style="color:var(--muted);margin-top:-8px">Padrão usado ao entrar ao vivo. Você pode mudar durante a transmissão.</p><span class="label">Qualidade padrão</span><div class="qgrid" style="margin-top:8px">${Object.entries(QUALITY).map(([k, v]) => `<button type="button" class="qopt${k === S.settings.shareQuality ? " on" : ""}" data-q="${k}">${v.tag ? `<span class="tag">${v.tag}</span>` : ""}<b>${v.label}</b><small>${v.sub}</small></button>`).join("")}</div>${toggleRow("shareAudio", "Transmitir áudio por padrão", "Inclui o som da aba ou do sistema", S.settings.shareAudio)}<div class="hint" style="margin-top:16px">Como a Auryx Nexos economiza recursos: a tela só é codificada para quem está assistindo, a taxa de bits se divide entre os espectadores, o codec é escolhido pelo modo (VP9 para texto nítido, H.264 com aceleração por hardware para movimento) e o áudio usa Opus com supressão de silêncio.</div>`, mount: p => { p.addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (b) { S.settings.shareQuality = b.dataset.q; saveSettings(); $$("[data-q]", p).forEach(x => x.classList.toggle("on", x === b)); } }); bindToggles(p); } },
    { id: "app", name: "Baixar o app", render: renderAppDl, mount: mountAppDl },
    { id: "games", name: "Jogos e Steam", render: renderGames, mount: mountGames },
    { id: "overlay", name: "🎮 Sobreposição de jogo", render: renderOverlaySettings, mount: mountOverlaySettings },
    { id: "remote", name: "Controle remoto", render: renderRemote, mount: mountRemote },
    { label: "Aplicativo" },
    { id: "look", name: "Aparência", render: renderLook, mount: mountLook },
    { id: "notif", name: "Notificações", render: () => toggleRow("sounds", "Sons do aplicativo", "Entrar/sair da sala, menções, mutar", S.settings.sounds) + (ANDROID ? `<p class="hint" style="margin-top:14px">No app Android os avisos chegam pela notificação do próprio celular.</p>` : toggleRow("notify", "Notificações (mesmo com o app fechado)", "Mensagens privadas, menções, pedidos de amizade e atendimento", S.settings.notify && "Notification" in window && Notification.permission === "granted") + `<p class="hint" style="margin-top:12px">No iPhone, as notificações só funcionam com o app instalado na Tela de Início (Compartilhar › Adicionar à Tela de Início).</p>`), mount: p => bindToggles(p, async (k, v, inp) => { if (k === "notify" && v) { if (!("Notification" in window)) { inp.checked = false; S.settings.notify = false; saveSettings(); toast("Seu navegador não suporta notificações.", "warn"); return; } const perm = await Notification.requestPermission(); if (perm !== "granted") { inp.checked = false; S.settings.notify = false; saveSettings(); toast("Permissão de notificação negada.", "warn"); } else if (await setupPush(false)) toast("Notificações ligadas! Elas chegam mesmo com o app fechado. 🔔", "ok"); } }) },
    { id: "keys", name: "Atalhos", render: () => [["Ctrl + K", "Ir para servidor ou canal"], ["Ctrl + Shift + M", "Silenciar / ativar microfone"], ["Ctrl + Shift + D", "Desativar / ativar áudio"], ["↑ (caixa vazia)", "Editar sua última mensagem"], ["Shift + Enter", "Nova linha"], ["Esc", "Fechar janela / cancelar resposta"], ["Shift + clique na lixeira", "Apagar sem confirmar"]].map(([k, d]) => `<div class="toggle-row"><span>${d}</span><span class="kbd">${k}</span></div>`).join("") },
    "-",
    { id: "logout", name: "Sair", danger: true, action: async close => { if (await confirmBox({ title: "Sair", html: "Tem certeza de que quer sair da sua conta?", ok: "Sair" })) { close(); logout(); } } }
  ], initial);
}
/* Perfil Turbo: tudo liberado, com prévia ao vivo */
function mountTurbo(p) {
  const me = S.me;
  let saved = false;
  const d = { avatar: me.avatar || "", banner: me.banner || "", bannerStill: me.bannerStill || "", theme: me.theme || [me.color || "#7c5cff", "#22d3ee"], useTheme: !!me.theme, pron: me.pron || "", cs: { e: (me.cs && me.cs.e) || "", t: (me.cs && me.cs.t) || "" }, fx: me.fx || "", pfx: me.pfx || "", ring: me.ringPref || "", bp: bpOf(me), ap: { x: 50, y: 50, z: 100, ...(me.ap || {}) },
    accent: me.accentSaved || [S.settings.accent || "#7c5cff", "#22d3ee"], useAccent: !!me.accentSaved };
  const root = p.querySelector("#turboRoot");
  const FX = [["", "Normal"], ["grad", "Degradê"], ["glow", "Brilho"], ["rainbow", "Arco-íris"]];
  const PFX = [["", "Nenhum"], ["aurora", "Aurora"], ["stars", "Estrelas"], ["fire", "Fogo"], ["neon", "Neon"], ["galaxy", "Galáxia"], ["sakura", "Sakura"], ["snow", "Neve"], ["hearts", "Corações"]];
  const RINGS = [["", "Nenhuma", 0], ["spin", "Giratória", 2], ["pulse", "Pulsante", 2], ["rainbow", "Arco-íris", 2], ["gold", "Ouro", 3], ["aurora", "Aurora", 3]];
  const AURYS = [["#7c5cff", "#22d3ee"], ["#ff4d8d", "#ffb86b"], ["#00c6a7", "#1e90ff"], ["#f59e0b", "#ef4444"], ["#a855f7", "#ec4899"], ["#22c55e", "#06b6d4"], ["#e11d48", "#7c3aed"], ["#64748b", "#e2e8f0"]];
  const preview = () => {
    const u = { ...me, avatar: d.avatar, banner: d.banner, bannerStill: d.bannerStill, bp: d.bp, ap: d.avatar && d.avatar.startsWith("/f/") ? d.ap : null, theme: d.useTheme ? d.theme : null, pron: d.pron, cs: d.cs.t || d.cs.e ? d.cs : null, fx: d.fx, pfx: d.pfx, ring: d.ring, status: me.statusPref === "invisible" ? "offline" : me.statusPref };
    return `<div class="popover profile-pop turbo-preview${d.pfx ? " pfx-" + d.pfx : ""}">${bannerHTML(u)}<div class="pc">${avatar(u, 76, true)}${badges(u)}<h3>${nameHTML(u)}${u.pron ? `<small class="pron">${esc(u.pron)}</small>` : ""}</h3><div class="status-line"><i class="dot st-${esc(u.status)}"></i>${STATUS[u.status] || ""}</div>${u.cs ? `<div class="cs-bubble">${csText(u)}</div>` : ""}${u.about ? `<div class="sec"><span class="label">Sobre mim</span>${esc(u.about)}</div>` : ""}</div></div>`;
  };
  const R = myRank(), PN = ["", "VIP", "Pro", "Max"];
  // seção bloqueada: mostra o cadeado e o plano necessário (o servidor também confere)
  const sec = (need, html) => R >= need ? `<div class="tsec">${html}</div>` : `<div class="tsec locked"><div class="lock-tag" data-act="premium">${ic("gem", "xs")} Plano ${PN[need]}</div>${html}</div>`;
  const draw = () => {
    root.innerHTML = `<p style="color:var(--muted);margin-top:-8px">${R ? `Seu plano <b>${PN[R]}</b> está ativo. ✨` : `Personalize seu perfil com os planos <b>Premium</b>. <a data-act="premium" style="cursor:pointer">Ver planos →</a>`}</p>
      <div class="turbo">
        <div class="turbo-form">
          ${sec(2, `<span class="label">Avatar animado</span>
          <div class="row-btns"><button class="btn sm" data-up="avatar">${ic("image", "sm")}Enviar imagem ou GIF</button>${d.avatar ? `<button class="btn sm ghost" data-clear="avatar">Remover</button>` : ""}</div>
          ${d.avatar && d.avatar.startsWith("/f/") ? `<div class="bp-ctl"><span class="label">Enquadramento do avatar</span>
          <label class="bp-range"><span>Zoom <b data-av="z">${d.ap.z}%</b></span><input type="range" min="100" max="300" step="5" data-k="az" value="${d.ap.z}"></label>
          <label class="bp-range"><span>Horizontal <b data-av="x">${d.ap.x}%</b></span><input type="range" min="0" max="100" data-k="ax" value="${d.ap.x}"></label>
          <label class="bp-range"><span>Vertical <b data-av="y">${d.ap.y}%</b></span><input type="range" min="0" max="100" data-k="ay" value="${d.ap.y}"></label>
          <div class="row-btns"><button type="button" class="btn sm ghost" data-ap-reset>Centralizar</button></div>
          <small class="hint" style="display:block;margin:-4px 0 12px">Dica: arraste o avatar na prévia para escolher a parte do GIF que aparece no círculo.</small></div>` : ""}
          <span class="label">Banner (imagem ou GIF animado)</span>
          <div class="row-btns"><button class="btn sm" data-up="banner">${ic("image", "sm")}Enviar banner</button>${d.banner ? `<button class="btn sm ghost" data-clear="banner">Remover</button>` : ""}</div>
          <small class="hint" style="display:block;margin:-4px 0 12px">GIF de até 6 MB, de preferência 600×240. Quem usa "reduzir animações" vê o 1º quadro.</small>
          ${d.banner && d.banner.startsWith("/f/") ? `<div class="bp-ctl"><span class="label">Enquadramento do banner</span>
          <div class="chips">${[["s", "Baixo"], ["m", "Médio"], ["l", "Alto"]].map(([k, n]) => `<button type="button" class="chip${d.bp.h === k ? " on" : ""}" data-bh="${k}">${n}</button>`).join("")}</div>
          <label class="bp-range"><span>Zoom <b data-bv="z">${d.bp.z}%</b></span><input type="range" min="100" max="300" step="5" data-k="bz" value="${d.bp.z}"></label>
          <label class="bp-range"><span>Horizontal <b data-bv="x">${d.bp.x}%</b></span><input type="range" min="0" max="100" data-k="bx" value="${d.bp.x}"></label>
          <label class="bp-range"><span>Vertical <b data-bv="y">${d.bp.y}%</b></span><input type="range" min="0" max="100" data-k="by" value="${d.bp.y}"></label>
          <div class="row-btns"><button type="button" class="btn sm ghost" data-bp-reset>Centralizar</button></div>
          <small class="hint" style="display:block;margin:-4px 0 12px">Dica: arraste a imagem na prévia para mudar o ponto que aparece.</small></div>` : ""}
          <span class="label">Moldura do avatar</span>
          <div class="chips">${RINGS.map(([k, n, need]) => `<button class="chip${d.ring === k ? " on" : ""}${need > R ? " locked-chip" : ""}" data-ring="${k}" ${need > R ? `data-tip="Plano ${PN[need]}"` : ""}>${n}${need > R ? " 🔒" : ""}</button>`).join("")}</div>`)}
          ${sec(2, `<div class="toggle-row"><span><b>Aurys · cor do app inteiro</b><small>Botões, destaques e degradês na sua cor, em todos os seus aparelhos</small></span><label class="switch"><input type="checkbox" data-k="useAccent" ${d.useAccent ? "checked" : ""}><i></i></label></div>
          <div ${d.useAccent ? "" : 'style="opacity:.4;pointer-events:none"'}><div class="aurys-presets">${AURYS.map(([a, b]) => `<button type="button" class="aurys-sw${d.accent[0] === a && d.accent[1] === b ? " on" : ""}" style="--a:${a};--b:${b}" data-aurys="${a},${b}"></button>`).join("")}</div>
          <div class="row-btns"><label class="color-in">Principal<input type="color" data-k="a0" value="${esc(d.accent[0])}"></label><label class="color-in">Degradê<input type="color" data-k="a1" value="${esc(d.accent[1])}"></label></div></div>`)}
          ${sec(1, `<div class="toggle-row"><span><b>Cores do perfil</b><small>Degradê usado no banner e no efeito do nome</small></span><label class="switch"><input type="checkbox" data-k="useTheme" ${d.useTheme ? "checked" : ""}><i></i></label></div>
          <div class="row-btns" ${d.useTheme ? "" : 'style="opacity:.4;pointer-events:none"'}><label class="color-in">Cor 1<input type="color" data-k="t0" value="${esc(d.theme[0])}"></label><label class="color-in">Cor 2<input type="color" data-k="t1" value="${esc(d.theme[1])}"></label></div>`)}
          ${sec(2, `<span class="label">Efeito no nome</span>
          <div class="chips">${FX.map(([k, n]) => `<button class="chip${d.fx === k ? " on" : ""}" data-fx="${k}">${k ? `<span class="nm fx-${k}" style="--n1:${esc(d.theme[0])};--n2:${esc(d.theme[1])}">${n}</span>` : n}</button>`).join("")}</div>`)}
          ${sec(3, `<span class="label">Efeito do perfil</span>
          <div class="chips">${PFX.map(([k, n]) => `<button class="chip${d.pfx === k ? " on" : ""}" data-pfx="${k}">${n}</button>`).join("")}</div>`)}
          ${sec(1, `<label class="field" style="margin-top:14px"><span>Status personalizado</span><div class="cs-in"><button type="button" class="btn sm" data-cs-emoji>${d.cs.e ? esc(d.cs.e) : "😀"}</button><input data-k="cst" maxlength="60" placeholder="O que está rolando?" value="${esc(d.cs.t)}"></div></label>`)}
          <label class="field"><span>Pronomes</span><input data-k="pron" maxlength="24" placeholder="ex.: ele/dele, ela/dela" value="${esc(d.pron)}"></label>
          <button class="btn primary" data-save>Salvar Perfil Turbo</button>
        </div>
        <div class="turbo-prev"><span class="label">Prévia</span>${preview()}</div>
      </div>`;
  };
  const apPaint = () => {
    const im = root.querySelector(".turbo-prev .pc .av-im img");
    if (!im) { refreshPrev(); return; }
    im.style.cssText = bpImgStyle(d.ap);
    for (const k of ["x", "y", "z"]) {
      const b = root.querySelector(`[data-av="${k}"]`), r = root.querySelector(`[data-k="a${k}"]`);
      if (b) b.textContent = d.ap[k] + "%";
      if (r && document.activeElement !== r) r.value = d.ap[k];
    }
  };
  const bpPaint = () => {
    const pb = root.querySelector(".turbo-prev .pb-img"), im = pb && pb.querySelector("img");
    if (!im) { refreshPrev(); return; }
    pb.style.setProperty("--bh", (BANNER_H[d.bp.h] || BANNER_H.m) + "px");
    im.style.cssText = bpImgStyle(d.bp);
    for (const k of ["x", "y", "z"]) {
      const b = root.querySelector(`[data-bv="${k}"]`), r = root.querySelector(`[data-k="b${k}"]`);
      if (b) b.textContent = d.bp[k] + "%";
      if (r && document.activeElement !== r) r.value = d.bp[k];
    }
  };
  // arrastar a imagem na prévia: move o ponto que fica no centro
  root.addEventListener("pointerdown", e => {
    const avEl = e.target.closest(".turbo-prev .pc .av");
    const pb = avEl && avEl.querySelector(".av-im") ? avEl : e.target.closest(".turbo-prev .pb-img");
    if (!pb || e.button) return;
    e.preventDefault();
    const o = pb === avEl ? d.ap : d.bp, paint = pb === avEl ? apPaint : bpPaint;
    const w = pb.clientWidth, h = pb.clientHeight, x0 = o.x, y0 = o.y, sx = e.clientX, sy = e.clientY;
    try { pb.setPointerCapture(e.pointerId); } catch {}
    pb.classList.add("dragging");
    const move = ev => {
      const k = 100 / (o.z / 100);
      o.x = Math.round(Math.min(100, Math.max(0, x0 - (ev.clientX - sx) / w * k)));
      o.y = Math.round(Math.min(100, Math.max(0, y0 - (ev.clientY - sy) / h * k)));
      paint();
    };
    const up = () => { pb.classList.remove("dragging"); pb.removeEventListener("pointermove", move); pb.removeEventListener("pointerup", up); pb.removeEventListener("pointercancel", up); };
    pb.addEventListener("pointermove", move); pb.addEventListener("pointerup", up); pb.addEventListener("pointercancel", up);
  });
  const refreshPrev = () => { const pv = root.querySelector(".turbo-prev"); if (pv) pv.innerHTML = `<span class="label">Prévia</span>${preview()}`; };
  draw();
  // prévia ao vivo da Aurys no app inteiro (volta ao normal se sair sem salvar)
  const liveAccent = () => { const r = document.documentElement.style; if (d.useAccent) { r.setProperty("--accent", d.accent[0]); r.setProperty("--accent-2", d.accent[1]); } else applyAccent(); };
  root.addEventListener("input", e => {
    const k = e.target.dataset.k;
    if (k === "a0" || k === "a1") { d.accent[+k[1]] = e.target.value; liveAccent(); return; }
    if (k === "bx" || k === "by" || k === "bz") { d.bp[k[1]] = +e.target.value; bpPaint(); return; }
    if (k === "ax" || k === "ay" || k === "az") { d.ap[k[1]] = +e.target.value; apPaint(); return; }
    if (k === "t0" || k === "t1") d.theme[+k[1]] = e.target.value;
    else if (k === "cst") d.cs.t = e.target.value;
    else if (k === "pron") d.pron = e.target.value;
    else return;
    refreshPrev();
  });
  root.addEventListener("change", e => {
    if (e.target.dataset.k === "useTheme") { d.useTheme = e.target.checked; draw(); }
    if (e.target.dataset.k === "useAccent") { d.useAccent = e.target.checked; draw(); liveAccent(); }
  });
  root.addEventListener("click", async e => {
    const t = e.target;
    const au = t.closest("[data-aurys]"); if (au) { d.accent = au.dataset.aurys.split(","); draw(); liveAccent(); return; }
    const rg = t.closest("[data-ring]"); if (rg) { const need = (RINGS.find(x => x[0] === rg.dataset.ring) || [0, 0, 0])[2]; if (need > R) { toast(`A moldura ${rg.textContent.replace(" 🔒", "")} é do plano ${PN[need]}.`, "info"); return; } d.ring = rg.dataset.ring; draw(); return; }
    const fx = t.closest("[data-fx]"); if (fx) { d.fx = fx.dataset.fx; draw(); return; }
    const pfx = t.closest("[data-pfx]"); if (pfx) { d.pfx = pfx.dataset.pfx; draw(); return; }
    const bh = t.closest("[data-bh]"); if (bh) { d.bp.h = bh.dataset.bh; root.querySelectorAll("[data-bh]").forEach(b => b.classList.toggle("on", b === bh)); bpPaint(); return; }
    if (t.closest("[data-ap-reset]")) { Object.assign(d.ap, { x: 50, y: 50, z: 100 }); apPaint(); return; }
    if (t.closest("[data-bp-reset]")) { Object.assign(d.bp, { x: 50, y: 50, z: 100 }); bpPaint(); return; }
    const cl = t.closest("[data-clear]"); if (cl) { d[cl.dataset.clear] = ""; if (cl.dataset.clear === "banner") { d.bannerStill = ""; d.bp = bpOf({}); } if (cl.dataset.clear === "avatar") d.ap = { x: 50, y: 50, z: 100 }; draw(); return; }
    const em = t.closest("[data-cs-emoji]"); if (em) { emojiPicker(em, v => { d.cs.e = v; draw(); }); return; }
    const up = t.closest("[data-up]");
    if (up) {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif";
      inp.onchange = async () => {
        const f = inp.files[0];
        if (!f) return;
        const isBanner = up.dataset.up === "banner", gif = f.type === "image/gif";
        if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) { toast("Envie PNG, JPG, WEBP ou GIF.", "warn"); return; }
        if (isBanner && gif && f.size > 6 * 1048576) { toast(`Esse GIF tem ${fmtSize(f.size)} — o banner aceita até 6 MB. Diminua ou corte o GIF.`, "warn", 6000); return; }
        up.classList.add("loading");
        try {
          // banner animado: tira o 1º quadro (imagem leve) para quem prefere sem animação e enquanto o GIF carrega
          const still = isBanner && gif ? await gifStill(f).catch(() => null) : null;
          const r = await uploadBlob(f);
          d[up.dataset.up] = r.url;
          if (isBanner) Object.assign(d.bp, { x: 50, y: 50, z: 100 }); else d.ap = { x: 50, y: 50, z: 100 };
          if (isBanner) d.bannerStill = still ? (await uploadBlob(still).catch(() => ({ url: "" }))).url : "";
          draw();
          toast(gif ? (isBanner ? "Banner animado enviado! ✨ Clique em Salvar." : "GIF enviado — seu avatar vai ficar animado! ✨") : "Imagem enviada.", "ok");
        } catch (err) { toast(err.message, "error"); up.classList.remove("loading"); }
      };
      inp.click();
      return;
    }
    if (t.closest("[data-save]")) {
      // só envia o que o plano libera (o resto fica guardado como está)
      const data = { pron: d.pron };
      if (R >= 1) Object.assign(data, { theme: d.useTheme ? d.theme : null, cs: d.cs });
      if (R >= 2) Object.assign(data, { avatar: d.avatar, banner: d.banner, bannerStill: d.bannerStill, bp: d.banner && d.banner.startsWith("/f/") ? d.bp : null, ap: d.avatar && d.avatar.startsWith("/f/") ? d.ap : null, fx: d.fx, ring: d.ring, accent: d.useAccent ? d.accent : null });
      if (R >= 3) data.pfx = d.pfx;
      const r = await emit("profile:update", data);
      if (r.error) toast(r.error, "error"); else { saved = true; toast("Perfil Turbo salvo! ⚡", "ok"); confetti(); }
    }
  });
  return () => { if (!saved) applyAccent(); };
}
/* 1º quadro de um GIF como PNG leve (fallback estático do banner animado) */
function gifStill(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const w = Math.min(img.naturalWidth || 600, 1200), h = Math.round(w * (img.naturalHeight || 240) / (img.naturalWidth || 600));
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(b => (b ? resolve(new File([b], "banner-estatico.jpg", { type: "image/jpeg" })) : reject(new Error("still"))), "image/jpeg", 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("still")); };
    img.src = url;
  });
}
function renderGames() {
  const me = S.me, steamId = me.steam || "";
  return `<p style="color:var(--muted);margin-top:-8px">Mostre para os amigos o que você está jogando. Eles podem abrir o mesmo jogo direto pelo seu perfil.</p>
    <div class="profile-card" style="--c:#1b2838"><div class="pb" style="background:linear-gradient(135deg,#1b2838,#2a475e)"></div><div class="pc"><span class="av" style="--c:#171a21;--s:72px">${ic("steam", "lg")}</span><div class="info"><b>Steam</b><small>${steamId ? `Conectada · <a href="https://steamcommunity.com/profiles/${esc(steamId)}" target="_blank" rel="noopener">ver perfil</a>` : "Não conectada"}</small></div></div></div>
    <label class="field"><span>Link do seu perfil Steam</span><input id="steamLink" placeholder="https://steamcommunity.com/profiles/7656119…" value="${steamId ? `https://steamcommunity.com/profiles/${esc(steamId)}` : ""}" spellcheck="false"></label>
    <div class="hint">${S.steamAuto ? "✅ O “Jogando agora” é atualizado sozinho a cada minuto. Seu perfil e os “Detalhes de jogo” na Steam precisam estar <b>públicos</b>." : "Para o “Jogando agora” automático, o dono do servidor precisa configurar a chave <b>STEAM_API_KEY</b> no Render. Enquanto isso, use o campo abaixo."}</div>
    <div style="display:flex;gap:10px;margin-bottom:22px"><button class="btn primary" data-save-steam>Conectar Steam</button>${steamId ? `<button class="btn ghost" data-clear-steam>Desconectar</button>` : ""}</div>
    <label class="field"><span>Jogando agora (manual)</span><input id="gameName" maxlength="64" placeholder="Ex.: Minecraft, Stardew Valley…" value="${esc(me.game && !me.game.steam ? me.game.name : "")}"></label>
    <div style="display:flex;gap:10px"><button class="btn" data-save-game>Mostrar</button><button class="btn ghost" data-clear-game>Limpar</button></div>`;
}
function mountGames(p, rerender) {
  const upd = async (data, ok) => { const r = await emit("profile:update", data); if (r.error) { toast(r.error, "error", 6000); return; } if (ok) toast(ok, "ok"); setTimeout(rerender, 120); };
  p.addEventListener("click", e => {
    if (e.target.closest("[data-save-steam]")) { const v = p.querySelector("#steamLink").value.trim(); if (v) upd({ steam: v }, "Steam conectada!"); }
    if (e.target.closest("[data-clear-steam]")) upd({ steam: "" }, "Steam desconectada.");
    if (e.target.closest("[data-save-game]")) upd({ game: p.querySelector("#gameName").value }, "Atualizado.");
    if (e.target.closest("[data-clear-game]")) upd({ game: "" });
  });
}
async function installApp() {
  if (installPrompt) {
    installPrompt.prompt();
    const r = await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    if (r && r.outcome === "accepted") toast("Auryx Nexos instalado! 🎉", "ok");
    return true;
  }
  return false;
}
function renderAppDl() {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent), android = /Android/i.test(navigator.userAgent);
  const pwaState = DESKTOP ? "Você já está usando o app de PC. 😎" : isStandalone() ? "✅ A Auryx Nexos já está instalado neste aparelho." : installPrompt ? "" : ios ? "No iPhone/iPad: toque em <b>Compartilhar</b> ⬆️ e depois em <b>Adicionar à Tela de Início</b>." : android ? "No Android: toque no menu ⋮ do Chrome e em <b>Instalar app</b>." : "No Chrome ou Edge: clique no ícone de instalar ⊕ na barra de endereço (ou menu ⋮ › <b>Instalar Auryx Nexos</b>).";
  return `<p style="color:var(--muted);margin-top:-8px">Use a Auryx Nexos como um app de verdade: janela própria, ícone na área de trabalho e notificações.</p>
    <div class="steps">
      <div class="step"><b>${ic("monitor", "sm")}</b><div><b>App para Windows</b><small>Programa completo: seletor de tela próprio, fica na bandeja e já vem com o controle remoto embutido (não precisa do Agente Auryx).</small>${DESKTOP ? `<small style="color:var(--green)">✅ Instalado — você está nele agora.</small>` : `<a class="btn primary sm" href="${DESKTOP_URL}" target="_blank" rel="noopener">${ic("arrowDown", "sm")}Baixar Auryx-Nexos-Setup.exe</a><small>Se o Windows avisar "O Windows protegeu o computador", clique em <b>Mais informações › Executar assim mesmo</b>.</small>`}</div></div>
      <div class="step"><b>${ic("gamepad", "sm")}</b><div><b>App para Android (APK)</b><small>Transmite a tela do celular, mantém a chamada com a tela bloqueada e avisa de mensagens.</small>${ANDROID ? `<small style="color:var(--green)">✅ Instalado — você está nele agora.</small>` : `<a class="btn primary sm" href="${ANDROID_URL}" target="_blank" rel="noopener">${ic("arrowDown", "sm")}Baixar Auryx-Nexos.apk</a><small>No Android, permita "instalar apps desconhecidos" para o navegador quando pedir. Não está na Play Store.</small>`}</div></div>
      <div class="step"><b>${ic("users", "sm")}</b><div><b>Instalar pelo navegador (PC e celular)</b><small>Leve e sem baixar nada: vira um app com ícone, direto do site.</small>${installPrompt && !DESKTOP ? `<button class="btn primary sm" data-install>${ic("plus", "sm")}Instalar Auryx Nexos</button>` : ""}${pwaState ? `<small>${pwaState}</small>` : ""}</div></div>
    </div>`;
}
function mountAppDl(p, rerender) {
  const b = p.querySelector("[data-install]");
  if (b) b.onclick = async () => { await installApp(); rerender(); };
}
// Co-op de verdade: cada amigo vira um controle de Xbox virtual (precisa do driver ViGEmBus neste PC)
function remotePads() {
  const st = agentOk() ? AG.pad : "";
  const old = agentOld();
  const status = old ? `<small style="color:var(--yellow)">⚠️ ${esc(agentOldMsg())}</small>`
    : st === "ok" ? `<small style="color:var(--green)">✅ Driver pronto — cada amigo vira um controle de Xbox (Jogador 2, 3, 4).</small>`
    : st === "nodriver" ? `<small style="color:var(--yellow)">⚠️ Os controles ainda não foram ativados neste PC.${padCanInstall() ? " Clique em <b>Ativar controles</b> (o Windows pede um Sim, uma vez só)." : " Instale o ViGEmBus e reinicie o PC — ou use o app de PC, que ativa com um clique."}</small>`
    : st === "erro" ? `<small style="color:var(--yellow)">⚠️ O driver respondeu com erro. Reinstale o ViGEmBus e reinicie o PC.</small>`
    : "";
  return `<span class="label" style="margin-top:18px;display:block">Co-op com controle (Jogador 2, 3, 4)</span>
    <div class="steps"><div class="step"><b>${ic("gamepad", "sm")}</b><div><b>Driver de controle virtual (ViGEmBus)</b><small>Para o jogo reconhecer cada amigo como um controle diferente (LEGO, luta, corrida em tela dividida…), ${padCanInstall() ? "ative uma vez os controles neste PC — o app já traz o driver (ViGEmBus), é só clicar e dizer Sim para o Windows" : "instale uma vez neste PC o driver gratuito ViGEmBus (ou use o app de PC, que ativa com um clique)"}. Sem isso, o controle do amigo não funciona (ele nunca vira teclado). Durante o co-op, clique em 🎮 <b>Controles</b> na barra para ver cada controle e escolher quem é o Jogador 1, 2, 3…</small>${status}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${old ? agentUpdBtn() : st === "ok" ? "" : padDriverBtn()}<button class="btn sm" data-pad-check>Verificar driver</button></div><small>${padCanInstall() ? "Só quem transmite precisa. Se o Windows pedir, reinicie o PC uma vez." : "Depois de instalar, reinicie o PC."} Quem joga de longe pode usar controle de Xbox, PlayStation, genérico ou o teclado (opção "Teclado como controle").</small></div></div></div>`;
}
// Segurança e histórico do controle remoto (vale para o app de PC e para o Agente Auryx)
function remoteSafety() {
  const log = store.get("ctrlLog", []).slice(0, 10);
  const when = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const dur = e => { const m = Math.max(1, Math.round(((e.end || Date.now()) - e.at) / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
  const why = { inativo: " · terminou por inatividade" };
  return `<span class="label" style="margin-top:18px;display:block">Segurança</span>
    ${toggleRow("noCtrl", "Bloquear pedidos de controle", "Ninguém consegue pedir para controlar seu PC enquanto isto estiver ligado.", !!S.settings.noCtrl)}
    <div class="hint" style="margin-top:8px">Nada acontece sem você aceitar. O controle termina sozinho depois de 15 minutos sem uso, quando você para de transmitir ou quando clica em <b>Encerrar</b> na barra de controle.</div>
    <span class="label" style="margin-top:18px;display:block">Histórico neste aparelho</span>
    ${log.length ? `<div class="steps">${log.map(e => `<div class="step"><b>${ic(e.mode === "full" ? "pointer" : "gamepad", "sm")}</b><div><b>${esc(e.name || "?")}</b><small>${e.mode === "full" ? "Controle total" : "Co-op"} · ${when(e.at)} · ${e.end ? dur(e) : "em andamento"}${why[e.why] || ""}</small></div></div>`).join("")}</div>` : `<small style="color:var(--muted)">Ninguém controlou este PC ainda.</small>`}`;
}
function renderRemote() {
  const local = LOCAL || location.protocol === "file:";
  if (DESKTOP) return `<p style="color:var(--muted);margin-top:-8px">Deixe um amigo controlar seu PC (como AnyDesk) ou jogar com você em co-op local pela transmissão.</p>
    <div class="steps"><div class="step"><b>✓</b><div><b>Já está pronto!</b><small>O app de PC tem o controle remoto embutido. Quando alguém clicar em ${ic("gamepad", "xs")} <b>Pedir controle</b> na sua transmissão, é só escolher <b>Co-op</b> ou <b>Controle total</b>.</small><small>Para jogos que rodam como administrador, abra a Auryx Nexos como administrador também.</small></div></div></div>${remotePads()}${remoteSafety()}`;
  return `<p style="color:var(--muted);margin-top:-8px">Deixe um amigo controlar seu PC (como AnyDesk) ou jogar com você em co-op local pela transmissão — como o Remote Play Together da Steam.</p>
    <div class="steps">
      <div class="step"><b>1</b><div><b>Baixe o Agente Auryx</b><small>Um programinha do Windows que move o mouse e o teclado quando você permite. Não precisa instalar.</small>${local ? `<small style="color:var(--yellow)">Disponível na versão online da Auryx Nexos.</small>` : `<a class="btn sm" href="/agente/Auryx-Agente.zip" download>${ic("arrowDown", "sm")}Baixar Auryx-Agente.zip</a>`}</div></div>
      <div class="step"><b>2</b><div><b>Abra o agente</b><small>Descompacte e dê dois cliques em <span class="kbd">Auryx-Agente.bat</span>. Ele mostra um código de 6 números.</small></div></div>
      <div class="step"><b>3</b><div><b>Conecte aqui</b><div class="invite-box" style="margin-top:8px"><input id="agCode" inputmode="numeric" maxlength="6" placeholder="Código de 6 números" value="${esc(S.settings.agentCode || "")}"><button class="btn primary sm" data-ag>Conectar</button></div><small data-ag-status style="margin-top:6px;display:block">${agentOk() ? "✅ Agente conectado" : "Agente desconectado"}</small></div></div>
      <div class="step"><b>4</b><div><b>Transmita a tela e aceite</b><small>Quando alguém clicar em ${ic("gamepad", "xs")} <b>Pedir controle</b> na sua transmissão, você escolhe: <b>Co-op</b> (só teclado/controle) ou <b>Controle total</b> (mouse e teclado). Fechar a janela do agente corta tudo na hora.</small></div></div>
    </div>
    <div class="hint" style="margin-top:16px">Para jogar co-op: transmita no modo <b>Movimento</b> com <b>720p ou 1080p 60 FPS</b>. Quem joga pode usar controle ou teclado — com o driver ViGEmBus (abaixo), cada controle vira um jogador separado no jogo.</div>${remotePads()}${remoteSafety()}`;
}
function mountRemote(p, rerender) {
  V.remoteRerender = rerender;
  bindToggles(p, (k, on) => { if (k === "noCtrl" && on) toast("Pedidos de controle bloqueados.", "ok"); });
  const chk = p.querySelector("[data-pad-check]");
  if (chk) chk.onclick = async () => {
    chk.classList.add("loading");
    try { await agentConnect(); }
    catch (e) { chk.classList.remove("loading"); toast(e.message, "error", 6000); return; }
    const okPad = AG.pad === "ok";
    if (!okPad && AG.ver >= 3 && AG.pad === "nodriver" && padCanInstall()) { chk.classList.remove("loading"); padInstall(); return; }
    toast(okPad ? "Driver de controle virtual pronto! Seus amigos vão aparecer como Jogador 2, 3 e 4." : AG.ver < 3 ? agentOldMsg() : (padCanInstall() ? "Os controles ainda não foram ativados neste PC: clique em Ativar controles." : "Driver ViGEmBus não encontrado neste PC. Instale e reinicie o PC — ou use o app de PC, que ativa com um clique."), okPad ? "ok" : "warn", 10000);
    ctrlWatch();
    rerender();
  };
  const btn = p.querySelector("[data-ag]");
  if (!btn) return;
  btn.onclick = async () => {
    const code = p.querySelector("#agCode").value.replace(/\D/g, "");
    if (code.length !== 6) { toast("O código tem 6 números.", "warn"); return; }
    S.settings.agentCode = code; saveSettings();
    if (AG.ws) { try { AG.ws.close(); } catch {} AG.ws = null; }
    try { await agentConnect(code); toast("Agente Auryx conectado!", "ok"); rerender(); }
    catch (e) { toast(e.message, "error", 6000); }
  };
}
function bindToggles(p, extra) {
  p.addEventListener("change", e => {
    const k = e.target.dataset.set;
    if (!k) return;
    S.settings[k] = e.target.checked;
    saveSettings();
    if (extra) extra(k, e.target.checked, e.target);
  });
}
function renderAccount() {
  const me = S.me;
  return `<div class="profile-card" style="--c:${esc(me.color)}"><div class="pb"${me.banner ? ` style="${bannerStyle(me)}"` : ""}></div><div class="pc"><span data-pick-avatar data-tip="Trocar avatar">${avatar({ ...me, status: me.statusPref === "invisible" ? "offline" : me.statusPref }, 92, true)}</span><div class="info"><b>${esc(me.username)}</b><small>No Auryx Nexos desde ${new Date(me.created).toLocaleDateString("pt-BR")}</small></div><button class="btn sm" data-rename-me>Trocar nome</button><button class="btn sm" data-pick-avatar>Alterar avatar</button></div></div>
    ${LOCAL ? "" : `<div class="email-box"><span>${ic("bell", "sm")}<b>E-mail</b>${me.email ? `<small>${esc(me.email)} ${me.emailVerified ? `<span class="ost st-ok">confirmado</span>` : `<span class="ost st-pend">não confirmado</span>`}</small>` : `<small>Nenhum e-mail — adicione para poder recuperar a senha.</small>`}</span><button class="btn sm" data-email>${me.email ? "Trocar e-mail" : "Adicionar e-mail"}</button></div>`}
    <span class="label">Cor do perfil</span>
    <div class="swatches" style="margin:8px 0 18px">${COLORS.map(c => `<button type="button" class="swatch${c === me.color ? " on" : ""}" style="--c:${c}" data-color="${c}"></button>`).join("")}</div>
    <span class="label">Status</span>
    <div class="qgrid" style="margin-top:8px">${["online", "idle", "dnd", "invisible"].map(s => `<button type="button" class="qopt${me.statusPref === s ? " on" : ""}" data-status="${s}"><b><i class="dot st-${s === "invisible" ? "offline" : s}"></i> ${STATUS[s]}</b><small>${{ online: "Todos veem que você está online", idle: "Você aparece como ausente", dnd: "Sem sons de menção", invisible: "Aparece offline, mas usa tudo" }[s]}</small></button>`).join("")}</div>
    <label class="field"><span>Sobre mim</span><textarea id="about" maxlength="190" placeholder="Conte algo sobre você">${esc(me.about || "")}</textarea></label>
    <button class="btn primary" data-save-about>Salvar</button>`;
}
function emailModal(done) {
  let step = 1;
  modal({
    title: "E-mail da conta", sub: "Usado para confirmar sua conta e recuperar a senha.",
    body: `<div data-step1><label class="field"><span>Novo e-mail</span><input data-em type="email" maxlength="200" autocomplete="email"></label><label class="field"><span>Sua senha atual</span><input data-pw type="password" autocomplete="current-password"></label></div>
      <div data-step2 class="hidden"><p data-msg style="color:var(--text-2)"></p><label class="field"><span>Código de 6 números</span><input data-code class="code-in" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" data-go>Enviar código</button></div>`,
    onMount(m, close) {
      const go = m.querySelector("[data-go]");
      go.onclick = async () => {
        go.classList.add("loading");
        try {
          if (step === 1) {
            const r = await emit("account:email", { email: m.querySelector("[data-em]").value.trim(), password: m.querySelector("[data-pw]").value });
            if (r.error) throw new Error(r.error);
            step = 2;
            m.querySelector("[data-step1]").classList.add("hidden");
            m.querySelector("[data-step2]").classList.remove("hidden");
            m.querySelector("[data-msg]").textContent = `Enviamos um código para ${r.email}. Confira o spam também.`;
            go.textContent = "Confirmar";
            m.querySelector("[data-code]").focus();
          } else {
            await authApi("account/verify", { code: m.querySelector("[data-code]").value.replace(/\D/g, "") }, true);
            close(); toast("E-mail confirmado! ✅", "ok");
            setTimeout(done, 300);
          }
        } catch (err) { toast(err.message, "error"); }
        finally { go.classList.remove("loading"); }
      };
    }
  });
}
/* --- Segurança: trocar senha e aparelhos conectados --- */
async function mountSecurity(p) {
  const root = p.querySelector("#secRoot");
  const draw = async () => {
    const r = await emit("account:sessions", {});
    if (r.error) { root.innerHTML = esc(r.error); return; }
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias`; };
    root.innerHTML = `<span class="label">Senha</span>
      <form class="sec-pass" data-pass><label class="field"><span>Senha atual</span><input type="password" data-cur autocomplete="current-password" maxlength="128"></label><label class="field"><span>Nova senha</span><input type="password" data-new autocomplete="new-password" maxlength="128" placeholder="8+ caracteres, letras e números"></label><button class="btn primary">Trocar senha</button></form>
      <small style="color:var(--muted);display:block;margin:-4px 0 22px">Ao trocar, os outros aparelhos saem da conta. Esqueceu a senha? Saia e use "Esqueci a senha".</small>
      <span class="label">Aparelhos conectados (${r.list.length})</span>
      <div class="sec-list">${r.list.map(x => `<div class="sec-dev${x.current ? " cur" : ""}"><span class="sec-ico">${ic(/Android|iPhone/.test(x.dev) ? "phone" : "monitor")}</span><div class="who"><b>${esc(x.dev)}${x.current ? ` <span class="ost st-ok">este aparelho</span>` : x.online ? ` <span class="ost st-rev">online</span>` : ""}</b><small>Entrou em ${new Date(x.created).toLocaleDateString("pt-BR")} · ativo ${ago(x.last)}</small></div>${x.current ? "" : `<button class="btn sm danger" data-end="${esc(x.id)}">Desconectar</button>`}</div>`).join("")}</div>
      ${r.list.length > 1 ? `<button class="btn danger" style="margin-top:12px" data-endall>Desconectar todos os outros</button>` : ""}
      <small style="color:var(--muted);display:block;margin-top:10px">Não reconhece algum aparelho? Desconecte e troque a senha.</small>
      <span class="label" style="margin-top:22px;display:block">Seus dados</span>
      <small style="color:var(--muted);display:block;margin:4px 0 10px">Baixe uma cópia de tudo o que a sua conta tem: perfil, aparelhos, amigos, servidores, pedidos, conversa com a Aury, arquivos e as mensagens que você escreveu.</small>
      <button class="btn" data-export>${ic("download", "sm")}Baixar meus dados</button>`;
  };
  root.addEventListener("submit", async e => {
    e.preventDefault();
    const cur = root.querySelector("[data-cur]").value, nx = root.querySelector("[data-new]").value;
    const r = await emit("account:password", { current: cur, next: nx });
    if (r.error) { toast(r.error, "error"); return; }
    toast(`Senha trocada!${r.ended ? ` ${r.ended} outro${r.ended > 1 ? "s aparelhos saíram" : " aparelho saiu"} da conta.` : ""}`, "ok", 5000);
    draw();
  });
  root.addEventListener("click", async e => {
    const ex = e.target.closest("[data-export]");
    if (ex) {
      ex.classList.add("loading");
      try {
        const res = await fetch("/api/account/export", { headers: { authorization: "Bearer " + S.token } });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Não deu para gerar o arquivo.");
        const name = (/filename="([^"]+)"/.exec(res.headers.get("content-disposition") || "") || [])[1] || "auryx-meus-dados.json";
        const url = URL.createObjectURL(await res.blob()), link = document.createElement("a");
        link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        toast("Seus dados foram baixados.", "ok");
      } catch (err) { toast(err.message, "error"); }
      ex.classList.remove("loading");
      return;
    }
    const b = e.target.closest("[data-end]"), all = e.target.closest("[data-endall]");
    if (!b && !all) return;
    if (all && !confirm("Desconectar todos os outros aparelhos?")) return;
    const r = await emit("account:session:end", all ? { others: true } : { id: b.dataset.end });
    if (r.error) { toast(r.error, "error"); return; }
    toast(r.ended ? "Aparelho desconectado." : "Esse aparelho já tinha saído.", "ok");
    draw();
  });
  draw();
}
function mountAccount(p, rerender) {
  const upd = async data => { const r = await emit("profile:update", data); if (r.error) toast(r.error, "error"); else setTimeout(rerender, 80); };
  p.addEventListener("click", e => {
    if (e.target.closest("[data-email]")) { emailModal(rerender); return; }
    const av = e.target.closest("[data-pick-avatar]");
    if (av) iconMenu(av, v => upd({ avatar: v }));
    const col = e.target.closest("[data-color]");
    if (col) upd({ color: col.dataset.color });
    const st = e.target.closest("[data-status]");
    if (st) upd({ status: st.dataset.status });
    if (e.target.closest("[data-save-about]")) upd({ about: p.querySelector("#about").value }).then(() => toast("Perfil salvo.", "ok"));
  });
}
function renderVoiceSettings() {
  const st = S.settings;
  return `<label class="field"><span>Dispositivo de entrada</span><select id="inDev" class="input"><option value="">Padrão do sistema</option></select></label>
    ${"setSinkId" in HTMLMediaElement.prototype ? `<label class="field"><span>Dispositivo de saída</span><select id="outDev" class="input"><option value="">Padrão do sistema</option></select></label>` : ""}
    <span class="label">Sensibilidade de voz</span>
    <input type="range" id="sens" min="0.01" max="0.25" step="0.01" value="${st.sensitivity}" style="width:100%;accent-color:var(--accent);margin:10px 0 4px">
    <div class="meter"><i id="meterBar"></i></div>
    <button class="btn sm" data-test>${ic("mic", "sm")}Testar microfone</button> <button class="btn sm" data-listen>${ic("headphones", "sm")}Ouvir a mim mesmo</button>
    <span class="label" style="display:block;margin-top:22px">Supressão de ruído</span>
    <div style="margin:8px 0 6px">
      ${[["ai", "IA da Auryx Nexos (recomendado)", "RNNoise: tira ventilador, teclado, cachorro, trânsito — deixa só a sua voz"], ["browser", "Padrão do navegador", "Mais leve, remove só ruído constante"], ["off", "Desligada", "Som cru do microfone (bom para música)"]].map(([k, t, d]) => `<label class="radio-card${nsMode() === k ? " on" : ""}"><span><b>${t}</b><small>${d}</small></span><input type="radio" name="nsm" value="${k}" ${nsMode() === k ? "checked" : ""}></label>`).join("")}
    </div>
    <div>
      ${toggleRow("nsGate", "Portão inteligente", "Com a IA ligada: silencia seu microfone quando você não está falando", st.nsGate !== false)}
      ${toggleRow("echo", "Cancelamento de eco", "Evita que os outros ouçam a própria voz", st.echo)}
      ${toggleRow("agc", "Ganho automático", "Mantém o volume da sua voz estável", st.agc)}
    </div>`;
}
function mountVoiceSettings(p) {
  let test = null, raf = 0, listen = false;
  const bar = p.querySelector("#meterBar");
  const fill = async () => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      const opt = (d, i, sel) => `<option value="${esc(d.deviceId)}" ${d.deviceId === sel ? "selected" : ""}>${esc(d.label || `Dispositivo ${i + 1}`)}</option>`;
      const ins = devs.filter(d => d.kind === "audioinput" && d.deviceId !== "default" && d.deviceId !== "communications");
      const outs = devs.filter(d => d.kind === "audiooutput" && d.deviceId !== "default" && d.deviceId !== "communications");
      p.querySelector("#inDev").innerHTML = `<option value="">Padrão do sistema</option>` + ins.map((d, i) => opt(d, i, S.settings.inputId)).join("");
      const od = p.querySelector("#outDev");
      if (od) od.innerHTML = `<option value="">Padrão do sistema</option>` + outs.map((d, i) => opt(d, i, S.settings.outputId)).join("");
    } catch {}
  };
  fill();
  const stopTest = () => {
    cancelAnimationFrame(raf);
    if (test) { stopMic(test.stream); test.ctx.close(); test = null; }
    bar.style.transform = "scaleX(0)";
    const b = p.querySelector("[data-test]");
    if (b) b.innerHTML = `${ic("mic", "sm")}Testar microfone`;
  };
  const startTest = async () => {
    try {
      const stream = await getMic();
      const ctx = new AudioContext();
      const an = ctx.createAnalyser(); an.fftSize = 512;
      const srcN = ctx.createMediaStreamSource(stream);
      srcN.connect(an);
      // "ouvir a mim mesmo": dá para escutar o efeito do filtro (use fone para não dar microfonia)
      const mon = ctx.createGain();
      mon.gain.value = listen ? 1 : 0;
      srcN.connect(mon).connect(ctx.destination);
      const buf = new Uint8Array(an.fftSize);
      test = { stream, ctx, mon };
      p.querySelector("[data-test]").innerHTML = `${ic("stop", "sm")}Parar teste`;
      fill();
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let pk = 0;
        for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i] - 128));
        const lv = pk / 128;
        bar.style.transform = `scaleX(${Math.min(1, lv * 2.2)})`;
        bar.style.opacity = lv > S.settings.sensitivity ? "1" : ".45";
        raf = requestAnimationFrame(loop);
      };
      loop();
    } catch { toast("Não foi possível acessar o microfone.", "error"); }
  };
  p.querySelector("[data-test]").onclick = () => (test ? stopTest() : startTest());
  p.querySelector("[data-listen]").onclick = e => {
    listen = !listen;
    e.currentTarget.classList.toggle("on", listen);
    e.currentTarget.innerHTML = `${ic("headphones", "sm")}${listen ? "Parar de me ouvir" : "Ouvir a mim mesmo"}`;
    if (test && test.mon) test.mon.gain.value = listen ? 1 : 0;
    if (listen && !test) startTest();
  };
  p.addEventListener("change", e => {
    if (e.target.name !== "nsm") return;
    S.settings.nsMode = e.target.value;
    saveSettings();
    $$(".radio-card", p).forEach(r => r.classList.toggle("on", r.querySelector("input").checked));
    if (test) { stopTest(); startTest(); }
    refreshMic();
    if (e.target.value === "ai") toast("IA de ruído ligada. Faça um teste e ouça a diferença! 🎧", "ok");
  });
  p.querySelector("#sens").addEventListener("input", e => { S.settings.sensitivity = +e.target.value; saveSettings(); });
  p.querySelector("#inDev").addEventListener("change", e => { S.settings.inputId = e.target.value; saveSettings(); if (test) { stopTest(); startTest(); } refreshMic(); });
  const od = p.querySelector("#outDev");
  if (od) od.addEventListener("change", e => {
    S.settings.outputId = e.target.value; saveSettings();
    for (const pr of V.peers.values()) for (const a of pr.audios.values()) a.setSinkId(e.target.value || "").catch(() => {});
  });
  bindToggles(p, () => { if (test) { stopTest(); startTest(); } refreshMic(); });
  return stopTest;
}
function renderLook() {
  const st = S.settings;
  const th = [["dark", "Escuro", "linear-gradient(135deg,#0e1019 50%,#1a1e30 50%)"], ["midnight", "Meia-noite", "linear-gradient(135deg,#000 50%,#10121b 50%)"], ["light", "Claro", "linear-gradient(135deg,#f9fafc 50%,#dcdfea 50%)"]];
  const accents = ["#7c5cff", "#5b6cff", "#22a6ee", "#14b8a6", "#23d18b", "#f59e0b", "#f43f5e", "#ec4899"];
  return `<span class="label">Tema</span><div class="theme-opts" style="margin-top:8px">${th.map(([k, n, g]) => `<button type="button" class="theme-opt${st.theme === k ? " on" : ""}" data-theme-set="${k}"><i style="background:${g}"></i>${n}</button>`).join("")}</div>
    <span class="label">Cor de destaque</span><div class="swatches" style="margin:8px 0 18px">${accents.map(c => `<button type="button" class="swatch${st.accent === c ? " on" : ""}" style="--c:${c}" data-accent="${c}"></button>`).join("")}</div>
    ${toggleRow("reduceMotion", "Reduzir animações", "Deixa a interface mais estática e ainda mais leve", st.reduceMotion)}`;
}
function mountLook(p, rerender) {
  p.addEventListener("click", e => {
    const t = e.target.closest("[data-theme-set]");
    if (t) { S.settings.theme = t.dataset.themeSet; saveSettings(); rerender(); }
    const a = e.target.closest("[data-accent]");
    if (a) { S.settings.accent = a.dataset.accent; saveSettings(); rerender(); }
  });
  bindToggles(p);
}
function serverSettings(sid, initial) {
  const s = S.servers.get(sid);
  if (!s || !canManage(s)) return;
  const st = { icon: s.icon, color: s.color, banner: s.banner || "", accent: s.accent || "" };
  settingsShell([
    { label: s.name },
    canDo(s, "server") && {
      id: "overview", name: "Visão geral",
      render: () => `<div class="icon-pick"><div data-icon-prev data-tip="Trocar ícone"></div><div style="flex:1"><label class="field" style="margin:0"><span>Nome do servidor</span><input id="ssName" maxlength="40" value="${esc(s.name)}"></label></div></div>
        <span class="label">Cor</span><div class="swatches" style="margin:8px 0 18px">${COLORS.map(c => `<button type="button" class="swatch${c === st.color ? " on" : ""}" style="--c:${c}" data-color="${c}"></button>`).join("")}</div>
        <span class="label">Banner do servidor</span>
        <div class="srv-banner-prev" data-bprev></div>
        <div class="row-btns" style="margin:8px 0 18px"><button type="button" class="btn sm" data-sbanner>${ic("image", "sm")}Enviar banner (imagem ou GIF)</button><button type="button" class="btn sm ghost" data-sbanner-clear>Remover</button></div>
        <div class="toggle-row"><span><b>Cor temática</b><small>Botões e destaques do app mudam para esta cor enquanto alguém está no servidor</small></span><label class="switch"><input type="checkbox" id="ssAccentOn" ${st.accent ? "checked" : ""}><i></i></label></div>
        <div class="row-btns" style="margin:-4px 0 18px" data-accrow ${st.accent ? "" : 'hidden'}><label class="color-in">Cor<input type="color" id="ssAccent" value="${esc(st.accent || st.color || "#7c5cff")}"></label></div>
        <label class="field"><span>Descrição</span><textarea id="ssDesc" maxlength="200" placeholder="Conte do que se trata o servidor">${esc(s.description || "")}</textarea></label>
        <div class="toggle-row"><span><b>Servidor público</b><small>Aparece em Explorar e qualquer pessoa pode entrar</small></span><label class="switch"><input type="checkbox" id="ssPublic" ${s.public ? "checked" : ""}><i></i></label></div>
        <div style="margin-top:18px;display:flex;gap:10px"><button class="btn primary" data-save>Salvar alterações</button><button class="btn" data-invite>${ic("userPlus", "sm")}Convidar pessoas</button></div>`,
      mount(p) {
        const prev = p.querySelector("[data-icon-prev]");
        const bprev = p.querySelector("[data-bprev]");
        const draw = () => {
          prev.innerHTML = serverIcon({ name: p.querySelector("#ssName").value || s.name, icon: st.icon, color: st.color });
          bprev.style.cssText = st.banner ? `background-image:url('${esc(st.banner)}')` : `background:linear-gradient(135deg, ${esc(st.accent || st.color)}, color-mix(in srgb, ${esc(st.accent || st.color)} 35%, #000))`;
          bprev.innerHTML = `<b>${esc(p.querySelector("#ssName").value || s.name)}</b>`;
        };
        draw();
        p.querySelector("#ssName").addEventListener("input", draw);
        prev.addEventListener("click", () => iconMenu(prev, v => { st.icon = v; draw(); }));
        p.querySelector("#ssAccentOn").addEventListener("change", e => { st.accent = e.target.checked ? p.querySelector("#ssAccent").value : ""; p.querySelector("[data-accrow]").hidden = !e.target.checked; draw(); });
        p.querySelector("#ssAccent").addEventListener("input", e => { st.accent = e.target.value; draw(); });
        p.addEventListener("click", async e => {
          const col = e.target.closest("[data-color]");
          if (col) { st.color = col.dataset.color; $$("[data-color]", p).forEach(b => b.classList.toggle("on", b === col)); draw(); }
          if (e.target.closest("[data-sbanner-clear]")) { st.banner = ""; draw(); }
          const sb = e.target.closest("[data-sbanner]");
          if (sb) {
            const inp = document.createElement("input");
            inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif";
            inp.onchange = async () => {
              const f = inp.files[0];
              if (!f) return;
              if (f.size > 6 * 1048576) { toast("O banner pode ter até 6 MB.", "warn"); return; }
              sb.classList.add("loading");
              try { st.banner = (await uploadBlob(f)).url; draw(); toast("Banner enviado — clique em Salvar alterações.", "ok"); }
              catch (err) { toast(err.message, "error"); }
              sb.classList.remove("loading");
            };
            inp.click();
          }
          if (e.target.closest("[data-invite]")) inviteModal(sid);
          if (e.target.closest("[data-save]")) {
            const r = await emit("server:update", { serverId: sid, name: p.querySelector("#ssName").value, icon: st.icon, color: st.color, description: p.querySelector("#ssDesc").value, isPublic: p.querySelector("#ssPublic").checked, banner: st.banner, accent: st.accent });
            if (r.error) toast(r.error, "error"); else toast("Servidor atualizado.", "ok");
          }
        });
      }
    },
    canDo(s, "roles") && rolesSection(s, sid),
    membersSection(s, sid),
    canDo(s, "ban") && bansSection(sid),
    logSection(sid),
    s.ownerId === S.me.id && "-",
    s.ownerId === S.me.id && {
      id: "delete", name: "Excluir servidor", danger: true,
      action: async close => {
        if (await confirmBox({ title: `Excluir "${s.name}"`, html: `Todos os canais e mensagens serão apagados para sempre. Isso não pode ser desfeito.`, ok: "Excluir servidor" })) {
          const r = await emit("server:delete", { serverId: sid });
          if (r.error) toast(r.error, "error"); else close();
        }
      }
    }
  ].filter(Boolean), initial);
}

/* ------------------------------------------------------------------ */
/* Menus de contexto                                                   */
/* ------------------------------------------------------------------ */
function serverMenu(sid, at) {
  const s = S.servers.get(sid);
  if (!s) return;
  const owner = isOwner(s);
  const anyUnread = s.channels.some(isUnread) || s.channels.some(c => S.mentions.has(c.id));
  menu(at, [
    { label: "Convidar pessoas", icon: "userPlus", run: () => inviteModal(sid) },
    canManage(s) && { label: "Configurações do servidor", icon: "settings", run: () => serverSettings(sid) },
    canDo(s, "roles") && { label: "Cargos", icon: "shield", run: () => serverSettings(sid, "roles") },
    canDo(s, "channels") && { label: "Criar canal", icon: "plus", run: () => channelModal("text", sid) },
    anyUnread && { label: "Marcar como lido", icon: "check", run: () => s.channels.forEach(c => markRead(c.id)) },
    "-",
    owner ? { label: "Excluir servidor", icon: "trash", danger: true, run: () => serverSettings(sid, "delete") }
      : { label: "Sair do servidor", icon: "logout", danger: true, run: async () => { if (await confirmBox({ title: `Sair de "${s.name}"`, html: "Você só poderá voltar com um novo convite.", ok: "Sair do servidor" })) { const r = await emit("server:leave", { serverId: sid }); if (r.error) toast(r.error, "error"); } } }
  ]);
}
function channelMenu(cid, at) {
  const c = chan(cid), s = serverOf(cid);
  if (!c) return;
  const owner = isOwner(s);
  menu(at, [
    c.type === "text" && isUnread(c) && { label: "Marcar como lido", icon: "check", run: () => markRead(cid) },
    c.type === "voice" && V.channelId !== cid && { label: "Entrar na sala", icon: "volume", run: () => openChannel(cid) },
    c.type === "voice" && V.channelId === cid && { label: "Desconectar", icon: "phoneOff", run: leaveVoice },
    { label: "Convidar pessoas", icon: "userPlus", run: () => inviteModal(s.id) },
    canDo(s, "channels") && "-",
    canDo(s, "channels") && { label: "Editar canal", icon: "settings", run: () => channelSettings(cid) },
    canDo(s, "channels") && { label: "Mover para cima", icon: "arrowUp", run: () => emit("channel:move", { channelId: cid, dir: -1 }) },
    canDo(s, "channels") && { label: "Mover para baixo", icon: "arrowDown", run: () => emit("channel:move", { channelId: cid, dir: 1 }) },
    canDo(s, "channels") && { label: "Excluir canal", icon: "trash", danger: true, run: () => channelSettings(cid) }
  ]);
}
/* ---------- mensagens fixadas e pesquisa na conversa ---------- */
S.pins = new Map();   // canal -> ids fixados (vem do servidor ao abrir a lista ou quando alguém fixa)
const canPinHere = () => { const c = chan(); if (!c || c.ticket) return false; return c.dm ? true : canDo(srv(), "messages"); };
const pinnedHere = id => (S.pins.get(S.channelId) || []).includes(id);
async function pinMsg(id, want) {
  const r = await emit("pin", { channelId: S.channelId, id, on: want });
  if (r.error) { toast(r.error, "error"); return; }
  S.pins.set(S.channelId, r.pins);
  toast(want ? "Mensagem fixada." : "Mensagem desafixada.", "ok");
}
// mensagem em formato de lista (fixadas e resultados da pesquisa)
function msgCard(m, extra = "") {
  const u = user(m.a);
  const when = new Date(m.ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  const files = m.f && m.f.length ? `<small>📎 ${m.f.map(f => esc(f.n)).join(", ")}</small>` : "";
  return `<div class="step"><b>${avatar(u, 28)}</b><div style="min-width:0;flex:1"><b style="color:${esc(u.color)}">${esc(u.username)}</b> <small style="display:inline">${when}</small><div class="msg-text">${m.t ? renderText(m.t).html : ""}</div>${files}<div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="btn ghost sm" data-go="${esc(m.id)}">Ir até a mensagem</button>${extra}</div></div></div>`;
}
// leva até a mensagem: carrega páginas mais antigas até achar (no máximo ~1.000 mensagens para trás)
async function goToMsg(id) {
  const cid = S.channelId;
  for (let i = 0; i < 20 && !msgNode(id); i++) {
    const b = S.msgs.get(cid);
    if (!b || !b.more || S.channelId !== cid) break;
    const n = b.list.length;
    await loadHistory(cid, true);
    if (b.list.length === n) break;
  }
  const n = msgNode(id);
  if (!n) { toast("Não deu para chegar nessa mensagem — ela é muito antiga.", "info"); return; }
  n.scrollIntoView({ behavior: S.settings.reduceMotion ? "auto" : "smooth", block: "center" });
  n.classList.remove("highlight"); void n.offsetWidth; n.classList.add("highlight");
}
async function pinsModal() {
  const cid = S.channelId;
  const r = await emit("pins:list", { channelId: cid });
  if (r.error) { toast(r.error, "error"); return; }
  S.pins.set(cid, r.pins.map(m => m.id));
  modal({
    title: "Mensagens fixadas", sub: r.canPin ? "Fixe pelo menu de qualquer mensagem (até 50)." : "Só quem pode gerenciar mensagens fixa e desafixa.",
    body: r.pins.length ? `<div class="steps">${r.pins.map(m => msgCard(m, r.canPin ? `<button type="button" class="btn ghost sm" data-unpin="${esc(m.id)}">Desafixar</button>` : "")).join("")}</div>` : `<div class="empty">${ic("pin")}<p>Nenhuma mensagem fixada aqui ainda.</p></div>`,
    onMount(m, close) {
      m.addEventListener("click", async e => {
        const go = e.target.closest("[data-go]"), un = e.target.closest("[data-unpin]");
        if (go) { close(); goToMsg(go.dataset.go); }
        if (un) { await pinMsg(un.dataset.unpin, false); un.closest(".step").remove(); }
      });
    }
  });
}
function searchModal() {
  const cid = S.channelId;
  modal({
    title: "Pesquisar nesta conversa", sub: "Procura no histórico inteiro, inclusive nas mensagens antigas.",
    body: `<div class="invite-box"><input data-sq maxlength="100" placeholder="O que você procura?" autocomplete="off"><button class="btn primary sm" data-sgo>Pesquisar</button></div><div data-sres style="margin-top:12px"></div>`,
    onMount(m, close) {
      const inp = m.querySelector("[data-sq]"), out = m.querySelector("[data-sres]");
      const run = async () => {
        const q = inp.value.trim();
        if (q.length < 2) { toast("Digite pelo menos 2 letras.", "warn"); return; }
        out.innerHTML = `<small style="color:var(--muted)">Procurando…</small>`;
        const r = await emit("search", { channelId: cid, q });
        if (r.error) { out.innerHTML = ""; toast(r.error, "error"); return; }
        out.innerHTML = r.results.length ? `<small style="color:var(--muted)">${r.results.length >= 50 ? "50 mais recentes" : r.results.length + (r.results.length === 1 ? " resultado" : " resultados")}</small><div class="steps" style="margin-top:8px">${r.results.map(x => msgCard(x)).join("")}</div>` : `<div class="empty">${ic("fileSearch")}<p>Nada encontrado.</p></div>`;
      };
      m.querySelector("[data-sgo]").onclick = run;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); run(); } });
      out.addEventListener("click", e => { const go = e.target.closest("[data-go]"); if (go) { close(); goToMsg(go.dataset.go); } });
      setTimeout(() => inp.focus(), 50);
    }
  });
}
const REPORT_KINDS = [["spam", "Spam ou propaganda"], ["abuse", "Assédio ou ofensa"], ["nsfw", "Conteúdo impróprio"], ["scam", "Golpe ou fraude"], ["other", "Outro motivo"]];
function reportModal(id) {
  const cid = S.channelId, m = findMsg(id);
  if (!m) return;
  let kind = "";
  modal({
    title: "Denunciar mensagem", sub: "A equipe da Auryx vai analisar. Quem escreveu não fica sabendo quem denunciou.",
    body: `<div class="msg-text" style="background:var(--bg-3);border-radius:10px;padding:10px 12px;margin-bottom:12px;max-height:120px;overflow:auto"><b>${esc(user(m.a).username)}:</b> ${m.t ? renderText(m.t).html : "📎 Anexo"}</div>
      ${REPORT_KINDS.map(([k, n]) => `<label class="radio-card"><span><b>${n}</b></span><input type="radio" name="rk" value="${k}"></label>`).join("")}
      <label class="field" style="margin-top:10px"><span>Detalhes (opcional)</span><textarea data-note maxlength="300" placeholder="Conte o que aconteceu"></textarea></label>
      <div class="modal-foot"><button class="btn ghost" data-no>Cancelar</button><button class="btn danger" data-yes disabled>Enviar denúncia</button></div>`,
    onMount(md, close) {
      md.addEventListener("change", e => { if (e.target.name === "rk") { kind = e.target.value; $$(".radio-card", md).forEach(r => r.classList.toggle("on", r.querySelector("input").checked)); md.querySelector("[data-yes]").disabled = false; } });
      md.querySelector("[data-no]").onclick = close;
      md.querySelector("[data-yes]").onclick = async () => {
        const r = await emit("report", { channelId: cid, id, kind, note: md.querySelector("[data-note]").value });
        if (r.error) { toast(r.error, "error"); return; }
        close(); toast("Denúncia enviada. Obrigado por ajudar a manter a Auryx segura.", "ok", 5000);
      };
    }
  });
}
function messageMenu(id, at) {
  const m = findMsg(id);
  if (!m || m.pending || m.sys) return;
  const mine = m.a === S.me.id, s = srv();
  menu(at, [
    { label: "Adicionar reação", icon: "smile", run: () => emojiPicker(at, e => react(id, e)) },
    { label: "Responder", icon: "reply", run: () => startReply(id) },
    mine && { label: "Editar mensagem", icon: "edit", run: () => startEdit(id) },
    { label: "Copiar texto", icon: "copy", run: () => navigator.clipboard.writeText(m.t).then(() => toast("Texto copiado.", "ok")).catch(() => {}) },
    canPinHere() && { label: pinnedHere(id) ? "Desafixar mensagem" : "Fixar mensagem", icon: "pin", run: () => pinMsg(id, !pinnedHere(id)) },
    !mine && !(chan() || {}).ticket && { label: "Denunciar mensagem", icon: "flag", run: () => reportModal(id) },
    (mine || canDo(s, "messages")) && "-",
    (mine || canDo(s, "messages")) && { label: "Apagar mensagem", icon: "trash", danger: true, run: e => deleteMsg(id, e && e.shiftKey) }
  ]);
}
function memberMenu(uid, at) {
  const u = user(uid), s = srv(), mine = uid === S.me.id;
  const inMyVoice = !mine && V.channelId && S.voice.get(uid)?.channelId === V.channelId;
  const vol = Math.round((S.volumes[uid] ?? 1) * 100);
  menu(at, [
    { label: "Perfil", icon: "users", run: () => profilePop(uid, at instanceof Element ? at : { x: at.x, y: at.y }) },
    !mine && { label: "Enviar mensagem", icon: "message", run: () => startDM(uid) },
    !mine && !S.friends.has(uid) && { label: "Adicionar amigo", icon: "userPlus", run: () => addFriend(u.username) },
    !mine && S.friends.get(uid) === "in" && { label: "Aceitar amizade", icon: "userCheck", run: () => emit("friend:accept", { userId: uid }) },
    S.view === "chat" && !isDm(S.channelId) && !mine && { label: "Mencionar", icon: "at", run: () => insertAtCaret(`@${u.username} `) },
    inMyVoice && S.voice.get(uid)?.screen && { label: V.controlling && V.controlling.uid === uid ? "Parar de controlar" : "Pedir controle / jogar junto", icon: "gamepad", run: () => (V.controlling && V.controlling.uid === uid ? stopControlling() : requestControl(uid)) },
    inMyVoice && "-",
    inMyVoice && { html: `<span class="label"><span>Volume</span><span data-v>${vol}%</span></span><input type="range" min="0" max="100" value="${vol}">`, mount: el => { const r = el.querySelector("input"), out = el.querySelector("[data-v]"); r.addEventListener("input", () => { S.volumes[uid] = r.value / 100; out.textContent = r.value + "%"; applyVolumes(); store.set("volumes", S.volumes); }); } },
    inMyVoice && { label: S.localMute[uid] ? "Reativar áudio dessa pessoa" : "Silenciar para mim", icon: S.localMute[uid] ? "volume" : "micOff", run: () => { S.localMute[uid] = !S.localMute[uid]; applyVolumes(); } },
    inMyVoice && S.voice.get(uid)?.screen && { label: V.watching.has(uid) ? "Parar de assistir" : "Assistir transmissão", icon: "eye", run: () => (V.watching.has(uid) ? unwatch(uid) : (openChannel(V.channelId, false), watch(uid))) },
    !mine && S.friends.get(uid) === "friend" && "-",
    !mine && S.friends.get(uid) === "friend" && { label: "Desfazer amizade", icon: "x", danger: true, run: async () => { if (await confirmBox({ title: "Desfazer amizade", html: `Remover <b>${esc(u.username)}</b> dos seus amigos?`, ok: "Remover" })) emit("friend:remove", { userId: uid }); } },
    s && !mine && s.members.includes(uid) && canDo(s, "roles") && uid !== s.ownerId && myTopPos(s, uid) < myTopPos(s) && { label: "Cargos…", icon: "shield", run: () => memberRolesMenu(s.id, uid, at) },
    s && !mine && s.members.includes(uid) && canDo(s, "ban") && uid !== s.ownerId && myTopPos(s, uid) < myTopPos(s) && { label: `Banir ${u.username}`, icon: "x", danger: true, run: () => banModal(s.id, u) },
    canDo(s, "kick") && !mine && uid !== (s && s.ownerId) && s.members.includes(uid) && myTopPos(s, uid) < myTopPos(s) && "-",
    canDo(s, "kick") && !mine && uid !== (s && s.ownerId) && s.members.includes(uid) && myTopPos(s, uid) < myTopPos(s) && { label: `Expulsar ${u.username}`, icon: "logout", danger: true, run: async () => { if (await confirmBox({ title: "Expulsar membro", html: `Expulsar <b>${esc(u.username)}</b> de ${esc(s.name)}?`, ok: "Expulsar" })) { const r = await emit("server:kick", { serverId: s.id, userId: uid }); if (r.error) toast(r.error, "error"); } } }
  ]);
}
function statusMenu(at) {
  const set = status => emit("profile:update", { status }).then(r => r.error && toast(r.error, "error"));
  menu(at, [
    ...["online", "idle", "dnd", "invisible"].map(s => ({ label: STATUS[s], icon: S.me.statusPref === s ? "check" : null, hint: "", run: () => set(s) })),
    "-",
    { label: "Editar perfil", icon: "edit", run: () => userSettings("account") },
    { label: "Copiar nome de usuário", icon: "copy", run: () => navigator.clipboard.writeText(S.me.username).then(() => toast("Copiado.", "ok")).catch(() => {}) }
  ]);
}

/* ------------------------------------------------------------------ */
/* Ações (delegação de cliques)                                        */
/* ------------------------------------------------------------------ */
const msgIdOf = a => a.closest(".msg")?.dataset.id;
const ACTIONS = {
  home: goHome,
  friends: () => goFriends(),
  "get-app": () => userSettings("app"),
  premium: () => goPremium(),
  admin: () => goAdmin(),
  "buy-plan": a => buyModal(a.dataset.tier, a.dataset.cycle || S.cycle || "m"),
  "plan-cycle": a => { S.cycle = a.dataset.c; renderPremium(); },
  "open-ticket": a => openTicket(a.dataset.id),
  "admin-tab": a => { S.adminTab = a.dataset.tab; renderAdmin(true); },
  "admin-mail-test": async a => {
    a.disabled = true;
    const r = await emit("admin:mail:test", {});
    a.disabled = false;
    if (r.error) { toast(r.error, "error", 7000); return; }
    if (r.ok) toast(`E-mail de teste enviado para ${r.to}. Confira a caixa de entrada (e o spam).`, "ok", 7000);
    else toast(`O Resend recusou: ${r.error && r.error.hint ? r.error.hint : "veja o motivo no painel."}`, "error", 12000);
    renderAdmin(true);
  },
  "admin-rep-tab": a => { S.repTab = a.dataset.tab; renderAdmin(true); },
  "admin-rep": async a => {
    const del = a.dataset.do === "delete";
    if (del && !(await confirmBox({ title: "Apagar a mensagem denunciada?", html: "Ela some para todo mundo na conversa. A decisão fica registrada no Histórico com o seu nome.", ok: "Apagar" }))) return;
    a.disabled = true;
    const r = await emit("admin:report:decide", { id: a.dataset.id, action: a.dataset.do });
    if (r.error) { toast(r.error, "error"); a.disabled = false; return; }
    toast(del ? "Mensagem apagada e denúncia resolvida." : "Denúncia marcada como sem problema.", "ok");
    renderAdmin(true);
  },
  "audit-a": a => { S.auditA = a.dataset.a; renderAdmin(true); },
  "admin-mod-set": async a => {
    const name = a.dataset.name;
    if (!(await confirmBox({ title: "Tirar MOD", html: `<b>${esc(name)}</b> deixa de ser Moderador na hora.`, ok: "Tirar MOD", danger: true }))) return;
    const r = await emit("admin:mod:set", { userId: a.dataset.uid, on: false });
    if (r.error) toast(r.error, "error"); else { toast(`${name} não é mais Moderador.`, "ok"); renderAdmin(true); }
  },
  "admin-adm-set": async a => {
    const give = a.dataset.on === "1", name = a.dataset.name;
    if (!(await confirmBox({ title: give ? "Tornar ADM" : "Tirar ADM", html: give ? `<b>${esc(name)}</b> vai poder aprovar pagamentos, dar planos, suspender contas e bloquear servidores. Só você (ADM Supremo) mexe no Sistema e na equipe.` : `<b>${esc(name)}</b> deixa de ser ADM na hora.`, ok: give ? "Tornar ADM" : "Tirar ADM", danger: !give }))) return;
    const r = await emit("admin:admin:set", { userId: a.dataset.uid, on: give });
    if (r.error) toast(r.error, "error"); else { toast(give ? `${name} agora é ADM. 🛡️` : `${name} não é mais ADM.`, "ok"); renderAdmin(true); }
  },
  "sys-save": async a => {
    const root = $("#adminView"), part = a.dataset.part, data = {};
    if (part === "access") { data.regOpen = root.querySelector('[data-sys="regOpen"]').checked; data.maintenance = root.querySelector('[data-sys="maintenance"]').value.trim(); }
    if (part === "pay") { data.pixKey = root.querySelector('[data-sys="pixKey"]').value.trim(); data.links = Object.fromEntries($$("[data-link]", root).map(i => [i.dataset.link, i.value.trim()])); }
    if (part === "ads") { data.ads = {}; for (const i of $$("[data-ads] [data-ad]", root)) data.ads[i.dataset.ad] = i.type === "checkbox" ? i.checked : i.value.trim(); }
    if (part === "min") data.minApp = { android: root.querySelector('[data-min="android"]').value.trim(), desktop: root.querySelector('[data-min="desktop"]').value.trim(), graceMin: +root.querySelector('[data-min="grace"]').value || 0 };
    if (part === "min-off") data.minApp = null;
    if (data.maintenance && !(await confirmBox({ title: "Ligar manutenção", html: "Todo mundo que não é ADM vai ser desconectado agora e só volta quando você desligar.", ok: "Ligar manutenção" }))) return;
    const r = await emit("admin:settings:save", data);
    if (r.error) toast(r.error, "error"); else { toast("Sistema atualizado.", "ok"); renderAdmin(true); }
  },
  "ad-vip": async a => {
    a.classList.add("loading");
    const r = await emit("ads:link", {});
    a.classList.remove("loading");
    if (r.error) { toast(r.error, "warn", 5000); if (await loadPlans()) renderPremium(); return; }
    const h = `${r.hours} ${r.hours === 1 ? "hora" : "horas"}`;
    const how = r.pack > 1 ? `São <b>${r.pack} anúncios</b> vistos até o fim para ganhar <b>${h} de VIP</b>. Você já viu ${r.seen}.` : `Assista até o fim para ganhar <b>${h} de VIP</b>.`;
    modal({ title: `Ganhar ${h} de VIP`, sub: "O anúncio abre numa página da Auryx, no navegador", body: `<p style="color:var(--text-2)">${how} Se fechar antes, nada é cobrado nem perdido, só não conta. O link vale por 15 minutos.</p><div class="modal-foot"><button class="btn ghost" data-close>Agora não</button><a class="btn primary" href="${esc(r.url)}" target="_blank" rel="noopener" data-go>Abrir o anúncio</a></div>`,
      onMount(m, close) { m.querySelector("[data-go]").addEventListener("click", () => setTimeout(close, 50)); } });
  },
  "sys-ann-clear": async () => { const r = await emit("admin:announce:clear", {}); if (r.error) toast(r.error, "error"); else { toast("Aviso fixado removido.", "ok"); renderAdmin(true); } },
  "sys-logout-all": () => {
    modal({
      title: "🔐 Desconectar todo mundo", sub: "Todas as contas, em todos os aparelhos (menos este)",
      body: `<p style="color:var(--text-2)">Todo mundo vai precisar entrar de novo com usuário e senha. Chamadas em andamento caem. Use depois de uma atualização importante ou se suspeitar de invasão.</p><label class="field"><span>Para confirmar, digite DESCONECTAR TODOS</span><input data-c autocomplete="off"></label><div class="modal-foot"><button class="btn ghost" data-close>Cancelar</button><button class="btn danger" data-go>Desconectar todos</button></div>`,
      onMount(m, close) {
        m.querySelector("[data-go]").onclick = async () => {
          const r = await emit("admin:logout:all", { confirm: m.querySelector("[data-c]").value });
          if (r.error) { toast(r.error, "error"); return; }
          close(); toast(`${r.ended} sessões encerradas. Todo mundo vai precisar entrar de novo.`, "ok", 6000);
        };
      }
    });
  },
  "admin-user": a => adminUserCard(a.dataset.uid),
  "admin-filter": a => { S.adminFilter = a.dataset.f; renderAdmin(true); },
  games: () => goGames(),
  ai: () => goAI(),
  "ai-clear": () => clearAI(),
  "games-cat": a => { S.gameCat = a.dataset.cat || ""; if (S.view !== "games") goGames(); else { renderGamesView(); renderSide(); } },
  "game-play": a => playGame(a.dataset.id),
  "game-tab": a => openGameTab(gameById(a.dataset.id) || GP.game),
  "game-resume": () => showGame(),
  "game-min": () => minimizeGame(),
  "game-close": () => askCloseGame(),
  "game-full": () => gameFullscreen(),
  "game-reload": () => { const f = GP.el && GP.el.querySelector("iframe"); if (f) { GP.el.classList.remove("ready"); GP.loaded = false; f.src = GP.game.url; } },
  "admin-game-edit": a => adminGameEdit(a.dataset.id),
  "admin-srv-f": a => { S.adminSrvF = a.dataset.f; renderAdmin(true); },
  "admin-srv-block": a => adminSrvBlock(a.dataset.id, a.dataset.name),
  "admin-srv-unblock": a => admRun("admin:server:unblock", { serverId: a.dataset.id }, "Servidor desbloqueado e de volta para os membros."),
  "admin-srv-del": a => adminSrvDelete(a.dataset.id, a.dataset.name),
  "admin-pass": a => adminSetPass(a.dataset.uid, a.dataset.name),
  "admin-backup-now": async a => { a.disabled = true; const r = await emit("admin:backup:now", {}); if (r.error) { toast(r.error, "error"); a.disabled = false; return; } toast(`Backup feito (${fmtSize(r.backup.size)}).`, "ok"); renderAdmin(true); },
  "admin-backup-dl": async a => {
    a.disabled = true;
    try {
      const res = await fetch("/api/admin/backup/" + encodeURIComponent(a.dataset.id), { headers: { authorization: "Bearer " + S.token } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Não deu para baixar.");
      const url = URL.createObjectURL(await res.blob()), link = document.createElement("a");
      link.href = url; link.download = a.dataset.id + (a.dataset.enc === "1" ? ".axb" : ".json.gz"); document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { toast(e.message, "error"); }
    a.disabled = false;
  },
  "admin-ban": a => adminBan(a.dataset.uid, a.dataset.name),
  "admin-unban": a => admRun("admin:unban", { userId: a.dataset.uid }, `Conta de ${a.dataset.name} reativada.`),
  "admin-broadcast": () => adminBroadcast(),
  "admin-game-del": a => adminGameDel(a.dataset.id),
  "receipt-view": a => { const lb = document.createElement("div"); lb.className = "lightbox"; lb.innerHTML = `<img src="${esc(a.dataset.src)}" alt="Comprovante">`; lb.onclick = () => lb.remove(); document.body.append(lb); },
  "order-review": async a => { const r = await emit("order:review", { id: a.dataset.id }); if (r.error) toast(r.error, "error"); },
  "order-approve": a => adminApprove(a.dataset.id),
  "order-reject": a => adminReject(a.dataset.id),
  "admin-grant": a => adminGrant(a.dataset.uid, a.dataset.name),
  "admin-revoke": a => adminRevoke(a.dataset.uid, a.dataset.name),
  attach: () => $("#fileInput").click(),
  "new-group": () => groupModal(),
  "act-menu": a => actMenu(a),
  "sound-menu": a => soundMenu(a),
  "react-menu": a => reactMenu(a),
  "call-chat": toggleCallChat,
  "group-add": a => groupModal(a.dataset.id),
  "group-menu": a => groupMenu(a.dataset.id, a),
  "up-remove": a => removeUpload(a.dataset.key),
  "friends-tab": a => goFriends(a.dataset.tab),
  "new-dm": () => goFriends(S.friends.size ? "all" : "add"),
  "open-dm": a => openDM(a.dataset.id),
  "dm-user": a => startDM(a.dataset.uid),
  "add-friend": async a => { if (await addFriend(user(a.dataset.uid).username)) schedule("home", "top"); },
  "friend-accept": async a => { const r = await emit("friend:accept", { userId: a.dataset.uid }); if (r.error) toast(r.error, "error"); else toast(`Agora você e ${user(a.dataset.uid).username} são amigos! 🎉`, "ok"); },
  "friend-remove": a => emit("friend:remove", { userId: a.dataset.uid }).then(r => r.error && toast(r.error, "error")),
  "friend-more": a => memberMenu(a.dataset.uid, a),
  "ctrl-request": a => requestControl(a.dataset.uid),
  "ctrl-stop": () => stopControlling(false, "Você parou de controlar."),
  "ctrl-revoke": a => { const g = V.granted.get(a.dataset.sock); endGrant(a.dataset.sock); if (g) toast(`Controle de ${user(g.uid).username} encerrado.`, "ok"); },
  "ctrl-lock": () => toggleMouseLock(),
  "pad-preset": a => {
    const c = V.controlling;
    if (!c) return;
    // Meus controles: cada um vira um controle de Xbox separado no PC de quem transmite (nunca vira teclado)
    if (!c.pad) return menu(a, [{ label: "O PC de quem transmite não tem o driver ViGEmBus: controles não são enviados", icon: "info", run: () => toast("Peça para quem transmite instalar o ViGEmBus (Configurações › Controle remoto) e reiniciar o PC. Seu controle nunca vira teclado.", "info", 8000) }]);
    const mine = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.index <= 3) : [];
    return menu(a, [
      ...(mine.length ? mine.map(g => {
        const i = g.index, on = !c.mine.has(i) && !c.off.has(i);
        return { label: `Controle ${i + 1}: ${padName(g)}${c.off.has(i) ? " (desligado por quem transmite)" : c.player[i] ? ` · Jogador ${c.player[i]}` : ""}`, icon: on ? "check" : null, run: () => { if (c.off.has(i)) return toast("Quem transmite desligou esse controle na aba Controles dele.", "info"); padMine(i, c.mine.has(i)); } };
      }) : [{ label: "Nenhum controle encontrado — ligue e aperte um botão", icon: "info", run: () => {} }]),
      { label: c.kbPad ? "Teclado como controle: ligado" : "Teclado como controle: desligado", icon: c.kbPad ? "check" : null, run: () => {
        releaseKeys();
        c.kbPad = !c.kbPad; store.set("kbPad", c.kbPad);
        if (!c.kbPad && c.padSent.has(KB_PAD)) { dcSend(`px ${KB_PAD}`); c.padSent.delete(KB_PAD); }
        toast(c.kbPad ? "Agora o teclado vira um controle de Xbox (outro jogador). Clique na transmissão para jogar." : "O teclado voltou a ser teclado.", "ok");
        renderCtrlBar();
      } },
      { label: "Ver teclas do teclado-controle", icon: "info", run: kbPadHelp }
    ]);
  },
  "pad-panel": () => openPadPanel(),
  "pad-install": () => padInstall(),
  "voice-retry": a => { const p = peerByUser(a.dataset.uid); if (p) retryPeer(p); },
  discover: goDiscover,
  "add-server": addServerModal,
  "create-server": createServerModal,
  "join-server": () => joinModal(),
  server: a => { openServer(a.dataset.id); if (innerWidth <= 760 && a.closest(".rail")) $("#app").classList.add("drawer"); },
  "discover-join": async a => {
    const r = await emit("discover:join", { serverId: a.dataset.id });
    if (r.error) { toast(r.error, "error"); return; }
    openServer(r.serverId);
    toast("Você entrou no servidor! 🎉", "ok");
  },
  "server-menu": a => { const r = a.getBoundingClientRect(); serverMenu(S.serverId, { x: r.left + 10, y: r.bottom + 6 }); a.classList.add("open"); },
  "open-ch": a => openChannel(a.dataset.id),
  "ch-settings": a => channelSettings(a.dataset.id),
  "new-channel": (a, e) => { e && e.stopPropagation(); channelModal(a.dataset.type, S.serverId, a.dataset.cat || ""); },
  "cat-fold": a => { const f = store.get("catFold", {}); if (f[a.dataset.key]) delete f[a.dataset.key]; else f[a.dataset.key] = 1; store.set("catFold", f); renderSide(); },
  "join-voice": a => joinVoice(a.dataset.id),
  "dm-call": a => openDMCall(a.dataset.id, true),
  invite: () => inviteModal(),
  "toggle-members": () => {
    if (innerWidth <= 1100) { $("#app").classList.toggle("show-members"); return; }
    S.showMembers = !S.showMembers; store.set("showMembers", S.showMembers); renderMembers(); renderTop();
  },
  switcher,
  drawer: () => $("#app").classList.toggle("drawer"),
  scrim: () => $("#app").classList.remove("drawer", "show-members"),
  mute: toggleMute,
  deafen: toggleDeaf,
  settings: () => userSettings(),
  "status-menu": a => statusMenu(a),
  "voice-leave": leaveVoice,
  cam: toggleCam,
  "cam-flip": flipCam,
  share: () => { if (!V.channelId) { toast("Entre em uma sala de voz para transmitir.", "warn"); return; } shareModal(); },
  "share-stop": () => stopScreen(),
  watch: a => watch(a.dataset.uid),
  unwatch: a => unwatch(a.dataset.uid),
  "mini-close": a => unwatch(a.dataset.uid),
  "tile-focus": a => { const k = a.closest(".tile").dataset.key; V.focus = V.focus === k ? null : k; renderStage(); },
  fullscreen: a => { const t = a.closest(".tile"); if (document.fullscreenElement) document.exitFullscreen(); else t.requestFullscreen?.().catch(() => {}); },
  profile: (a, e) => { e.stopPropagation(); profilePop(a.dataset.uid, a); },
  reply: a => startReply(msgIdOf(a)),
  edit: a => startEdit(msgIdOf(a)),
  "edit-save": () => saveEdit(),
  "edit-cancel": () => cancelEdit(),
  delete: (a, e) => deleteMsg(msgIdOf(a), e.shiftKey),
  copy: a => { const m = findMsg(msgIdOf(a)); if (m) navigator.clipboard.writeText(m.t).then(() => toast("Texto copiado.", "ok")).catch(() => {}); },
  react: a => { const id = msgIdOf(a); emojiPicker(a, e => react(id, e)); },
  "quick-react": a => react(msgIdOf(a), a.dataset.emoji),
  "react-toggle": a => { a.classList.add("bump"); react(msgIdOf(a), a.dataset.emoji); },
  "reply-cancel": cancelReply,
  // resposta a uma mensagem antiga: carrega o histórico até chegar nela
  "jump-to": a => goToMsg(a.dataset.ref),
  pins: () => pinsModal(),
  "msg-search": () => searchModal(),
  lightbox: a => {
    const lb = document.createElement("div");
    lb.className = "lightbox";
    lb.innerHTML = `<img src="${esc(a.src)}" alt="" referrerpolicy="no-referrer">`;
    lb.onclick = () => lb.remove();
    document.body.append(lb);
  },
  "emoji-composer": a => emojiPicker(a, e => insertAtCaret(e)),
  "mention-pick": a => pickMention(+a.dataset.i)
};

/* ------------------------------------------------------------------ */
/* Navegação no celular (Android): botão voltar e gestos               */
/* O app Android só sabe "voltar no histórico" — antes, sem histórico, */
/* o voltar fechava o app mesmo com um menu ou janela aberta.          */
/* Agora cada tela "fechável" ganha uma entrada no histórico:          */
/*   janela/menu aberto → voltar fecha · no chat → voltar abre o menu  */
/*   de canais · com o menu de canais aberto → voltar sai do app.      */
/* ------------------------------------------------------------------ */
const BACK = { armed: false, silent: false };
const isPhone = () => innerWidth <= 760;
const overlayOpen = () => !!($("#layer").children.length || document.querySelector("body > .menu, body > .popover, .lightbox") || $("#app").classList.contains("show-members"));
function syncBack() {
  if (!S.ready && !$("#layer").children.length) return;
  const app = $("#app");
  const want = isPhone() && !app.classList.contains("hidden") && (overlayOpen() || !app.classList.contains("drawer"));
  if (want && !BACK.armed) { try { history.pushState({ ax: Date.now() }, ""); BACK.armed = true; } catch {} }
  else if (!want && BACK.armed) { BACK.armed = false; BACK.silent = true; history.back(); }
}
function onBack() {
  const app = $("#app");
  if (closeTop()) return;
  if (document.querySelector("body > .menu, body > .popover")) { closeMenus(); return; }
  if (app.classList.contains("show-members")) { app.classList.remove("show-members"); return; }
  if (!app.classList.contains("drawer")) { app.classList.add("drawer"); return; }
}
function setupMobileNav() {
  window.addEventListener("popstate", () => {
    BACK.armed = false;
    if (BACK.silent) { BACK.silent = false; return; }
    if (isPhone()) onBack();
    setTimeout(syncBack, 30);
  });
  const later = debounce(syncBack, 60);
  new MutationObserver(later).observe($("#app"), { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(later).observe($("#layer"), { childList: true });
  new MutationObserver(later).observe(document.body, { childList: true });
  window.addEventListener("resize", later, { passive: true });
  // gesto: arrastar da borda esquerda abre o menu; arrastar para a esquerda fecha
  let t0 = null;
  document.addEventListener("touchstart", e => {
    if (!isPhone() || e.touches.length !== 1 || $("#layer").children.length) { t0 = null; return; }
    const p = e.touches[0], open = $("#app").classList.contains("drawer");
    t0 = (open || p.clientX < 28) && !e.target.closest("input, textarea, .stage-grid, .board, canvas, iframe, .ttt") ? { x: p.clientX, y: p.clientY, open, at: Date.now() } : null;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (!t0) return;
    const p = e.changedTouches[0], dx = p.clientX - t0.x, dy = Math.abs(p.clientY - t0.y), app = $("#app");
    if (Date.now() - t0.at < 600 && dy < 60) {
      if (!t0.open && dx > 60) app.classList.add("drawer");
      else if (t0.open && dx < -60) app.classList.remove("drawer");
    }
    t0 = null;
  }, { passive: true });
}
function wire() {
  wireControlInput();
  document.addEventListener("submit", e => {
    const ss = e.target.closest("[data-ssearch]");
    if (ss) { e.preventDefault(); S.adminSrvQ = ss.querySelector("input").value.trim(); renderAdmin(true); return; }
    const ma = e.target.closest("[data-modadd]");
    if (ma) { e.preventDefault(); const n = ma.querySelector("input").value.trim(); if (!n) return; emit("admin:mod:set", { name: n, on: true }).then(r => { if (r.error) toast(r.error, "error"); else { toast(n + " agora é Moderador. 🛡️", "ok"); renderAdmin(true); } }); return; }
    const as = e.target.closest("[data-asearch]");
    if (as) { e.preventDefault(); S.auditQ = as.querySelector("input").value.trim(); renderAdmin(true); return; }
    const f = e.target.closest("[data-usearch]");
    if (!f) return;
    e.preventDefault();
    S.adminQ = f.querySelector("input").value.trim();
    renderAdmin(true);
  });
  document.addEventListener("click", e => {
    const sp = e.target.closest(".spoiler");
    if (sp) { sp.classList.toggle("show"); return; }
    const a = e.target.closest("[data-act]");
    if (a) {
      const fn = ACTIONS[a.dataset.act];
      if (fn) { fn(a, e); return; }
    }
    const tile = e.target.closest(".tile");
    if (tile && !e.target.closest("button")) {
      if (tile.querySelector("video")) { V.focus = V.focus === tile.dataset.key ? null : tile.dataset.key; renderStage(); }
    }
    const mini = e.target.closest("#miniPlayer");
    if (mini && !e.target.closest("button") && V.channelId) openChannel(V.channelId, false);
  });
  document.addEventListener("dblclick", e => {
    const tile = e.target.closest(".tile");
    if (tile && tile.querySelector("video") && !e.target.closest("button")) {
      if (document.fullscreenElement) document.exitFullscreen(); else tile.requestFullscreen?.().catch(() => {});
    }
  });
  document.addEventListener("mousedown", e => {
    if (!e.target.closest(".menu, .popover")) {
      if ($("body > .menu, body > .popover")) closeMenus();
      $("#sideHead").classList.remove("open");
    }
    tipEl().classList.remove("show");
  });
  document.addEventListener("contextmenu", e => {
    if (e.target.closest("input, textarea, a") || String(getSelection()).length) return;
    const at = { x: e.clientX, y: e.clientY };
    const grp = e.target.closest("[data-group]");
    if (grp) { e.preventDefault(); groupMenu(grp.dataset.group, at); return; }
    const rail = e.target.closest(".rail-item[data-id]");
    const ch = e.target.closest(".ch[data-id]");
    const msg = e.target.closest(".msg[data-id]:not(.sys)");
    const who = e.target.closest("[data-uid]");
    if (rail) { e.preventDefault(); serverMenu(rail.dataset.id, at); }
    else if (who && !e.target.closest(".msg-text")) { e.preventDefault(); memberMenu(who.dataset.uid, at); }
    else if (ch) { e.preventDefault(); channelMenu(ch.dataset.id, at); }
    else if (msg) { e.preventDefault(); messageMenu(msg.dataset.id, at); }
  });
  setupMobileNav();
  document.addEventListener("mouseover", e => {
    // no celular o toque dispara "mouseover": a dica ficava presa na tela e o primeiro toque parecia não funcionar
    if (!matchMedia("(hover: hover)").matches) return;
    const t = e.target.closest("[data-tip]");
    if (t === tipTarget) return;
    tipTarget = t;
    showTip(t);
  });
  document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === "Escape") {
      if (closeTop()) { e.preventDefault(); return; }
      if (S.replyTo) { cancelReply(); return; }
      if ($("#app").classList.contains("drawer")) $("#app").classList.remove("drawer");
    }
    if (!S.ready) return;
    if (mod && k === "k") { e.preventDefault(); switcher(); return; }
    if (mod && e.shiftKey && k === "m") { e.preventDefault(); toggleMute(); return; }
    if (mod && e.shiftKey && k === "d") { e.preventDefault(); toggleDeaf(); return; }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('[role="button"]')) { e.preventDefault(); e.target.click(); return; }
    if (S.view === "chat" && !mod && !e.altKey && e.key.length === 1 && !e.target.closest("input, textarea, select, [contenteditable]") && !$("#layer").children.length) $("#input").focus();
  });
  window.addEventListener("resize", () => { tipEl().classList.remove("show"); closeMenus(); }, { passive: true });
  window.addEventListener("focus", maybeRead);
  document.addEventListener("visibilitychange", () => {
    if (S.socket) {
      S.socket.emit("vis", { hidden: document.hidden });            // o servidor só manda push se você não estiver olhando
      if (!document.hidden && !S.socket.connected && !LOCAL) S.socket.connect();   // voltou ao app: reconecta na hora
    }
    if (!document.hidden) maybeRead();
    if (!document.hidden && V.channelId) {
      if (V.mic && V.mic._ctx && V.mic._ctx.state !== "running") V.mic._ctx.resume().catch(() => {});   // o sistema pausou a supressão de ruído
      if (micDead()) { V.micTry = 0; healMic(0); }
      for (const p of [...V.peers.values()]) { for (const a of p.audios.values()) if (a.paused) playAudio(a); if (p.lost) retryPeer(p); }      // áudio pausado numa ligação; conexão que tinha desistido
    }
  });
  addEventListener("pointerdown", () => { if (V.micPlain && V.channelId) { V.micPlain = false; refreshMic(true); } }, true);      // o navegador já deixa usar a supressão com IA
  window.addEventListener("online", onNetChange);
  if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener("change", onNetChange);
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => {
    if (e.data && e.data.type === "open") openFromUrl(e.data.url);
    if (e.data && e.data.type === "update") showUpdateBar();
  });
  window.__axOpen = url => openFromUrl(url);   // usado pelo app Android ao tocar numa notificação
  // fechou a aba/janela de verdade: sai da sala na hora (queda de conexão é diferente: o lugar fica guardado)
  window.addEventListener("pagehide", e => { if (!e.persisted && V.channelId && S.socket && S.socket.connected) S.socket.emit("voice:leave", {}); });

  // rolagem das mensagens
  const mb = box();
  mb.addEventListener("scroll", () => {
    S.stick = atBottom();
    if (S.stick) { $("#jumpBtn").classList.add("hidden"); maybeRead(); }
    if (mb.scrollTop < 300 && S.channelId) { const b = S.msgs.get(S.channelId); if (b && b.loaded && b.more && !b.loading) loadHistory(S.channelId, true); }
    tipEl().classList.remove("show");
  }, { passive: true });
  $("#msgList").addEventListener("load", e => { if (e.target.tagName === "IMG" && S.stick) scrollBottom(); }, true);
  $("#jumpBtn").onclick = () => { scrollBottom(true); maybeRead(); };

  // composição
  const input = $("#input");
  input.addEventListener("input", () => {
    autoGrow();
    computeMention();
    if (input.value.trim() && Date.now() - lastTypingSent > 2500 && S.socket && S.channelId) { lastTypingSent = Date.now(); S.socket.emit("typing", { channelId: S.channelId }); }
  });
  input.addEventListener("keydown", e => {
    if (S.mention) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = S.mention.list.length; S.mention.i = (S.mention.i + (e.key === "ArrowDown" ? 1 : -1) + n) % n; drawMention(); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pickMention(S.mention.i); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMention(); return; }
    }
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); }
    else if (e.key === "ArrowUp" && !input.value) {
      const b = S.msgs.get(S.channelId);
      const last = b && [...b.list].reverse().find(m => m.a === S.me.id && !m.pending && !m.sys);
      if (last) { e.preventDefault(); startEdit(last.id); }
    } else if (e.key === "Escape" && S.replyTo) { e.stopPropagation(); cancelReply(); }
  });
  input.addEventListener("blur", () => setTimeout(closeMention, 150));
  // arquivos: botão, colar (Ctrl+V) e arrastar
  $("#fileInput").addEventListener("change", e => { addFiles(e.target.files); e.target.value = ""; });
  input.addEventListener("paste", e => { const fl = e.clipboardData && e.clipboardData.files; if (fl && fl.length) { e.preventDefault(); addFiles(fl); } });
  const chatView = $("#chatView"), drop = $("#dropZone");
  let dragDepth = 0;
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  chatView.addEventListener("dragenter", e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; drop.classList.remove("hidden"); });
  chatView.addEventListener("dragover", e => { if (hasFiles(e)) e.preventDefault(); });
  chatView.addEventListener("dragleave", e => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; drop.classList.add("hidden"); } });
  chatView.addEventListener("drop", e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; drop.classList.add("hidden"); addFiles(e.dataTransfer.files); });
  $("#mentionPop").addEventListener("mousedown", e => e.preventDefault());
  $("#composer").addEventListener("submit", e => { e.preventDefault(); sendMessage(); });

  // arrastar servidores para reordenar
  const list = $("#serverList");
  let dragId = null;
  list.addEventListener("dragstart", e => {
    const it = e.target.closest(".rail-item[data-id]");
    if (!it) return;
    dragId = it.dataset.id;
    it.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragId);
  });
  list.addEventListener("dragover", e => {
    if (!dragId) return;
    e.preventDefault();
    $$(".drop-before", list).forEach(x => x.classList.remove("drop-before"));
    const over = e.target.closest(".rail-item[data-id]");
    if (over && over.dataset.id !== dragId) over.classList.add("drop-before");
  });
  list.addEventListener("drop", e => {
    e.preventDefault();
    const over = e.target.closest(".rail-item[data-id]");
    const ids = sortedServers().map(s => s.id).filter(id => id !== dragId);
    const at = over ? ids.indexOf(over.dataset.id) : ids.length;
    ids.splice(at < 0 ? ids.length : at, 0, dragId);
    S.order = ids;
    store.set("order", ids);
    renderRail();
  });
  list.addEventListener("dragend", () => { dragId = null; $$(".dragging, .drop-before", list).forEach(x => x.classList.remove("dragging", "drop-before")); });
}

/* ------------------------------------------------------------------ */
/* Autenticação e inicialização                                        */
/* ------------------------------------------------------------------ */
let authMode = "login", authEmail = "";
const AUTH_MODES = {
  login: { f: ["user", "pass"], btn: "Entrar", sub: "Que bom te ver de novo!", links: ["forgot"] },
  register: { f: ["user", "email", "pass"], btn: "Criar conta", sub: "Crie sua conta em segundos.", links: [], hint: "Senha com 8+ caracteres, usando letras e números." },
  verify: { f: ["code"], btn: "Confirmar e-mail", sub: "Confirme seu e-mail", links: ["resend", "back"] },
  forgot: { f: ["email"], btn: "Enviar código", sub: "Recuperar a senha", links: ["back"], hint: "Vamos mandar um código para o e-mail da sua conta." },
  reset: { f: ["email", "code", "newpass"], btn: "Salvar nova senha", sub: "Criar uma nova senha", links: ["resend-reset", "back"] }
};
function setAuthMode(m, hint) {
  authMode = m;
  const md = AUTH_MODES[m];
  const tabs = m === "login" || m === "register";
  $(".seg").classList.toggle("hidden", !tabs);
  $$(".seg button").forEach(b => b.classList.toggle("on", b.dataset.mode === m));
  $(".seg").classList.toggle("right", m === "register");
  const fields = LOCAL ? md.f.filter(f => f !== "email") : md.f;
  $$("#authForm [data-f]").forEach(el => el.classList.toggle("hidden", !fields.includes(el.dataset.f)));
  $("#userLabel").textContent = m === "register" ? "Nome de usuário" : LOCAL ? "Usuário" : "Usuário ou e-mail";
  $("#authSubmit span").textContent = md.btn;
  $("#authSub").textContent = md.sub;
  $("#password").autocomplete = m === "login" ? "current-password" : "new-password";
  $("#authHint").textContent = hint || md.hint || "";
  $$(".auth-links [data-auth]").forEach(a => {
    const k = a.dataset.auth;
    a.classList.toggle("hidden", LOCAL || !(md.links.includes(k) || (k === "resend" && md.links.includes("resend-reset"))));
  });
  $("#authError").textContent = "";
  if (m === "reset" || m === "forgot") $("#email").value = authEmail || $("#email").value;
  setTimeout(() => { const first = $(`#authForm [data-f="${fields[0]}"] input`); if (first) first.focus(); }, 30);
}
async function authApi(path, body, withToken) {
  const headers = { "content-type": "application/json" };
  if (withToken && S.token) headers.authorization = "Bearer " + S.token;
  let r;
  try { r = await fetch("/api/" + path, { method: "POST", headers, body: JSON.stringify(body || {}) }); }
  catch { throw new Error("Não foi possível falar com o servidor."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Algo deu errado. Tente de novo.");
  return j;
}
async function authLink(k) {
  const err = $("#authError");
  err.textContent = "";
  try {
    if (k === "forgot") { authEmail = ($("#username").value.includes("@") && $("#username").value.trim()) || ""; setAuthMode("forgot"); }
    else if (k === "back") { if (authMode === "verify") { store.del("token"); S.token = null; } setAuthMode("login"); }
    else if (k === "resend") {
      if (authMode === "reset") { await authApi("account/forgot", { email: $("#email").value.trim() }); toast("Se o e-mail tiver conta, enviamos um novo código.", "ok"); }
      else { const j = await authApi("account/resend", {}, true); toast(`Novo código enviado para ${j.email}.`, "ok"); }
    }
  } catch (x) { err.textContent = x.message; }
}
function hideBoot() {
  const b = $("#boot");
  if (!b || b.classList.contains("hidden")) return;
  b.classList.add("out");
  setTimeout(() => b.classList.add("hidden"), 400);
}
function showAuth(msg) {
  hideBoot();
  $("#app").classList.add("hidden");
  $("#auth").classList.remove("hidden");
  mostrarDiscord();
  $("#authError").textContent = msg || "";
  $("#authInvite").classList.toggle("hidden", !S.pendingInvite);
  setTimeout(() => $("#username").focus(), 50);
}
function showApp() {
  hideBoot();
  $("#auth").classList.add("hidden");
  $("#app").classList.remove("hidden");
}
async function doAuth(e) {
  e.preventDefault();
  const u = $("#username").value.trim(), p = $("#password").value, err = $("#authError"), btn = $("#authSubmit");
  const email = $("#email").value.trim(), code = $("#code").value.replace(/\D/g, ""), np = $("#newPassword").value;
  err.textContent = "";
  const startApp = token => { S.token = token; store.set("token", token); $("#password").value = ""; $("#newPassword").value = ""; $("#code").value = ""; connect(); };
  if ((authMode === "login" || authMode === "register") && u.length < 3) { err.textContent = "Digite seu usuário."; return; }
  if ((authMode === "login" || authMode === "register") && p.length < 8) { err.textContent = "A senha precisa de pelo menos 8 caracteres."; return; }
  if (!LOCAL && authMode === "register" && !/^\S+@\S+\.\S+$/.test(email)) { err.textContent = "Digite um e-mail válido."; return; }
  if ((authMode === "verify" || authMode === "reset") && code.length !== 6) { err.textContent = "O código tem 6 números."; return; }
  btn.classList.add("loading");
  try {
    if (LOCAL) { S.token = await localAuth(authMode, u, p); store.set("token", S.token); $("#password").value = ""; connect(); return; }
    if (authMode === "login" || authMode === "register") {
      const j = await authApi(authMode, authMode === "login" ? { username: u, password: p } : { username: u, email, password: p });
      if (j.verify) {
        S.token = j.token; store.set("token", j.token); $("#password").value = "";
        setAuthMode("verify", `Enviamos um código para ${j.email}. Confira também a caixa de spam.`);
        if (j.mailError) err.textContent = j.mailError;
        return;
      }
      startApp(j.token);
    } else if (authMode === "verify") {
      await authApi("account/verify", { code }, true);
      toast("E-mail confirmado! 🎉", "ok");
      startApp(S.token);
    } else if (authMode === "forgot") {
      authEmail = email;
      await authApi("account/forgot", { email });
      setAuthMode("reset", "Se existir uma conta com esse e-mail, o código chegou lá. Confira o spam também.");
    } else if (authMode === "reset") {
      if (np.length < 8 || !/[A-Za-z]/.test(np) || !/\d/.test(np)) { err.textContent = "A nova senha precisa de 8+ caracteres, com letras e números."; return; }
      const j = await authApi("account/reset", { email, code, password: np });
      toast("Senha trocada! Você saiu dos outros aparelhos por segurança.", "ok", 5000);
      startApp(j.token);
    }
  } catch (x) {
    err.textContent = x.message;
  } finally { btn.classList.remove("loading"); }
}
async function logout() {
  await emit("logout", {});
  teardownVoice(true);
  store.del("token");
  location.reload();
}

function boot() {
  applySettings();
  $$("[data-logo]").forEach(e => (e.innerHTML = LOGO()));
  $(".boot-logo").innerHTML = LOGO();
  $$("[data-icon]").forEach(e => (e.innerHTML = ic(e.dataset.icon)));
  const m = location.pathname.match(/^\/(?:convite|invite)\/([A-Za-z0-9]{4,16})/);
  let saved = null;
  try { saved = sessionStorage.getItem("nx:invite"); } catch {}
  const code = (m && m[1]) || new URLSearchParams(location.search).get("convite") || saved;
  if (code) { S.pendingInvite = code; try { sessionStorage.setItem("nx:invite", code); } catch {} }
  if (!LOCAL && location.pathname !== "/") history.replaceState(null, "", "/");
  if (LOCAL) {
    const note = $("#authInvite");
    note.textContent = "Modo local: sem servidor, sua conta e mensagens ficam salvas só neste navegador.";
    note.classList.remove("hidden");
    S.pendingInvite = null;
  }
  if (new URLSearchParams(location.search).get("abrir") === "amigos") S.openFriends = true;
  if (/[?&](c|abrir|atender)=/.test(location.search)) S.openUrl = location.href;
  if (!LOCAL && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
  if (DESKTOP) document.documentElement.classList.add("desktop-app");
  // App de PC antigo (NEXORA): bloqueado — só funciona depois de instalar o Auryx Nexos novo
  if (DESKTOP && /\bNEXORA\/\d/.test(navigator.userAgent)) {
    hideBoot();
    document.body.innerHTML = `<div class="auth" style="position:fixed;inset:0;display:grid;place-items:center;background:#08090f"><div class="auth-card" style="text-align:center"><div class="brand"><span class="logo">${LOGO()}</span><h1>Auryx Nexos</h1></div><p class="auth-sub">Este aplicativo (NEXORA) está desatualizado e foi desativado.</p><p style="color:var(--text-2)">Baixe e instale o app novo para continuar. Suas contas, servidores e mensagens continuam iguais.</p><a class="btn primary big" href="${DESKTOP_URL}" target="_blank" rel="noopener">Baixar Auryx Nexos</a><p style="color:var(--muted);font-size:13px;margin-top:14px">Depois de instalar, pode desinstalar o NEXORA antigo em Configurações do Windows › Aplicativos.</p></div></div>`;
    return;
  }
  $$(".seg button").forEach(b => (b.onclick = () => setAuthMode(b.dataset.mode)));
  $("#authForm").addEventListener("submit", doAuth);
  $("#authForm").addEventListener("click", e => { const a = e.target.closest("[data-auth]"); if (a) { e.preventDefault(); authLink(a.dataset.auth); } });
  setAuthMode("login");
  wire();
  // volta do Discord: o servidor manda ?dc=<entrada de uso único> ou um código de erro
  const dc = new URLSearchParams(location.search).get("dc");
  if (dc) history.replaceState(null, "", "/");
  if (dc && /^[A-Za-z0-9_-]{20,100}$/.test(dc)) return entrarComDiscord(dc);
  if (dc && DC_MSG[dc] && !S.token) return showAuth(DC_MSG[dc]);
  if (S.token) connect(); else showAuth();
}
const DC_MSG = {
  cancelado: "Você cancelou a entrada com o Discord.",
  erro: "Não consegui entrar com o Discord. Tente de novo.",
  indisponivel: "Entrar com o Discord ainda não está ligado nesta Auryx.",
  fechado: "Os cadastros estão fechados no momento. Tente mais tarde.",
  banido: "Sua conta foi suspensa pela equipe da Auryx.",
  muitas: "Muitas tentativas. Aguarde um minuto.",
  sememail: "Confirme o e-mail da sua conta do Discord e tente de novo.",
  emailuso: "Já existe uma conta da Auryx com esse e-mail. Entre com a sua senha.",
  equipe: "Contas da equipe entram com usuário e senha.",
};
// O botão só aparece com o Discord configurado no servidor. Nos apps de PC e Android o login do Discord
// abriria fora do app e não voltaria: lá a pessoa entra com senha (criada em "Esqueci a senha").
let dcAsked = false;
function mostrarDiscord() {
  if (dcAsked || LOCAL || DESKTOP || ANDROID) return;
  dcAsked = true;
  fetch("/api/login/discord").then(r => r.json()).then(j => $("#authDc").classList.toggle("hidden", !j.on)).catch(() => { dcAsked = false; });
}
async function entrarComDiscord(ticket) {
  try {
    const r = await fetch("/api/login/discord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ticket }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token) throw new Error(j.error || "Não consegui entrar com o Discord. Tente de novo.");
    S.token = j.token; store.set("token", j.token); connect();
  } catch (e) { showAuth(e.message); }
}
// Nunca deixar a tela de carregamento presa: se algo falhar ou o servidor demorar, mostra o login.
// Logado e o servidor demorando (ele "dorme" no plano grátis do Render): avisa na tela de abertura e continua tentando.
// Sem login salvo: mostra a tela de entrar. Nunca fica uma tela escura parada.
setTimeout(() => {
  if (S.ready || !$("#auth").classList.contains("hidden")) return;
  if (!S.token || LOCAL) { showAuth(LOCAL ? "" : "O servidor está demorando para responder. Aguarde uns segundos e tente entrar."); return; }
  const b = $("#boot");
  if (b && !b.querySelector(".boot-msg")) b.insertAdjacentHTML("beforeend", `<p class="boot-msg">Acordando o servidor… pode levar até 1 minuto na primeira abertura.</p><button class="btn sm ghost boot-out" type="button">Sair da conta</button>`);
  const out = b && b.querySelector(".boot-out");
  if (out) out.onclick = () => { store.del("token"); location.reload(); };
}, 4000);
try { boot(); } catch (e) { console.error(e); try { showAuth("Erro ao iniciar: " + e.message); } catch {} }
})();
