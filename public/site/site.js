"use strict";
(() => {
  const $ = id => document.getElementById(id), links = $("links"), mb = $("menuBtn");
  const menu = on => { links.classList.toggle("aberto", on); mb.setAttribute("aria-expanded", on); mb.textContent = on ? "Fechar" : "Menu"; };
  mb.addEventListener("click", () => menu(!links.classList.contains("aberto")));
  links.addEventListener("click", e => { if (e.target.closest("a")) menu(false); });
  $("ano").textContent = new Date().getFullYear();

  // barras de voz: a altura segue uma onda fixa, para não parecer aleatório
  const voz = document.querySelector(".voz");
  for (let i = 0; i < 44; i++) { const b = document.createElement("i"), h = 22 + 70 * Math.abs(Math.sin(i * .55) * Math.cos(i * .21)); b.style.cssText = `--h:${h.toFixed(0)}%;--d:${(-(i * 37 % 26) / 10).toFixed(1)}s`; voz.append(b); }

  // o botão principal e a lista de apps já apontam para o aparelho da pessoa
  const ua = navigator.userAgent, os = /Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Windows/i.test(ua) ? "windows" : "";
  const card = os && document.querySelector(`article[data-os="${os}"]`);
  if (card) {
    card.classList.add("seu"); card.parentNode.prepend(card);
    if (os !== "ios") { const a = card.querySelector("a"); $("heroDl").href = a.href; $("heroDl").textContent = a.textContent; }
  }

  // jogar sem sair da página (sem suporte a <dialog>, o link abre o jogo normalmente)
  const dlg = $("jogo"), tela = dlg.querySelector(".jg-tela");
  let foco = null, id = "";
  if (dlg.showModal) {
    $("grade").addEventListener("click", e => {
      const a = e.target.closest("a.g");
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      foco = a; id = new URL(a.href).searchParams.get("j");
      dlg.querySelector("b").textContent = a.querySelector("b").textContent;
      const f = document.createElement("iframe");
      f.title = a.querySelector("b").textContent; f.src = a.href; f.allow = "autoplay";
      f.setAttribute("sandbox", "allow-scripts");
      f.addEventListener("load", () => f.focus());
      tela.replaceChildren(f);
      dlg.showModal(); document.body.style.overflow = "hidden";
    });
    $("fecha").addEventListener("click", () => dlg.close());
    dlg.addEventListener("close", () => { tela.replaceChildren(); document.body.style.overflow = ""; if (foco) foco.focus(); });
    // recorde: o jogo roda isolado e pede para a página guardar
    addEventListener("message", e => {
      const f = tela.querySelector("iframe"), d = e.data;
      if (!f || e.source !== f.contentWindow || !d || d.ax !== "jogo") return;
      try {
        if (d.op === "gravar" && Number.isFinite(d.v)) localStorage.setItem("jogo:" + id, JSON.stringify(d.v));
        if (d.op === "ler") { const v = JSON.parse(localStorage.getItem("jogo:" + id)); if (Number.isFinite(v)) f.contentWindow.postMessage({ ax: "jogo", recorde: v }, "*"); }
      } catch {}
    });
  }
})();
