/* Página do anúncio com recompensa. O código de uso único vem depois do # (não vai para o Google nem para os registros do servidor). */
"use strict";
(() => {
  const $ = id => document.getElementById(id), horas = n => `${n} ${n === 1 ? "hora" : "horas"}`;
  let code = location.hash.slice(1), info = null, ad = null, busy = false, wait = 0;
  try { if (code) sessionStorage.setItem("vip:c", code); else code = sessionStorage.getItem("vip:c") || ""; } catch {}
  if (location.hash) history.replaceState(null, "", location.pathname);
  const keep = c => { code = c; try { c ? sessionStorage.setItem("vip:c", c) : sessionStorage.removeItem("vip:c"); } catch {} };
  const post = async step => {
    try { const r = await fetch("/api/anuncio/" + step, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ c: code }) }); return await r.json(); }
    catch { return { error: "Sem conexão com a Auryx. Confira a internet e tente de novo." }; }
  };
  /* tela: título, texto, botão (com ação) ou o link para o app */
  function show(title, text, label, run) {
    $("titulo").textContent = title; $("texto").textContent = text || "";
    $("ver").hidden = !run; $("abrir").hidden = !!run || label !== "app";
    if (run) { $("ver").textContent = label; $("ver").disabled = false; $("ver").onclick = run; }
  }
  const stop = r => { if (r.code === "link") keep(""); show(r.code === "link" ? "Este link não vale mais" : "Agora não dá", r.error, "app"); };

  function search() {
    clearTimeout(wait);
    if (ad && ad.disposeAd) try { ad.disposeAd(); } catch {}
    ad = null;
    show("Procurando um anúncio", "Costuma levar poucos segundos.");
    wait = setTimeout(none, 20000);
    (window.adsbygoogle = window.adsbygoogle || []).push({ params: { google_ad_slot: Number(info.slot), google_ad_format: "rewarded", google_ad_loaded_callback: loaded } });
  }
  const falta = () => info.pack - info.seen;
  const none = () => { clearTimeout(wait); show("Nenhum anúncio agora", "O Google não tinha um anúncio para mostrar. Tente de novo daqui a pouco.", "Procurar de novo", search); };
  function loaded(x) {
    clearTimeout(wait);
    if (!x) return none();
    ad = x;
    if (info.pack > 1) show(`Ganhe ${horas(info.hours)} de VIP`, `São ${info.pack} anúncios vistos até o fim, um de cada vez.${info.seen ? ` Você já viu ${info.seen}, ${falta() === 1 ? "falta só este." : `faltam ${falta()}.`}` : ""}`, `Ver o anúncio ${info.seen + 1} de ${info.pack}`, play);
    else show(`Ganhe ${horas(info.hours)} de VIP`, "Assista ao anúncio até o fim para receber.", "Ver o anúncio", play);
  }
  async function play() {
    if (busy || !ad) return;
    busy = true; $("ver").disabled = true;
    const r = await post("comecar");
    if (r.error) { busy = false; return stop(r); }
    const x = ad; ad = null;
    try { x.show(done); } catch { done({ status: "error" }); }
  }
  async function done(res) {
    const st = res && res.status;
    if (st !== "viewed") {
      busy = false;
      return show(st === "dismissed" ? "Anúncio fechado antes do fim" : "O anúncio não abriu direito", "Ele só conta se for visto até o fim.", "Procurar outro anúncio", search);
    }
    show("Conferindo", "");
    const r = await post("concluir");
    busy = false;
    if (r.error) return r.code === "cedo" ? show("Não contou", r.error, "Procurar outro anúncio", search) : stop(r);
    info.seen = r.seen; keep(r.next || "");
    if (!r.until) return r.next ? show(`Contou: ${info.seen} de ${info.pack}`, `${falta() === 1 ? "Falta 1" : `Faltam ${falta()}`} para ganhar ${horas(info.hours)} de VIP.`, "Ver o próximo", search)
      : show(`Contou: ${info.seen} de ${info.pack}`, "Por hoje é só. O que você já viu continua contando amanhã.", "app");
    const until = new Date(r.until).toLocaleString("pt-BR", { weekday: "long", hour: "2-digit", minute: "2-digit" });
    if (r.next) show("VIP liberado", `Vale até ${until}. Hoje você ainda pode ver ${r.left}.`, "Ver outro anúncio", search);
    else show("VIP liberado", `Vale até ${until}. Por hoje é só.`, "app");
  }

  (async () => {
    const i = await post("info");
    if (i.hours) {
      const r = document.querySelector("[data-regra]"), b = document.createElement("b");
      b.textContent = horas(i.hours);
      r.replaceChildren(i.pack > 1 ? `A cada ${i.pack} anúncios vistos até o fim, você ganha ` : "Cada anúncio visto até o fim vale ", b, " de VIP.");
      document.querySelector("[data-dia]").textContent = i.daily; document.querySelector("[data-max]").textContent = horas(i.max);
    }
    if (!code) return show("Comece pela Auryx", i.on ? `Abra a Auryx, entre em VIP e toque em “Ganhar ${horas(i.hours)}” para receber o seu link.` : "O VIP por anúncio ainda não está disponível. Quando estiver, ele aparece na página VIP da Auryx.", "app");
    info = await post("abrir");
    if (info.error) return stop(info);
    $("quem").textContent = `Conta: ${info.name}`;
    (window.adsbygoogle = window.adsbygoogle || []).requestNonPersonalizedAds = 1;
    const s = document.createElement("script");
    s.async = true; s.crossOrigin = "anonymous";
    if (info.test) s.dataset.adtest = "on";
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(info.client);
    s.onerror = () => { clearTimeout(wait); show("O anúncio não carregou", "Um bloqueador de anúncios ou a rede impediu. Se quiser ganhar o VIP, libere esta página e recarregue.", "Recarregar", () => location.reload()); };
    document.head.append(s);
    search();
  })();
})();
