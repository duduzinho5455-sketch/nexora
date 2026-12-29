"use strict";
fetch("/api/anuncio/info", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then(r => r.json()).then(i => {
  if (!i.contact) return;
  const a = document.createElement("a");
  a.href = "mailto:" + i.contact; a.textContent = i.contact;
  document.getElementById("contato").replaceChildren("Para isso, escreva para ", a, ".");
}).catch(() => {});
