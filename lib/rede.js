/**
 * Endereços de rede.
 * ipKey: a chave usada para contar tentativas por endereço. Em IPv6 cada casa recebe um bloco inteiro (/64) e pode
 * trocar de endereço à vontade dentro dele; contar o endereço completo deixava o limite de tentativas sem efeito.
 * publicAgent: conexão que só sai para a internet, nunca para a rede interna do servidor. Vai nos avisos (push),
 * cujo endereço vem do navegador de cada pessoa.
 */
"use strict";
const net = require("node:net"), dns = require("node:dns"), https = require("node:https");

function ipKey(raw) {
  const ip = String(raw || "").trim().toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, "").split("%")[0];
  if (!net.isIPv6(ip)) return ip;
  const [a, b] = ip.split("::"), left = a ? a.split(":") : [], right = b ? b.split(":") : [];
  const full = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

const interna = new net.BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]]) interna.addSubnet(a, n, "ipv4");
for (const [a, n] of [["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]]) interna.addSubnet(a, n, "ipv6");
/** Endereço que só existe dentro de uma rede (casa, servidor, provedor). O que não for um IP válido também conta. */
function isPrivate(ip) {
  const v = String(ip || "").toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, ""), f = net.isIP(v);
  return !f || interna.check(v, f === 6 ? "ipv6" : "ipv4");
}
/** O nome é resolvido aqui e só os endereços públicos são usados: não adianta um domínio apontar para dentro da rede. */
function publicLookup(host, opts, cb) {
  if (typeof opts === "function") { cb = opts; opts = {}; }
  dns.lookup(host, { ...opts, all: true }, (e, list) => {
    if (e) return cb(e);
    const ok = list.filter(x => !isPrivate(x.address));
    if (!ok.length) return cb(Object.assign(new Error("endereço interno recusado"), { code: "EPRIVATE" }));
    if (opts && opts.all) return cb(null, ok);
    cb(null, ok[0].address, ok[0].family);
  });
}
const publicAgent = new https.Agent({ lookup: publicLookup, keepAlive: true, keepAliveMsecs: 15000, maxSockets: 20, maxFreeSockets: 2, timeout: 20000 });
/** Endereço de push aceitável: https, porta padrão, sem usuário e senha, e com nome de domínio (nunca um IP direto). */
function pushUrlOk(v) {
  let u;
  try { u = new URL(v); } catch { return false; }
  const h = u.hostname.replace(/^\[|\]$/g, "");
  return u.protocol === "https:" && !u.port && !u.username && !u.password && !net.isIP(h) && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(h) && !/\.(local|localhost|internal|lan|home|arpa)$/i.test(h);
}
module.exports = { ipKey, isPrivate, publicLookup, publicAgent, pushUrlOk };
