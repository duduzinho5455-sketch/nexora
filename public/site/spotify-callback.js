// Volta do login do Spotify (PKCE): troca o código pelo token aqui mesmo e guarda para o player da call.
// Esta página lê o endereço, e qualquer pessoa pode montar um link para ela: nada do endereço entra como HTML
// (antes, o texto de "error" virava código e dava para copiar o login salvo de quem clicasse no link).
"use strict";
(async () => {
  const m = document.getElementById("m");
  const q = new URLSearchParams(location.search);
  const get = k => { try { return JSON.parse(localStorage.getItem("nx:" + k)); } catch { return null; } };
  const pend = get("spPkce");
  const motivo = /^[a-z_]{1,40}$/.test(q.get("error") || "") ? q.get("error") : "erro";
  const done = ok => {
    try { localStorage.removeItem("nx:spPkce"); } catch {}
    const b = document.createElement("b");
    b.textContent = "Pronto!";
    m.replaceChildren(...(ok ? [b, " Conta do Spotify conectada. Pode fechar esta janela."] : [`Não foi possível conectar o Spotify (${motivo}). Feche e tente de novo.`]));
    try { if (window.opener) { window.opener.postMessage({ axSpotify: ok }, location.origin); setTimeout(() => window.close(), 700); return; } } catch {}
    // sem janela de origem: Android (janela do app) fecha sozinho ao ir para open.spotify.com; no navegador volta para o app
    setTimeout(() => { location.href = pend && pend.android ? "https://open.spotify.com/" : "/"; }, 900);
  };
  if (!pend || q.get("error") || !q.get("code") || q.get("state") !== pend.state) return done(false);
  try {
    const r = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: pend.redirect, client_id: pend.client, code_verifier: pend.verifier }) });
    const j = await r.json();
    if (!j.access_token) return done(false);
    localStorage.setItem("nx:spTok", JSON.stringify({ a: j.access_token, r: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000, c: pend.client }));
    done(true);
  } catch { done(false); }
})();
