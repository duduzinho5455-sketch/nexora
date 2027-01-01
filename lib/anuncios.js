/* Auryx Nexos — VIP por anúncio (blocos com recompensa do Google AdSense).
 * O anúncio abre em /vip-gratis, no navegador, com um código de uso único que o app pediu. O servidor confere o
 * código, o tempo mínimo e o limite do dia, e só então conta o anúncio. Ao completar "pack" anúncios, solta as horas.
 * O Google aceita prêmio por uma quantidade de anúncios, desde que ela seja dita antes de a pessoa começar.
 * O AdSense não confirma a exibição para o servidor. O que limita abuso é o teto diário, e o prêmio só vale na própria conta.
 * Regras do Google: https://support.google.com/adsense/answer/9121589 */
"use strict";
const crypto = require("node:crypto");
const HOUR = 3600e3, TTL = 15 * 60e3, MIN_VIEW = 5000;
const DEFAULTS = { on: false, client: "", slot: "", pack: 5, hours: 24, daily: 5, test: true, contact: "" };
const packOf = c => Math.max(1, c.pack || 1), maxHours = c => Math.max(24, 2 * c.hours);      // cabe sempre um prêmio inteiro além do que já está valendo
/* Configuração salva antes da regra por pacote: quem já tinha ligado fica como estava (cada anúncio vale um prêmio);
   quem nunca configurou começa com a regra nova, 5 anúncios = 24 horas. */
const upgrade = old => ({ ...DEFAULTS, ...old, ...(old && old.pack === undefined ? (old.client ? { pack: 1 } : { pack: DEFAULTS.pack, hours: DEFAULTS.hours }) : {}) });

const int = (v, a, b, d) => { const n = Math.round(+v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
/* Junta o que veio do painel com o que já estava salvo. Só devolve valores com formato certo. */
function clean(input, old) {
  const o = { ...DEFAULTS, ...old }, i = input || {};
  const client = i.client === undefined ? o.client : String(i.client).trim().toLowerCase().replace(/^pub-/, "ca-pub-");
  const slot = i.slot === undefined ? o.slot : String(i.slot).trim();
  const contact = i.contact === undefined ? o.contact : String(i.contact).trim().slice(0, 120);
  if (client && !/^ca-pub-\d{16}$/.test(client)) return { error: "O ID de editor tem este formato: pub-0000000000000000 (16 números)." };
  if (slot && !/^\d{6,14}$/.test(slot)) return { error: "O ID do bloco tem só números. Ele aparece no código do bloco como google_ad_slot." };
  if (contact && !/^[^\s@<>"']{1,64}@[A-Za-z0-9.-]{1,60}\.[A-Za-z]{2,24}$/.test(contact)) return { error: "O e-mail de contato não parece certo." };
  const cfg = { on: i.on === undefined ? !!o.on : !!i.on, client, slot, contact, pack: int(i.pack, 1, 10, packOf(o)), hours: int(i.hours, 1, 24, o.hours), daily: int(i.daily, 1, 10, o.daily), test: i.test === undefined ? !!o.test : !!i.test };
  if (cfg.on && !(client && slot)) return { error: "Para ligar, preencha o ID de editor e o ID do bloco." };
  return { cfg };
}
const dayOf = t => new Date(t - 3 * HOUR).toISOString().slice(0, 10);            // o dia vira à meia-noite de Brasília
const usedToday = (u, t) => (u.ad && u.ad.d === dayOf(t) ? u.ad.n : 0);
const isAdPlan = (u, t) => !!(u.plan && u.plan.ad && u.plan.until > t);
const isPaid = (u, t) => !!(u.plan && !u.plan.ad && u.plan.until > t);
const seen = u => (u.ad && u.ad.k) || 0;                // anúncios que já contam para o próximo prêmio (passam de um dia para o outro)
/* Situação da pessoa. why: "off", "paid", "email", "full" (já juntou o máximo de horas), "day" (limite do dia) ou "" (pode assistir) */
function status(u, cfg, t) {
  const c = { ...DEFAULTS, pack: 1, ...cfg }, left = Math.max(0, c.daily - usedToday(u, t));
  const why = !c.on ? "off" : isPaid(u, t) ? "paid" : !u.emailVerified ? "email" : !left ? "day" : isAdPlan(u, t) && u.plan.until - t > (maxHours(c) - c.hours) * HOUR ? "full" : "";
  return { on: !!c.on, pack: packOf(c), seen: Math.min(seen(u), packOf(c) - 1), hours: c.hours, daily: c.daily, max: maxHours(c), left, why };
}
/* Um anúncio visto até o fim. Devolve o plano quando ele completa o prêmio, ou null se ainda falta.
   O plano pago que já venceu fica em prev, para a tela continuar mostrando quando ele acabou. */
function reward(u, cfg, t) {
  const k = seen(u) + 1, won = k >= packOf(cfg);
  u.ad = { d: dayOf(t), n: usedToday(u, t) + 1, total: ((u.ad && u.ad.total) || 0) + 1, k: won ? 0 : k };
  if (!won) return null;
  const more = isAdPlan(u, t), base = more ? u.plan.until : t;
  u.plan = { tier: "plus", ad: true, since: more ? u.plan.since : t, until: Math.min(base + cfg.hours * HOUR, t + maxHours(cfg) * HOUR), order: "", by: "anuncio", prev: u.plan ? (u.plan.ad ? u.plan.prev || null : { tier: u.plan.tier, until: u.plan.until }) : null };
  u.adLog = [...(u.adLog || []), { at: t, n: packOf(cfg), h: cfg.hours, until: u.plan.until }].slice(-30);      // histórico de prêmios
  return u.plan;
}
/* Códigos de uso único: um por pessoa, valem 15 minutos. Ficam no banco (só o resumo do código), para um reinício do
   servidor no meio do anúncio não fazer a pessoa perder o que assistiu. store() devolve o objeto que é gravado. */
function createTokens(store) {
  const own = {}, all = store || (() => own), keyOf = code => crypto.createHash("sha256").update(code).digest("base64url");
  const get = (code, t) => { const k = typeof code === "string" && code.length < 100 ? keyOf(code) : "", x = k && Object.hasOwn(all(), k) ? all()[k] : null; if (x && x.exp <= t) { delete all()[k]; return null; } return x; };
  return {
    create(uid, t) { for (const [k, x] of Object.entries(all())) if (x.uid === uid) delete all()[k]; const code = crypto.randomBytes(24).toString("base64url"); all()[keyOf(code)] = { uid, exp: t + TTL, start: 0 }; return code; },
    get,
    begin(code, t) { const x = get(code, t); if (x) { x.start = t; x.exp = t + TTL; } return x; },
    finish(code, t) { const x = get(code, t); if (!x) return { error: "link" }; if (!x.start || t - x.start < MIN_VIEW) return { error: "cedo" }; delete all()[keyOf(code)]; return { uid: x.uid }; },
    sweep(t) { let n = 0; for (const [k, x] of Object.entries(all())) if (!x || x.exp <= t) { delete all()[k]; n++; } return n; },
    get size() { return Object.keys(all()).length; }
  };
}
/* Contagem por dia para o painel (guarda 30 dias) */
function count(days, t) { const d = days || {}, k = dayOf(t); d[k] = (d[k] || 0) + 1; for (const x of Object.keys(d).sort().slice(0, -30)) delete d[x]; return d; }
const adsTxt = cfg => (cfg && cfg.client ? `google.com, ${cfg.client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n` : "");
module.exports = { DEFAULTS, HOUR, MIN_VIEW, upgrade, clean, dayOf, status, reward, isAdPlan, createTokens, count, adsTxt };
