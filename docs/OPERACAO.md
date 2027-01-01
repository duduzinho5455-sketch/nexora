# Auryx Nexos — Guia de operação

Como o Auryx Nexos funciona por dentro, como publicar, como configurar, como fazer e restaurar backup,
como acompanhar a saúde do servidor e como rodar os testes. Atualizado em 01/01/2027.

---

## 1. Visão geral

| Parte | Onde | O que faz |
|---|---|---|
| Servidor | `server.js` (+ `ai.js`, `backup.js`) | Site, API, Socket.IO (chat, voz, tela), pagamentos, Painel ADM, Aury, backup, monitoramento |
| App web | `public/app.js`, `public/style.css`, `public/index.html` | O app inteiro (navegador, PWA e dentro dos apps) |
| Site | `public/site.html` (`/site`, `/baixar`) | Apresentação e downloads |
| App de PC | `desktop/` (Electron) | Janela própria, seletor de tela, sobreposição, Agente embutido |
| App Android | `android/` (WebView) | Tela do celular, chamada com tela bloqueada, notificações |
| Agente Auryx | `public/agente/nexora-agente.ps1` | Controle remoto e controles de Xbox virtuais no PC de quem transmite |
| Testes | `tests/` | Testes de ponta a ponta (servidor real + PostgreSQL local) |

**Banco (PostgreSQL / Neon):**

| Tabela | Conteúdo |
|---|---|
| `nexora_state` | Estado geral em JSON: contas, sessões, servidores, convites, pedidos, Aury, configurações, denúncias. Guarda também só as 50 últimas mensagens de cada canal, como segurança para voltar de versão. |
| `nexora_msgs` | **Todas** as mensagens, uma por linha (histórico completo, sem limite de 500). |
| `nexora_files` | Imagens, vídeos e comprovantes enviados. |
| `nexora_backups` | Os backups diários, criptografados e conferidos. |

Sem `DATABASE_URL`, tudo fica em `data/nexora.json` (só para testes locais).

---

## 2. Publicar (deploy)

1. `git push` na `main`. O Render publica sozinho em 1 a 2 minutos.
   - Por cerca de 1 minuto o servidor antigo e o novo ficam no ar juntos. O que as pessoas fazem nos dois é juntado no banco (`lib/estado.js`): conta nova, amizade, plano, mensagem e saída da conta não se perdem.
   - O servidor novo só grava se ninguém gravou depois dele. Se outro gravou, ele lê, junta e tenta de novo.
2. Se `public/agente/**` mudou, o GitHub Actions gera um app de PC novo (`app-v3.0.N`).
   - Refaça o `Auryx-Agente.zip` sempre que mudar o `.ps1`.
3. Para quem está com o app aberto, a atualização é automática: o `app.js` leva a própria versão e o app se recarrega sozinho.
4. Para obrigar quem tem o app de PC ou Android antigo a atualizar: **Painel ADM › Sistema › versão mínima**.

**Nunca mudar:**
- o pacote Android `com.auryx.nexavoria`;
- o `appId` do app de PC `com.nexora.app`;
- o endereço que o app de PC abre (`nexora-ujw6.onrender.com`). Se ele mudar, todo mundo que usa o app de PC sai da conta.

---

## 3. Variáveis de ambiente (Render › Environment)

| Variável | Para quê | Obrigatória |
|---|---|---|
| `DATABASE_URL` | Banco PostgreSQL | Sim |
| `BACKUP_KEY` | Senha que criptografa os backups. **Guarde fora do Render** (gerenciador de senhas): sem ela o backup não abre. Sem a variável, o envio por e-mail e Google Drive fica bloqueado e o servidor registra `[CRÍTICO]`; só a cópia dentro do banco continua. | **Sim, em produção** |
| `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN` | Cópia dos backups no Google Drive (gere com `node scripts/google-drive-token.js`) | Opcional |
| `GDRIVE_FOLDER_ID`, `GDRIVE_KEEP` | Pasta no Drive e quantas cópias manter (padrão 14) | Opcional |
| `RESEND_API_KEY`, `MAIL_FROM` | E-mails: confirmação, recuperação de senha e backup por e-mail | Recomendada |
| `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `GEMINI_API_KEY`, `GROQ_API_KEY` | Provedores da Aury (usa o primeiro que funcionar) | Para a Aury |
| `AI_FIRST_MS`, `AI_TOTAL_MS` | Tempo máximo até a 1ª palavra (padrão 20 s) e total (120 s) | Opcional |
| `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Voz em 4G e em redes de empresa ou escola. Escolha um servidor em São Paulo | Recomendada |
| `TURN_SECRET`, `TURN_TTL` | No lugar de usuário e senha fixos: senha temporária por pessoa (coturn com `use-auth-secret`), que vale 12 h por padrão | Opcional |
| `STUN_URLS` | Troca os servidores STUN padrão | Opcional |
| `CALL_MODE` | Tipo de ligação das calls. Hoje só existe `malha` (direto entre as pessoas); `sfu` fica reservado | Opcional |
| `ADMIN_USERS` | ADMs fixos por nome | Opcional |
| `MEM_LIMIT_MB` | Memória do plano do Render, para o alerta de memória (padrão 512) | Opcional |
| `DB_LIMIT_GB` | Tamanho do banco, para o alerta de espaço (Neon grátis = 0,5). Com 95% ocupado, novos arquivos são recusados e as mensagens continuam | Opcional |
| `DB_TIMEOUT_MS` | Prazo de cada consulta ao banco (padrão 60000). Evita que uma conexão travada segure as gravações | Opcional |
| `UPLOAD_MEM_MB` | Memória para arquivos sendo enviados ao mesmo tempo (padrão 96). O resto espera na fila | Opcional |
| `OLD_DATABASE_URL` | Só na troca de banco: com o banco novo vazio, copia contas, mensagens, arquivos e backups do antigo. Depois de conferir, apague a variável | Na troca |
| `YOUTUBE_API_KEY` | Buscar música pelo nome. Sem ela, o player avisa e aceita só links | Opcional |
| `DISCORD_CLIENT_ID` | ID do app no Discord Developer Portal. Liga o botão "Entrar com Discord" | Opcional |
| `DISCORD_CLIENT_SECRET` | Segredo do app no Discord (só no Render, nunca no código) | Opcional |
| `SPOTIFY_CLIENT_ID` | "Conectar minha conta" do Spotify (música inteira para Premium). Sem ela, o player mostra a prévia | Opcional |
| `STEAM_API_KEY` | "Jogando X" | Opcional |

---

## 4. Backup e restauração

**Automático:**
- Uma cópia por dia, às 23:59 de Brasília (se o servidor estiver dormindo, sai cerca de 2 minutos depois que ele acordar), com contas, servidores, pedidos e todas as mensagens.
- Cada cópia é **conferida** depois de gravada: o servidor abre, descompacta e compara o SHA-256. Só então as antigas são apagadas.
- No banco ficam as 3 últimas, mais as cópias "antes de atualização", que ficam 30 dias.
- Cópias externas:
  - **Google Drive:** as antigas vão para a lixeira do Drive, que guarda 30 dias, então nada é apagado de vez;
  - **e-mail do dono**, quando o arquivo tem até 20 MB.
- Se algo falhar, o dono recebe uma notificação e o aviso fica no Histórico do painel.

**Ainda fora do backup:** imagens e vídeos enviados (tabela `nexora_files`).

**Fazer na hora:** Painel ADM › Backups › *Fazer backup agora*. Para guardar uma cópia no seu PC, use *Baixar*.

**Restaurar** (rode no seu PC, com o serviço do Render **suspenso**):

```bash
# 1. só confere o arquivo e mostra o resumo (não muda nada)
BACKUP_KEY="sua-senha" DATABASE_URL="postgres://..." node scripts/restaurar-backup.js nexora-123-manual.axb

# 2. restaura de verdade
BACKUP_KEY="sua-senha" DATABASE_URL="postgres://..." node scripts/restaurar-backup.js nexora-123-manual.axb --confirmar
```

No PowerShell, defina as variáveis com `$env:BACKUP_KEY="..."` e `$env:DATABASE_URL="..."` antes do comando.

O script:
- salva antes uma cópia de segurança do que está no banco (`seguranca-antes-de-restaurar-*.axb`);
- restaura tudo numa transação só e confere o número de mensagens;
- se recusa a rodar se o servidor gravou nos últimos 90 segundos (ele estaria ligado e gravaria por cima).

Depois, retome o serviço no Render.

---

## 5. Saúde do servidor e alertas

**Painel ADM › Visão geral › "Saúde do servidor"** (medida a cada minuto; o banco, só quando está em uso ou com o painel aberto):
- banco respondendo (ms) e última gravação;
- lentidão do servidor (atraso do processamento) e tempo de resposta das páginas;
- memória usada;
- erros recentes;
- avisos da proteção contra scripts (CSP em observação).

**Alertas** (notificação para o dono e aviso na tela dos ADMs):

| Problema | Quando avisa |
|---|---|
| Banco | parou de responder |
| Gravações | 3 falhas seguidas |
| Memória | passou de 85% |
| Lentidão | atraso acima de 500 ms |
| Erros | mais de 30 em 10 minutos |
| Espaço do banco | passou de 85% |

Avisa de novo quando volta ao normal, e no máximo 1 aviso a cada 30 minutos por problema.
Para receber, **deixe as notificações do Auryx ligadas no seu aparelho**. Os logs completos ficam no Render (Logs).

**Proteção contra scripts (CSP):** está em *modo de observação*. Não bloqueia nada, só mostra no painel o que seria bloqueado.
Se o painel ficar sem avisos estranhos por uma ou duas semanas, dá para trocar `content-security-policy-report-only` por `content-security-policy` em `server.js`.

---

**Cota do Neon (plano grátis):** são 100 horas de processamento por mês. Se acabarem, o banco para até virar o mês e o app sai do ar.
O banco dorme depois de 5 minutos sem consulta, então o servidor não pergunta nada a ele quando ninguém está usando.
Acompanhe em console.neon.tech › Usage. Uma mensagem grava só ela mesma; o estado inteiro vai no máximo uma vez por minuto enquanto só houver conversa.

---

## 6. Controle remoto e co-op

- **Quem transmite:**
  - no **app de PC**, o agente já vem embutido (abre e fecha sozinho);
  - no **navegador**, a pessoa baixa o `Auryx-Agente.zip`, abre e digita o código de 6 números.
- **Co-op com controle (Jogador 2, 3, 4):** o PC de quem transmite precisa do driver gratuito **ViGEmBus**
  (github.com/nefarius/ViGEmBus/releases), instalado uma vez.
  - Cada amigo vira um controle de Xbox virtual (XInput).
  - Sem o driver, o controle do amigo vira teclado.
  - O autor não atualiza mais o ViGEmBus, mas ele continua sendo o padrão usado por Sunshine e DS4Windows.
- **Segurança do agente:**
  - só aceita a página do Auryx Nexos;
  - fecha depois de 5 códigos errados;
  - fecha junto com o app de PC;
  - registra tudo em `%LOCALAPPDATA%\AuryxAgente\atividade.log`.
- **Na tela de quem transmite:**
  - nada acontece sem aceitar;
  - "Bloquear pedidos de controle";
  - fim automático depois de 15 minutos sem uso;
  - histórico de quem controlou.

---

## 7. Testes

```bash
cd tests
npm install --legacy-peer-deps   # uma vez
npm test                          # todos (cerca de 10 min)
npm test -- aury                  # só os que têm "aury" no nome
```

- Os testes sobem o `server.js` de verdade contra um **PostgreSQL em memória (PGlite)**, com Google Drive, Gemini e Groq **falsos**. Não usam chave real nem o banco de produção.
- No Windows também testam o Agente Auryx. O teste dos controles virtuais só roda com o ViGEmBus instalado.
- O teste de navegador abre o Chrome (ou Edge) instalado, sem janela. Ele corta e devolve a rede entre as pessoas da call, sem mexer na rede do computador.
- Para comparar com outra versão do projeto: `APPDIR=/pasta/da/outra/versao node tests/protecoes.test.js`.

| Arquivo | O que testa |
|---|---|
| `banco-e-backup.test.js` | Migração das mensagens, sessões, conta suspensa, envio sem duplicar, histórico completo, edição de antigas, limpeza de arquivos, backup (criptografia, Drive, retenção), restauração, banco fora do ar, reinício |
| `modo-arquivo.test.js` | Tudo funcionando sem PostgreSQL |
| `aury-fixadas-pesquisa.test.js` | Troca de provedor travado, Parar, Tentar de novo, fixar com permissões, pesquisa |
| `denuncias-dados-saude.test.js` | Denúncias, Baixar meus dados (LGPD), alertas com o banco fora, cache |
| `controle-mapeamento.test.js` | Controle Xbox/PlayStation do navegador → controle de Xbox |
| `protecoes.test.js` | Códigos e senhas chutados, IPv6, envios em paralelo, avisos depois de sair, toque repetido, conexões por conta, lousa, senha de quem é da equipe |
| `banco-rede.test.js` | Dois servidores no ar, gravação por cima, consumo do banco, banco dormindo, conexão travada, vídeo em pedaços, troca de banco |
| `navegador.test.js` | Calls de verdade entre abas: queda, reconexão, câmera, tela, microfone pausado, servidor reiniciado, música junto, tela parada sem gastar processador, nada acumulado depois de entrar e sair |
| `aviso.test.js` | Aviso da atualização: uma vez por pessoa, sem trocar o de um ADM |
| `agente-seguranca.test.js` | Origem, código errado, fechar com o app |
| `agente-controles.test.js` | Dois controles virtuais ao mesmo tempo, valores, remoção |

---

## 8. Pendências conhecidas

- Backup das imagens e vídeos enviados (`nexora_files`).
- "Excluir minha conta" pelo próprio usuário (LGPD).
- Pagamento com confirmação automática: o Pix por link do Nubank não avisa o servidor. Precisa de um provedor com API, como Mercado Pago, Efí ou Asaas.
- Medir memória e processador do app de PC e do Android nos aparelhos reais.
- Partida real de co-op entre dois PCs (os testes cobrem o agente e o driver, não uma partida inteira).
- Cancelamento da Aury com o Claude de verdade (hoje sem créditos; testado com Gemini e Groq).
- Testar com o YouTube e o Spotify de verdade em dois aparelhos (os testes usam um player simulado, com os atrasos medidos).
- App de Android e de PC nos aparelhos reais depois desta atualização (o site dentro deles é o mesmo que foi testado no Chrome).

---

## 9. Levar o servidor para casa (Linux, 4 GB de memória)

O servidor não depende de nada exclusivo do Render. Medido em 01/01/2027, só o processo do Node, com o banco à parte
(num computador mais rápido que o IdeaPad: conte com 2 a 4 vezes mais processador nele):

| Pessoas no mesmo canal | Memória (Node 20 / 24) | Processador por mensagem |
|---|---|---|
| 32 | 69 / 86 MB | 2 ms |
| 100 | 97 / 92 MB | 2 ms |
| 300 | 123 / 142 MB | 4 ms |

Cabe com folga nos 4 GB, junto com o PostgreSQL. As calls não passam pelo servidor.

1. **Sistema:** Linux de 64 bits sem ambiente gráfico (Debian ou Ubuntu Server), Node 24 e PostgreSQL 17 ou mais novo. Desligue a suspensão ao fechar a tampa (`HandleLidSwitch=ignore` em `/etc/systemd/logind.conf`).
2. **Projeto:** numa pasta como `/opt/auryx`, rode `npm ci --omit=dev` (o `package-lock.json` garante as mesmas versões testadas).
3. **Variáveis:** num arquivo só do dono (`chmod 600 /etc/auryx.env`): as mesmas do Render, mais `NODE_ENV=production`, `HOST=127.0.0.1`, `TRUST_PROXY=1`, `SITE_URL=https://auryxnexos.com.br` e `DB_LIMIT_GB` com o espaço que o banco pode usar.
4. **Ligar sozinho:** `/etc/systemd/system/auryx.service`

   ```ini
   [Unit]
   Description=Auryx Nexos
   After=network-online.target postgresql.service
   Wants=network-online.target

   [Service]
   WorkingDirectory=/opt/auryx
   EnvironmentFile=/etc/auryx.env
   ExecStart=/usr/bin/node server.js
   User=auryx
   Restart=always
   RestartSec=3
   TimeoutStopSec=15
   MemoryMax=1G
   NoNewPrivileges=true
   ProtectSystem=strict
   ProtectHome=true
   PrivateTmp=true

   [Install]
   WantedBy=multi-user.target
   ```

5. **Endereço público:** um túnel (como o Cloudflare Tunnel) evita abrir portas no roteador e não mostra o IP da casa. Com `TRUST_PROXY=1`, nunca deixe a porta do Node aberta para a internet: qualquer um poderia fingir outro endereço e escapar do bloqueio de senha errada. Se usar Caddy ou Nginx no lugar do túnel, faça ele apagar o cabeçalho `cf-connecting-ip` que vier de fora.
6. **Dados:** com o serviço do Render suspenso, ligue o servidor novo com `DATABASE_URL` do banco novo (vazio) e `OLD_DATABASE_URL` do Neon. Ele copia tudo e confere a quantidade de mensagens. Depois apague `OLD_DATABASE_URL`.
7. **Backup fora de casa:** `BACKUP_KEY` e o Google Drive deixam de ser opcionais. Um notebook pode queimar.
8. **TURN:** continua precisando de um endereço público. Use um serviço ou um servidor pequeno alugado em São Paulo.

Antes de trocar o endereço do site, deixe o servidor de casa ligado uma semana com um banco de teste.

---

## VIP por anúncio

A pessoa assiste a um anúncio com recompensa do Google AdSense e ganha horas de VIP. Vem **desligado**. Tudo se configura no app: Painel ADM › Sistema › VIP por anúncio.

1. Abra a conta em `adsense.google.com` (é o AdSense que paga a você; o Google Ads é para quem anuncia). Quem cria a conta e informa CPF, endereço e banco é o dono, direto no Google.
2. No AdSense, adicione o site `auryxnexos.com.br`.
3. No painel, salve o **ID de editor** (`pub-` e 16 números). O `/ads.txt` passa a existir na hora: use ele para confirmar o site no AdSense.
4. Espere a aprovação do site.
5. Em Anúncios › Por bloco de anúncios › Anúncios com recompensa, crie o bloco. O número em `google_ad_slot` é o **ID do bloco**.
6. No painel, preencha o ID do bloco, deixe o modo de teste ligado, ligue e veja um anúncio. Depois desligue o modo de teste.

- Regras em `lib/anuncios.js`: a cada 5 anúncios, 24 horas de VIP; até 5 anúncios por dia e 48 horas acumuladas (o painel muda os três primeiros números). O que já foi visto continua contando no dia seguinte. A Aury responde até 15 mensagens por dia nesse VIP.
- O Google aceita prêmio por uma quantidade de anúncios, desde que ela apareça antes de a pessoa começar. A página já mostra. Não esconda esse número.
- A contagem e os códigos ficam no banco: o servidor pode reiniciar no meio de um anúncio. O histórico de prêmios aparece na ficha da pessoa, no Painel ADM.
- O anúncio abre em `/vip-gratis`, no navegador, também para quem usa os apps de Windows e Android.
- O AdSense não avisa o servidor quando alguém assiste. O código de uso único, o tempo mínimo e o limite diário reduzem abuso, mas não provam a exibição.
- Nunca clique nos próprios anúncios nem peça cliques: o Google suspende a conta. Regras de recompensa: https://support.google.com/adsense/answer/9121589
- A página `/privacidade` é exigida pelo Google. Releia sempre que mudar um serviço externo.

## Música da call

- A fila mora no servidor (`lib/musica.js`). O app só envia pedidos (`music:add`, `music:op`) e recebe o estado pronto, com número de versão. Pedidos simultâneos são aplicados um a um, na ordem de chegada.
- Para tocar no mesmo ponto, o app mede o relógio do servidor (evento `time`) e, no YouTube, faz até 4 ajustes finos por música. No Spotify o ajuste continua em 2,5 s, porque o player dele não permite mais do que isso.
- Pedidos que dependem da faixa atual (pular, pausar, terminou) levam o id dela em `from`. Se a música já mudou, o pedido é ignorado: três pessoas tocando em "próxima" juntas pulam uma vez só.
- YouTube e Spotify são dois motores com a mesma interface (`ytEngine`, `spEngine` no `app.js`). Para outra fonte, crie um motor e aceite a referência em `parse()`.
- Playlists ficam em `server.playlists`: até 15 por servidor, com 60 músicas cada. Entram no backup.

## Transmissão de tela

- `public/midia.js` tem as decisões: ordem dos codecs, atraso do vídeo para quem assiste, quadros por segundo conforme o movimento e camadas para o futuro SFU.
- `lib/ice.js` cuida dos servidores STUN e TURN.
- A tela fala só com a fachada `Rede` (`app.js`). Para usar um SFU, registre outro transporte em `REDES`.

## Jogos próprios

- Ficam em `public/jogos/<id>.js`, com capa em `public/jogos/capas/<id>.svg` e cadastro em `lib/jogos.js`.
- Cada jogo chama `Jogo.registrar({ nome, ajuda, modos, recorde, iniciar(j) })`. O objeto `j` (em `base.js`) cuida de teclas, toque, som, tempo e fim de partida, e desliga tudo sozinho.
- No app eles rodam num quadro isolado, sem acesso à conta. O recorde fica guardado no aparelho da pessoa.
- Pelo painel ADM dá para ocultar, reordenar ou remover um jogo, como qualquer outro.

## Atualização obrigatória

Quando o servidor sobe com uma versão nova, o app aberto trava com "Atualização obrigatória" e se atualiza sozinho (30 s para quem está em call, que volta para a mesma sala). O aviso com as novidades é fixado por `runUpdate()` no `server.js` e aparece uma vez para cada pessoa.

## Entrar com Discord

No Discord Developer Portal, em OAuth2 › Redirects, cadastre os dois endereços do site:
- `https://auryxnexos.com.br/auth/discord/callback`
- `https://nexora-ujw6.onrender.com/auth/discord/callback`

Escopos pedidos: `identify` e `email`. O botão só aparece com as duas variáveis configuradas, e só no navegador (os apps de PC e Android abririam o Discord fora do app). Para usar os apps, quem entrou pelo Discord cria uma senha em "Esqueci a senha".

Se o e-mail já for de uma conta da Auryx, ela é vinculada só quando o e-mail está confirmado dos dois lados. Contas de ADM e Moderador nunca são vinculadas e entram com senha. Com os cadastros fechados, quem não tem conta é avisado.
