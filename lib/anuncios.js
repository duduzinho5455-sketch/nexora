/* Auryx Nexos — VIP por anúncio (blocos com recompensa do Google AdSense).
 * O anúncio abre em /vip-gratis, no navegador, com um código de uso único que o app pediu. O servidor confere o
 * código, o tempo mínimo e o limite do dia, e só então soma as horas de VIP.
 * O AdSense não confirma a exibição para o servidor. O que limita abuso é o teto diário, e o prêmio só vale na própria conta.
 * Regras do Google: https://support.google.com/adsense/answer/9121589 */
"use strict";
const crypto = require("node:crypto");
const HOUR = 3600e3, TTL = 15 * 60e3, MIN_VIEW = 5000, AHEAD = 24 * HOUR;
const DEFAULTS = { on: false, client: "", slot: "", hours: 1, daily: 5, test: true, contact: "" };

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
  const cfg = { on: i.on === undefined ? !!o.on : !!i.on, client, slot, contact, hours: int(i.hours, 1, 24, o.hours), daily: int(i.daily, 1, 10, o.daily), test: i.test === undefined ? !!o.test : !!i.test };
  if (cfg.on && !(client && slot)) return { error: "Para ligar, preencha o ID de editor e o ID do bloco." };
  return { cfg };
}
const dayOf = t => new Date(t - 3 * HOUR).toISOString().slice(0, 10);            // o dia vira à meia-noite de Brasília
const usedToday = (u, t) => (u.ad && u.ad.d === dayOf(t) ? u.ad.n : 0);
const isAdPlan = (u, t) => !!(u.plan && u.plan.ad && u.plan.until > t);
const isPaid = (u, t) => !!(u.plan && !u.plan.ad && u.plan.until > t);
/* Situação da pessoa. why: "off", "paid", "email", "full" (já juntou 24 h), "day" (limite do dia) ou "" (pode assistir) */
function status(u, cfg, t) {
  const c = { ...DEFAULTS, ...cfg }, left = Math.max(0, c.daily - usedToday(u, t));
  const why = !c.on ? "off" : isPaid(u, t) ? "paid" : !u.emailVerified ? "email" : !left ? "day" : isAdPlan(u, t) && u.plan.until - t > AHEAD - c.hours * HOUR / 2 ? "full" : "";
  return { on: !!c.on, hours: c.hours, daily: c.daily, left, why };
}
/* Soma as horas. O plano pago que já venceu fica em prev, para a tela continuar mostrando quando ele acabou. */
function reward(u, cfg, t) {
  const more = isAdPlan(u, t), base = more ? u.plan.until : t;
  u.plan = { tier: "plus", ad: true, since: more ? u.plan.since : t, until: Math.min(base + cfg.hours * HOUR, t + AHEAD), order: "", by: "anuncio", prev: u.plan ? (u.plan.ad ? u.plan.prev || null : { tier: u.plan.tier, until: u.plan.until }) : null };
  u.ad = { d: dayOf(t), n: usedToday(u, t) + 1, total: ((u.ad && u.ad.total) || 0) + 1 };
  return u.plan;
}
/* Códigos de uso único: um por pessoa, valem 15 minutos e somem quando o servidor reinicia. */
function createTokens() {
  const byCode = new Map(), byUser = new Map();
  const drop = code => { const x = byCode.get(code); if (x) { byCode.delete(code); if (byUser.get(x.uid) === code) byUser.delete(x.uid); } };
  const get = (code, t) => { const x = typeof code === "string" ? byCode.get(code) : null; if (x && x.exp <= t) { drop(code); return null; } return x || null; };
  return {
    create(uid, t) { drop(byUser.get(uid)); const code = crypto.randomBytes(24).toString("base64url"); byCode.set(code, { uid, exp: t + TTL, start: 0 }); byUser.set(uid, code); return code; },
    get,
    begin(code, t) { const x = get(code, t); if (x) { x.start = t; x.exp = t + TTL; } return x; },
    finish(code, t) { const x = get(code, t); if (!x) return { error: "link" }; if (!x.start || t - x.start < MIN_VIEW) return { error: "cedo" }; drop(code); return { uid: x.uid }; },
    sweep(t) { for (const [c, x] of byCode) if (x.exp <= t) drop(c); },
    get size() { return byCode.size; }
  };
}
/* Contagem por dia para o painel (guarda 30 dias) */
function count(days, t) { const d = days || {}, k = dayOf(t); d[k] = (d[k] || 0) + 1; for (const x of Object.keys(d).sort().slice(0, -30)) delete d[x]; return d; }
const adsTxt = cfg => (cfg && cfg.client ? `google.com, ${cfg.client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n` : "");
module.exports = { DEFAULTS, HOUR, AHEAD, MIN_VIEW, clean, dayOf, status, reward, isAdPlan, createTokens, count, adsTxt };
