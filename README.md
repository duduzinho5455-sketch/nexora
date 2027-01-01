# Auryx Nexos

Comunidade com chat, servidores, convites, voz, câmera e transmissão de tela.

Como publicar, configurar, fazer backup, testar e levar o servidor para casa: **[docs/OPERACAO.md](docs/OPERACAO.md)**.

## No Render

O site roda no Render, e os dados ficam num **PostgreSQL** de fora (hoje o Neon, em São Paulo). Contas, servidores e
mensagens não somem quando o Render reinicia o app.

- Já conectado: cada envio para o GitHub faz o Render publicar a versão nova sozinho.
- Do zero: crie um banco PostgreSQL, depois no Render **New + → Blueprint** → escolha este repositório e preencha `DATABASE_URL`.

Observações do plano gratuito:
- O app "dorme" depois de 15 min sem uso; o primeiro acesso demora uns 30–60 s.
- O Neon grátis tem 100 horas de processamento por mês. O servidor deixa o banco dormir quando ninguém usa.
- O Render usa HTTPS, então microfone, câmera e tela funcionam.

## No seu PC

1. Instale o **Node.js 20 ou mais novo** (https://nodejs.org).
2. Dê dois cliques em `INICIAR.bat` e abra `http://localhost:3000`.
   Sem `DATABASE_URL`, os dados ficam em `data/nexora.json`.

## Sem servidor (modo local)

Abrir o `public/index.html` direto ativa o **modo local**: tudo fica salvo só no navegador.

## Variáveis
| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Endereço do PostgreSQL |
| `PORT` | Porta (o Render preenche sozinho) |
| `DATA_DIR` | Pasta do `nexora.json` quando não há PostgreSQL |
| `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Servidor TURN, para voz entre redes restritas (4G, empresas) |
| `STEAM_API_KEY` | "Jogando agora" automático pela Steam (chave grátis em https://steamcommunity.com/dev/apikey) |
| `ADMIN_USERS` | Nomes de usuário dos ADMs, separados por vírgula (ex.: `laura,pedro`). **Crie a conta antes** de pôr o nome aqui. |
| `RESEND_API_KEY` | Chave do Resend (resend.com) para enviar os códigos de verificação e de "esqueci a senha" |
| `MAIL_FROM` | Remetente dos e-mails (ex.: `Auryx Nexos <nao-responda@seudominio.com>`). Sem domínio próprio, use o padrão do Resend |

## Planos Premium e pagamentos Pix
- **VIP R$ 5,99 · Pro R$ 14,99 · Max R$ 34,99** por 30 dias (links de cobrança do Nubank no `server.js`, em `PLANS`).
- Fluxo: usuário escolhe o plano → paga pelo link Pix → envia o comprovante → abre um atendimento privado com os ADMs.
- O plano **só é liberado quando um ADM aprova** no Painel ADM (botão vermelho na barra da esquerda), depois de conferir o extrato.
- Comprovantes ficam privados: só o dono e os ADMs conseguem abrir.
- Toda aprovação, recusa (com motivo), plano dado ou revogado fica no **Histórico** com o nome do ADM.

## Amigos e mensagens privadas
Na tela **Início**: **Amigos** (Online / Todos / Pendentes / Adicionar amigo) e **Mensagens diretas**.
Dá para conversar no privado com amigos ou com quem está no mesmo servidor.

## Controle remoto e co-op
1. Quem transmite baixa o **Agente Auryx** em Configurações › Controle remoto, abre o `Auryx-Agente.bat`
   e digita o código de 6 números na Auryx Nexos. No app de PC ele já vem embutido.
2. Quem assiste clica em 🎮 **Pedir controle** na transmissão.
3. Quem transmite escolhe **Co-op** (só teclado/controle) ou **Controle total** (mouse e teclado).
4. Fechar a janela do agente corta o controle na hora.

O controle (gamepad) de quem joga vira um controle de Xbox virtual no PC de quem transmite. Para isso o PC precisa do
driver gratuito ViGEmBus, que o app de PC instala pelo botão **Ativar controles**. Sem o driver, só o teclado funciona.
