/* Auryx Nexos — decisões de mídia da call, sem tocar na tela nem na conexão.
   O app.js mede (getStats) e aplica (setParameters); aqui fica só a regra, para poder testar e para servir igual
   quando a call passar por um servidor de mídia (SFU). */
"use strict";
(root => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- codecs ---------- */
  const VIDEO = ["AV1", "H265", "VP9", "H264", "VP8"];
  const mime = c => "video/" + c;
  const cache = new Map();
  /* O que este aparelho codifica/decodifica: "hw" (placa de vídeo), "sw" (processador, sem engasgar) ou "" (não dá).
     Na malha cada espectador é um codificador a mais, então só vale usar AV1/H.265 quando a placa ajuda. */
  function probe(dir, q) {
    const key = [dir, q.w, q.h, q.fps].join();
    if (cache.has(key)) return cache.get(key);
    const mc = root.navigator && navigator.mediaCapabilities, fn = mc && (dir === "enc" ? mc.encodingInfo : mc.decodingInfo);
    const p = !fn ? Promise.resolve({}) : Promise.all(VIDEO.map(c =>
      fn.call(mc, { type: "webrtc", video: { contentType: mime(c), width: q.w, height: q.h, bitrate: q.br || 6e6, framerate: q.fps } })
        .then(r => [c, !r.supported ? "" : r.powerEfficient ? "hw" : r.smooth ? "sw" : ""], () => [c, ""]))).then(Object.fromEntries);
    cache.set(key, p);
    return p;
  }
  /* Ordem dos codecs para UM espectador. enc = o que eu codifico; dec = o que ele decodifica (app antigo não informa). */
  function codecOrder({ mode, enc = {}, dec, viewers = 1, cores = 4 }) {
    const plays = c => (dec && typeof dec === "object" ? !!dec[c] : c !== "AV1" && c !== "H265");
    const out = ["AV1", "H265"].filter(c => enc[c] === "hw" && plays(c));
    // texto parado comprime muito bem em AV1 mesmo sem placa, desde que sobre processador
    if (mode !== "motion" && enc.AV1 === "sw" && plays("AV1") && viewers <= 1 && cores >= 8) out.unshift("AV1");
    // no automático pode virar jogo a qualquer momento: H.264 pela placa pesa menos que VP9 no processador
    const base = mode === "motion" ? ["H264", "VP8", "VP9"] : mode === "auto" && enc.H264 === "hw" && enc.VP9 !== "hw" ? ["H264", "VP9", "VP8"] : ["VP9", "H264", "VP8"];
    out.push(...base);
    for (const c of VIDEO) if (!out.includes(c)) out.push(c);
    return out.map(mime);
  }
  /* Reordena sem tirar nada: RTX (reenvio, usado pelo NACK), RED, ULPFEC e FlexFEC continuam na lista. */
  function sortCodecs(codecs, order) {
    const low = order.map(x => x.toLowerCase()), rank = c => { const i = low.indexOf(c.mimeType.toLowerCase()); return i < 0 ? low.length : i; };
    return codecs.map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
  }

  /* ---------- buffer de quem assiste ---------- */
  const BUF = { min: 300, max: 500, cam: 120, control: 40 };
  /* 300 ms quando a rede está boa; sobe até 500 ms com perda, travada ou oscilação e desce devagar.
     Quem está controlando o PC do outro fica com 40 ms: ali atraso atrapalha mais que uma travadinha. */
  function bufferTarget(prev, s, controlling) {
    const st = prev || { ms: BUF.min, calm: 0, last: null }, last = st.last;
    if (controlling) return { ms: BUF.control, calm: 0, last: s };
    let ms = Math.max(BUF.min, st.ms), calm = st.calm;
    if (last && s) {
      const got = s.recv - last.recv, lost = Math.max(0, s.lost - last.lost), ok = x => x.fps == null || x.fps >= 12, fluid = ok(s) && ok(last);
      // com a tela parada chegam só 5 quadros por segundo: o intervalo entre eles não é travada
      const froze = fluid ? s.freezes - last.freezes : 0;
      const bad = froze > 0 || (got + lost > 20 && lost / (got + lost) > .02) || (fluid && s.jitter > .05);
      if (bad) { ms += froze > 0 ? 100 : 50; calm = 0; }
      else if (++calm >= 20) { ms -= 50; calm = 0; }              // 20 s sem problema
    }
    return { ms: clamp(ms, BUF.min, BUF.max), calm, last: s };
  }

  /* ---------- tela parada × em movimento ---------- */
  const STILL = .012, MOVING = .03;                                // bits por pixel em cada quadro
  /* Alimentado uma vez por segundo com o que o codificador enviou. Tela parada quase não gera dados; rolagem, vídeo e jogo geram. */
  class Motion {
    constructor() { this.still = false; this.busy = false; this.stillFor = 0; this.busyFor = 0; this.slowFor = 0; this.last = null; }
    feed(s) {
      const l = this.last;
      this.last = s;
      if (!l || s.frames < l.frames || s.t <= l.t) return this;
      const dt = s.t - l.t, frames = s.frames - l.frames;
      const bpp = frames ? (s.bytes - l.bytes) * 8 / frames / Math.max(1, s.w * s.h) : 0;
      const quiet = !frames || bpp < STILL || (s.fps != null && s.fps < 2), moving = !quiet && bpp > MOVING;
      this.stillFor = quiet ? this.stillFor + dt : 0;
      this.busyFor = moving && (s.fps == null || s.fps >= 12 || this.still) ? this.busyFor + dt : quiet ? 0 : this.busyFor;
      this.slowFor = moving ? 0 : this.slowFor + dt;
      if (this.slowFor >= 3) { this.busy = false; this.busyFor = 0; }                    // acalmou: volta a tratar como texto, que comprime melhor parado
      if (this.stillFor >= 3) { this.still = true; this.busy = false; }
      else if (moving) this.still = false;
      if (this.busyFor >= 4) this.busy = true;
      return this;
    }
  }
  /* Limites do envio de tela para um espectador. "still" = conteúdo parado: 5 quadros por segundo bastam. */
  function screenEncoding({ q, srcH, viewer = {}, viewers = 1, still = false }) {
    const v = viewer || {};
    let maxH = Math.max(480, Math.min(v.h || q.h, q.h, v.mobile ? 1080 : q.h));
    let br = Math.max(1500000, Math.round(q.br / Math.sqrt(Math.max(1, viewers)))), fps = q.fps;
    if (v.mobile) br = Math.min(br, 5000000);
    if (v.slow) { br = Math.min(br, 1200000); maxH = Math.min(maxH, 540); fps = Math.min(fps, 24); }
    if (still) { fps = Math.min(fps, 5); br = Math.min(br, 2000000); }
    return { maxBitrate: br, maxFramerate: fps, scaleResolutionDownBy: Math.max(1, (srcH || q.h) / maxH) };
  }
  /* Uma camada na malha (cada espectador já recebe o tamanho certo). Três no SFU: ele escolhe a de cada um. */
  function layers(enc, simulcast) {
    if (!simulcast) return [enc];
    const s = enc.scaleResolutionDownBy || 1;
    return [["q", 4, .1], ["h", 2, .3], ["f", 1, 1]].map(([rid, k, b]) => ({ ...enc, rid, scaleResolutionDownBy: s * k, maxBitrate: Math.round(enc.maxBitrate * b) }));
  }

  const api = { probe, codecOrder, sortCodecs, BUF, bufferTarget, Motion, screenEncoding, layers };
  if (typeof module === "object" && module.exports) module.exports = api; else root.AuryxMidia = api;
})(typeof window === "undefined" ? globalThis : window);
