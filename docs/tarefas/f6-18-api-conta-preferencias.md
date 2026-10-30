# Tarefa f6-18 — API da conta: perfil, preferências de notificação, recibos e créditos

Executor: Antigravity

Branch: `tarefa/f6-18-api-conta-preferencias`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-18-api-conta-preferencias-relatorio.md`.
Parte de API da gestão de conta pedida pelo usuário (ver `docs/tarefas/f6-17-usabilidade-e-conta.md`, seção 3).
**Não** faça foto de perfil, troca de e-mail nem sessões: são do Sonnet (segurança). Telas: `Conta`, `WebConta`.

## Escopo (módulo `conta` existente)
- `GET /conta` e `PATCH /conta/perfil`: nome, telefone (validação BR), bio curta (até 280). Campos de controle
  (e-mail, perfil, status) nunca editáveis aqui.
- Preferências de notificação por tipo (`TipoNotificacao`) e canal (`PLATAFORMA`, `EMAIL`):
  `GET/PUT /conta/preferencias-notificacao`; padrão = tudo ligado na plataforma e e-mail só para os tipos críticos
  (pagamento, cancelamento, ocorrência, segurança). O `NotificacoesService` passa a respeitar a preferência
  (o envio por e-mail usa o `MailService` existente; tipos de segurança não podem ser desligados).
- Silenciar chat por conversa: `POST/DELETE /solicitacoes/:id/silenciar` (só as partes); conversa silenciada não gera
  notificação `MENSAGEM_RECEBIDA`.
- Organizador: `GET /conta/recibos` (pagamentos com recibo CMB das suas contratações, paginado) e
  `GET /conta/creditos` (saldo e histórico).

## Testes
Integração: preferências respeitadas (tipo desligado não notifica; segurança sempre notifica), silenciar de terceiro → 404,
recibos só do próprio usuário, PATCH com `email`/`perfil` no corpo → 400. Banco `.../eventos_test`.
`npm run build`, `npm test`, `npm run test:integration` passam.
