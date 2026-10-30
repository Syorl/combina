# Tarefa f4-02 — Chat em tempo real por solicitação (API + front)

Executor: Sonnet

Branch: `tarefa/f4-02-chat-tempo-real`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f4-02-chat-tempo-real-relatorio.md`.
Leia `docs/especificacao.md` (decisão 8). O Antigravity está fazendo orçamento/tarefas/agenda em paralelo noutra
branch: mexa no `schema.prisma` só adicionando no fim do arquivo, para o conflito ser trivial.

## Regras
- Uma conversa por solicitação, entre o organizador dono do evento e o fornecedor destinatário. Ninguém mais lê
  ou escreve (404 em HTTP; recusa silenciosa/erro genérico no socket).
- Escrita permitida enquanto a solicitação existir e o evento não estiver CANCELADO; depois, só leitura.
- Mensagem: texto 1–2000 caracteres, sem HTML (renderizar como texto puro no front). Guardar autor, data, lidaEm.
- Limite de envio por usuário (ex.: 20 mensagens/min) para evitar flood.
- Nova mensagem gera notificação para a outra parte **só se ela não estiver conectada naquela conversa**, e no máximo
  uma notificação não lida de chat por conversa (use o `NotificacoesService`; adicione o tipo `MENSAGEM_RECEBIDA`).

## API
- Migration nova com `Mensagem` (`mensagens`): solicitacaoId, autorId, texto, criadoEm, lidaEm; índice em
  (solicitacaoId, criadoEm).
- HTTP: `GET /solicitacoes/:id/mensagens` (paginado por cursor, mais antigas primeiro na página), `POST` como
  alternativa sem socket, `POST /solicitacoes/:id/mensagens/lidas`.
- WebSocket (gateway Nest; escolha socket.io ou ws e justifique no relatório): autenticação no handshake,
  entrar numa sala por solicitação só após checar acesso, eventos de nova mensagem.

## Autenticação do socket (obrigatório)
O JWT continua **fora do navegador**. Desenhe um ticket curto: Server Action pede à API um ticket de uso único
(ex.: 60 s, guardado com hash, ligado ao usuário), o navegador conecta no socket com ele. Origem do socket restrita
a `FRONT_URL`. Documente no relatório como isso funciona atrás do proxy de produção (`infra/`) e o que o compose
precisa expor. Nada de `NEXT_PUBLIC_` com segredo.

## Front
Na página da solicitação e da contratação (dos dois lados): painel de conversa com histórico, envio, mensagens
chegando na hora, reconexão automática, indicação de "não lida", acessível (região `aria-live` para novas mensagens).

## Verificação
- `api/`: build, `npm test`, `npm run test:integration` (inclua testes do ticket: expirado, reutilizado, de outro
  usuário; e de acesso à conversa por terceiro).
- `front/`: build e lint.
- `docker compose up --build -d` healthy; dois navegadores (organizador e fornecedor) trocando mensagens em tempo real.
- Override local não commitado se precisar de portas/sub-rede alternativas.

## Fora do escopo
Anexos, mensagens em grupo, chat com a equipe do evento.
