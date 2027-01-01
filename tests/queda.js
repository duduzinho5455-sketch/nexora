/**
 * Rede entre as pessoas da call, para o teste poder cortar e devolver: os endereços que um navegador manda para o outro
 * são trocados por portas daqui, e todo o tráfego da call (UDP) passa por este programa. rede.cortada = true: nada passa.
 * rede.limite = kbit/s por sentido (imita internet lenta: fila de até 250 ms, o que passar disso se perde).
 * Não precisa de permissão de administrador nem mexe na rede do computador.
 */
"use strict";
const dgram = require("node:dgram"), http = require("node:http");

async function rede(porta) {
  const portas = new Map(), socks = [], r = { cortada: false, pacotes: 0, limite: 0, perdidos: 0 };
  const livre = new Map();      // sentido -> quando o cano fica livre
  const passar = (sentido, bytes, f) => {
    if (r.cortada) return;
    r.pacotes++;
    if (!r.limite) return f();
    const agora = Date.now(), vez = Math.max(agora, livre.get(sentido) || 0);
    if (vez - agora > 250) { r.perdidos++; return; }
    livre.set(sentido, vez + bytes * 8 / r.limite);
    setTimeout(f, vez - agora);
  };
  const abrir = ip => new Promise((ok, no) => { const s = dgram.createSocket("udp4"); socks.push(s); s.on("error", no); s.bind(0, ip, () => ok(s)); });
  // uma porta para cada endereço anunciado; cada remetente ganha o próprio soquete de saída (como um roteador com NAT)
  async function porta_(ip, alvo) {
    const k = ip + ":" + alvo;
    if (!portas.has(k)) portas.set(k, (async () => {
      const fora = await abrir(ip), saidas = new Map();
      fora.on("message", async (m, de) => {
        if (r.cortada) return;
        const q = de.address + ":" + de.port;
        if (!saidas.has(q)) saidas.set(q, abrir(ip).then(s => { s.on("message", x => passar("para " + q, x.length, () => fora.send(x, de.port, de.address))); return s; }));
        const s = await saidas.get(q);
        passar("para " + k, m.length, () => s.send(m, alvo, ip));
      });
      return fora.address().port;
    })());
    return portas.get(k);
  }
  const srv = http.createServer(async (q, res) => {
    const u = new URL(q.url, "http://x");
    res.setHeader("access-control-allow-origin", "*");
    try { res.end(String(await porta_(u.searchParams.get("ip"), +u.searchParams.get("p")))); } catch (e) { res.statusCode = 500; res.end(e.message); }
  });
  await new Promise(ok => srv.listen(porta, "127.0.0.1", ok));
  r.fechar = () => { srv.close(); for (const s of socks) try { s.close(); } catch {} };
  // roda na página antes do app: troca os endereços que chegam do outro lado
  r.script = `(() => {
    const P = RTCPeerConnection.prototype, add = P.addIceCandidate, srd = P.setRemoteDescription;
    const troca = async l => { const m = /^(.*candidate:\\S+ \\d+ )(udp|tcp)( \\d+ )(\\S+) (\\d+)( .*)$/i.exec(l); if (!m) return l; if (/tcp/i.test(m[2]) || m[4].includes(":")) return null; return m[1] + m[2] + m[3] + m[4] + " " + await (await fetch("http://127.0.0.1:${porta}/?ip=" + m[4] + "&p=" + m[5])).text() + m[6]; };
    P.addIceCandidate = async function (c) { if (!c || !c.candidate) return add.call(this, c); const l = await troca(c.candidate); return l === null ? undefined : add.call(this, { candidate: l, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex, usernameFragment: c.usernameFragment }); };
    P.setRemoteDescription = async function (d) { const out = []; for (const l of d.sdp.split("\\r\\n")) { const n = l.startsWith("a=candidate:") ? await troca(l) : l; if (n !== null) out.push(n); } return srd.call(this, { type: d.type, sdp: out.join("\\r\\n") }); };
  })();`;
  return r;
}
module.exports = { rede };
