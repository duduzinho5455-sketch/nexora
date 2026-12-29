/**
 * Música da call — a fila é do servidor.
 * O cliente pede uma operação ("põe esta", "pula a faixa X"); quem ordena é a chegada aqui. Toda operação sobre a faixa
 * atual leva o id dela (from): se duas pessoas apertam "pular" juntas, a segunda já chega com um id antigo e não pula outra.
 *
 * Estado: { rev, now, playing, pos, at, dur, queue }     faixa: { id, source: "youtube"|"spotify", ref, title, img, by }
 * A posição atual é pos + (agora - at) enquanto toca; "at" é sempre o relógio do servidor.
 */
"use strict";
const MAX_QUEUE = 100;
const YT = /^[A-Za-z0-9_-]{11}$/, SP = /^spotify:(track|album|playlist|episode|show|artist):[A-Za-z0-9]{10,40}$/;
const clean = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n) : "");

/** "dQw4w9WgXcQ" ou "spotify:track:…" → { source, ref }. Qualquer outra coisa → null. */
function parse(ref) {
  if (typeof ref !== "string") return null;
  return YT.test(ref) ? { source: "youtube", ref } : SP.test(ref) ? { source: "spotify", ref } : null;
}
// álbum, playlist e podcast do Spotify tocam por dentro do player: não têm duração nem posição únicas
const single = t => !!t && (t.source === "youtube" || /^spotify:(track|episode):/.test(t.ref));
const create = () => ({ rev: 0, now: null, playing: false, pos: 0, at: 0, dur: 0, queue: [] });
const position = (s, t) => s.pos + (s.playing ? (t - s.at) / 1000 : 0);

function start(s, track, queue, t) { return { ...s, now: track, queue, playing: !!track, pos: 0, at: t, dur: 0, fails: undefined }; }
const advance = (s, t) => start(s, s.queue[0] || null, s.queue.slice(1), t);

/** Aplica uma operação. ctx: { t (agora), people (quantos na call), leader (é quem responde pelo fim da faixa) } */
function apply(s, uid, m, ctx) {
  const done = n => ({ state: { ...n, rev: s.rev + 1 } }), nothing = { state: s };
  if (!m || typeof m !== "object") return { error: "Pedido inválido." };
  const t = ctx.t, stale = !s.now || m.from !== s.now.id;
  switch (m.op) {
    case "enqueue": {                                  // m.tracks já vem validado pelo servidor
      const room = MAX_QUEUE - s.queue.length + (s.now ? 0 : 1), add = m.tracks.slice(0, Math.max(0, room));
      if (!add.length) return { error: `A fila está cheia (${MAX_QUEUE} músicas).` };
      const queue = [...s.queue, ...add];
      return done(s.now ? { ...s, queue } : start(s, queue[0], queue.slice(1), t));
    }
    case "replace": return done(start(s, m.tracks[0] || null, m.tracks.slice(1, MAX_QUEUE + 1), t));
    case "remove": return s.queue.some(x => x.id === m.id) ? done({ ...s, queue: s.queue.filter(x => x.id !== m.id) }) : nothing;
    case "reorder": {
      const i = s.queue.findIndex(x => x.id === m.id);
      if (i < 0 || !Number.isInteger(m.to)) return nothing;
      const queue = s.queue.slice(), [x] = queue.splice(i, 1);
      queue.splice(Math.max(0, Math.min(queue.length, m.to)), 0, x);
      return done({ ...s, queue });
    }
    case "jump": {
      const x = s.queue.find(q => q.id === m.id);
      return x ? done(start(s, x, s.queue.filter(q => q !== x), t)) : nothing;
    }
    case "clear": return s.queue.length ? done({ ...s, queue: [] }) : nothing;
    case "skip": return stale ? nothing : done(advance(s, t));
    case "ended":                                      // a faixa acabou no aparelho de alguém
      if (stale || !s.playing) return nothing;
      // com duração conhecida vale o relógio (quem só tem a prévia de 30 s não corta a música dos outros)
      if (single(s.now) && s.dur ? position(s, t) < s.dur - 3 : !(ctx.leader || s.now.by === uid)) return nothing;
      return done(advance(s, t));
    case "dur": {
      const d = Number(m.dur);
      if (stale || !single(s.now) || !(d >= 5 && d <= 43200) || d <= s.dur) return nothing;
      return done({ ...s, dur: Math.round(d * 10) / 10 });
    }
    case "fail": {                                     // não abriu: pula quando metade da call reclamar
      if (stale) return nothing;
      const fails = [...new Set([...(s.fails || []), uid])];
      return fails.length * 2 >= ctx.people ? { ...done(advance(s, t)), skipped: s.now.title } : { state: { ...s, fails } };
    }
    case "play": return stale || s.playing ? nothing : done({ ...s, playing: true, at: t });
    case "pause": return stale || !s.playing ? nothing : done({ ...s, playing: false, pos: position(s, t), at: t });
    case "seek": {
      const p = Number(m.pos);
      return stale || !single(s.now) || !Number.isFinite(p) ? nothing : done({ ...s, pos: Math.max(0, Math.min(s.dur || 43200, p)), at: t });
    }
    case "swap": return stale || !m.tracks[0] ? nothing : done({ ...s, now: m.tracks[0], pos: 0, at: t, dur: 0, playing: true, fails: undefined });
    default: return { error: "Pedido inválido." };
  }
}
/** Milissegundos até a faixa atual acabar, ou 0 quando não dá para saber (quem avisa é o aparelho). */
const remaining = (s, t) => (s.playing && s.dur && single(s.now) ? Math.max(1, (s.dur - position(s, t)) * 1000) : 0);
/** Completa título e capa quando a consulta termina. */
function describe(s, id, info) {
  const up = x => (x && x.id === id ? { ...x, title: clean(info.title, 120) || x.title, img: /^https:\/\/[^\s"'<>]+$/.test(info.img || "") ? info.img.slice(0, 300) : x.img } : x);
  return { ...s, rev: s.rev + 1, now: up(s.now), queue: s.queue.map(up) };
}
const view = s => { const { fails, ...pub } = s; return pub; };

/* ---------- playlists salvas por servidor ----------
   Guardadas bem enxutas em s.playlists: { id, n: nome, by, at, t: [["y"|"s", ref, título]] }. No limite, cada servidor
   ocupa por volta de 90 KB; uma playlist comum fica em 2 a 5 KB. Entram no backup junto com o servidor. */
const MAX_LISTS = 15, MAX_TRACKS = 60;
const pack = t => [t.source === "youtube" ? "y" : "s", t.source === "youtube" ? t.ref : t.ref.slice(8), clean(t.title, 80)];
const unpack = ([k, ref, title]) => { const p = parse(k === "y" ? ref : "spotify:" + ref); return p && { ...p, title: title || "" }; };
const lists = srv => (Array.isArray(srv.playlists) ? srv.playlists : (srv.playlists = []));
const listView = (p, uid, manager) => ({ id: p.id, name: p.n, by: p.by, at: p.at, count: p.t.length, edit: manager || p.by === uid });

function saveList(srv, { id, name, uid, manager, state, newId, t }) {
  const l = lists(srv), n = clean(name, 40), all = [state.now, ...state.queue].filter(Boolean).slice(0, MAX_TRACKS);
  if (n.length < 2) return { error: "Dê um nome à playlist." };
  if (!all.length) return { error: "A fila está vazia: ponha músicas antes de salvar." };
  if (l.some(p => p.n.toLowerCase() === n.toLowerCase() && p.id !== id)) return { error: "Já existe uma playlist com esse nome." };
  let p = id && l.find(x => x.id === id);
  if (id && !p) return { error: "Playlist não encontrada." };
  if (p && !(manager || p.by === uid)) return { error: "Só quem criou ou quem cuida dos canais altera esta playlist." };
  if (!p) { if (l.length >= MAX_LISTS) return { error: `Este servidor já tem ${MAX_LISTS} playlists. Apague uma para salvar outra.` }; p = { id: newId, by: uid }; l.push(p); }
  Object.assign(p, { n, at: t, t: all.map(pack) });
  return { list: p };
}
function renameList(srv, { id, name, uid, manager }) {
  const l = lists(srv), p = l.find(x => x.id === id), n = clean(name, 40);
  if (!p) return { error: "Playlist não encontrada." };
  if (!(manager || p.by === uid)) return { error: "Só quem criou ou quem cuida dos canais altera esta playlist." };
  if (n.length < 2) return { error: "Dê um nome à playlist." };
  if (l.some(x => x !== p && x.n.toLowerCase() === n.toLowerCase())) return { error: "Já existe uma playlist com esse nome." };
  p.n = n;
  return { list: p };
}
function deleteList(srv, { id, uid, manager }) {
  const p = lists(srv).find(x => x.id === id);
  if (!p) return { error: "Playlist não encontrada." };
  if (!(manager || p.by === uid)) return { error: "Só quem criou ou quem cuida dos canais altera esta playlist." };
  srv.playlists = srv.playlists.filter(x => x !== p);
  return { list: p };
}
module.exports = { MAX_QUEUE, MAX_LISTS, MAX_TRACKS, parse, single, create, apply, position, remaining, describe, view, lists, listView, unpack, saveList, renameList, deleteList };
