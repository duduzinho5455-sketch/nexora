"use strict";
Jogo.css(`.pal{gap:6px;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(6,1fr)}.pal span{display:grid;place-items:center;border-radius:10px;border:2px solid var(--linha);font-size:calc(var(--l)/5*.46);font-weight:800;text-transform:uppercase}.pal .c{border-color:#59608c}
.pal .ok,.tec .ok{background:#15936b;border-color:#15936b;color:#fff}.pal .qs,.tec .qs{background:#b7791f;border-color:#b7791f;color:#fff}.pal .no{background:#1b1e30;border-color:#1b1e30;color:var(--fraco)}.pal .v{animation:vira .35s}@keyframes vira{50%{transform:scaleY(.1)}}
.tec{display:grid;gap:6px;width:min(540px,100%)}.tec div{display:flex;gap:5px;justify-content:center}.tec button{flex:1;max-width:50px;height:46px;border-radius:8px;background:var(--painel2);font-weight:700;text-transform:uppercase;touch-action:manipulation}.tec .no{opacity:.32}.tec .gr{flex:1.6;max-width:84px;font-size:12px}`);
const LISTA = "abrir ácido adeus aéreo agora aluno amigo andar antes apito areia arroz astro atlas atriz aviso bacia baile balão banco banda barco basta bater beijo bicho bingo bloco bolsa bonde borda braço brasa breve brisa broto bruxa busca cabra cacau caixa calor calça campo canal canto capuz carro carta casal cauda causa cedro cento cerca certo chave cheio chuva cinco cinza circo claro clima cobra coisa comer conta corda coral corpo corte costa couro cravo creme crise curso dança dedos dente desde deusa disco doido drama dublê duelo enfim entre errar etapa extra faixa falar farol febre feira ferro festa ficha filho filme firme fluxo folha fonte força forma forno forte fraco frase freio fruta fundo furar galho ganso garfo garra gente gesto girar globo golpe gosto graça grama grito grupo haste herói hotel humor ideia igual ilhas irmão jarra jeito jogar jovem junto lagoa lance lápis largo laser leite lenda lento letra levar limão limpo linha lista litro livro local lojas louça lousa lugar lutar macio magia maior malha manga manhã marca massa medir meias melão menor mente metal metro mirar misto moeda molho monte moral morro mosca motor mudar mundo museu natal navio negro ninho nível nobre noite norte notas nunca nuvem oeste olhar ondas ontem opção ordem ossos ouvir palco palha palma panda papel parar parte pasta patas pausa pedal pedra peixe perna perto piano pilha pinga pinta pista plano poder poeta ponte ponto porta porto posse poste pouco praça praia prata prato prazo preço preto prova pular pulso punho quase queda quero quilo radar raiva rampa rapaz razão refém regra reino renda resto ritmo rival roupa ruído saber salto samba santo sauna selva senha serra setor sinal sobre solta sonho sopro sorte subir sucos sushi susto tarde tecla telha tempo tenda tênis terra tigre tinta tocar toque torre total trama treze trevo tribo trigo troca trono turma união unido urgir usina vapor varal vazio velho vento verde verão vidro vigor vinho viola virar visão vital viver volta zebra".split(" ");
const PLANA = p => p.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
Jogo.registrar({
  nome: "Palavra Secreta", ajuda: "Descubra a palavra de 5 letras em 6 tentativas. Verde: letra no lugar certo. Amarelo: a letra existe, mas em outro lugar. Os acentos são ignorados.",
  recorde: { nome: "Sequência" },
  iniciar(j) {
    const certa = LISTA[Jogo.sortear(LISTA.length)], alvo = PLANA(certa), box = Jogo.no("div", "grade pal"), tec = Jogo.no("div", "tec"), aviso = Jogo.no("div", "aviso");
    j.tela.append(box, aviso, tec); j.lado(box, { extra: 210, razao: 5 / 6, max: 330 });
    const cel = Array.from({ length: 30 }, () => { const s = Jogo.no("span"); box.append(s); return s; }), bts = new Map();
    let lin = 0, txt = "", preso = false;
    j.info("Sequência atual", Jogo.seq || 0);
    const tecla = (l, cls) => { const b = Jogo.no("button", cls, l); b.type = "button"; j.ouvir(b, "click", () => { entrar(l === "⌫" ? "Backspace" : l === "Enviar" ? "Enter" : l); b.blur(); }); return b; };
    for (const f of ["qwertyuiop", "asdfghjkl", "zxcvbnm"]) { const d = Jogo.no("div"); if (f[0] === "z") d.append(tecla("Enviar", "gr")); for (const l of f) { const b = tecla(l, ""); bts.set(l, b); d.append(b); } if (f[0] === "z") d.append(tecla("⌫", "gr")); tec.append(d); }
    const pintar = () => { for (let i = 0; i < 5; i++) { const c = cel[lin * 5 + i]; c.textContent = txt[i] || ""; c.classList.toggle("c", !!txt[i]); } };
    function entrar(k) {
      if (preso || !j.vivo) return false;
      if (k === "Backspace") { txt = txt.slice(0, -1); pintar(); return; }
      if (k === "Enter") { if (txt.length < 5) { aviso.textContent = "Complete as 5 letras."; return; } return conferir(); }
      const l = PLANA(k.toLowerCase());
      if (!/^[a-z]$/.test(l)) return false;
      if (txt.length < 5) { txt += l; aviso.textContent = ""; j.som("toque"); pintar(); }
    }
    function conferir() {
      preso = true;
      const r = Array(5).fill("no"), sobra = [...alvo];
      [...txt].forEach((l, i) => { if (alvo[i] === l) { r[i] = "ok"; sobra[i] = ""; } });
      [...txt].forEach((l, i) => { if (r[i] === "no" && sobra.includes(l)) { r[i] = "qs"; sobra[sobra.indexOf(l)] = ""; } });
      const dado = txt, linha = lin;
      r.forEach((c, i) => j.depois(() => { cel[linha * 5 + i].classList.add("v", c); const b = bts.get(dado[i]); if (!b.classList.contains("ok")) { b.classList.remove("no", "qs"); b.classList.add(c); } }, i * 130));
      j.depois(() => {
        preso = false;
        if (dado === alvo) { Jogo.seq = (Jogo.seq || 0) + 1; j.info("Sequência atual", Jogo.seq); j.fim({ titulo: ["Genial!", "Incrível!", "Muito bom!", "Boa!", "Ufa!", "Por pouco!"][linha], vitoria: true, texto: `A palavra era ${certa.toUpperCase()}. Você está com ${Jogo.seq} ${Jogo.seq > 1 ? "acertos seguidos" : "acerto"}.`, pontos: Jogo.seq }); return; }
        lin++; txt = "";
        if (lin === 6) { Jogo.seq = 0; j.fim({ titulo: "Não foi dessa vez", texto: `A palavra era ${certa.toUpperCase()}.` }); }
      }, 760);
    }
    j.teclas(entrar);
  }
});
