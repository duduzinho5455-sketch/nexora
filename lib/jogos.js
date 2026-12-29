/**
 * Jogos próprios da Auryx (arquivos em public/jogos). Entram no catálogo na atualização e depois
 * são editados pelo painel ADM como qualquer outro jogo.
 * players: "1" sozinho · "2" dá para jogar em dois no mesmo aparelho · "on" online com outras pessoas
 */
"use strict";
const g = (id, name, category, players, desc) => ({ id, name, category, players, desc, url: `/jogos/jogar.html?j=${id}`, img: `/jogos/capas/${id}.svg`, status: "on", embed: true });
const JOGOS = [
  g("quatro", "Quatro em Linha", "Tabuleiro", "2", "Alinhe quatro fichas antes do adversário. Contra o computador ou em dois no mesmo aparelho."),
  g("damas", "Damas", "Tabuleiro", "2", "Regras brasileiras, com captura obrigatória e dama voadora. Contra o computador ou em dois."),
  g("cobra", "Cobra Neon", "Arcade", "1", "Coma as luzes, cresça e não bata. Fica mais rápida a cada ponto."),
  g("meteoros", "Chuva de Meteoros", "Arcade", "1", "Pilote a nave, destrua os meteoros e pegue os reforços que caem pelo caminho."),
  g("blocos", "Quebra-Blocos", "Arcade", "1", "Rebata a bola, limpe a tela e passe de fase. Alguns blocos soltam bônus."),
  g("palavra", "Palavra Secreta", "Raciocínio", "1", "Descubra a palavra de cinco letras em seis tentativas."),
  g("fusao", "Fusão 2048", "Raciocínio", "1", "Junte peças iguais até chegar ao 2048 — e continue, se conseguir."),
  g("sudoku", "Sudoku", "Raciocínio", "1", "Três dificuldades, anotações e dicas. Todo desafio tem uma única solução."),
  g("minas", "Campo Minado", "Raciocínio", "1", "Abra o campo inteiro sem pisar em nenhuma mina."),
  g("memoria", "Memória", "Família", "2", "Ache todos os pares, sozinho ou disputando com alguém no mesmo aparelho.")
];
const JOGO_URL = /^\/jogos\/jogar\.html\?j=[a-z0-9-]{1,30}$/, CAPA_URL = /^\/jogos\/capas\/[a-z0-9-]{1,30}\.svg$/;
/** Acrescenta os jogos que ainda não estão no catálogo. Não mexe nos que os ADMs já cadastraram. */
function acrescentar(lista, agora = Date.now()) {
  const tem = new Set(lista.map(x => x.id)), novos = JOGOS.filter(x => !tem.has(x.id));
  const base = Math.max(0, ...lista.map(x => x.order || 0));
  novos.forEach((x, i) => lista.push({ ...x, order: base + i + 1, created: agora }));
  return novos.length;
}
module.exports = { JOGOS, JOGO_URL, CAPA_URL, acrescentar };
