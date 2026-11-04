# Tarefa f7-02 — Notificações push (Web Push) e lembretes

Executor: Antigravity

Branch: `tarefa/f7-02-notificacoes-push` (a partir da `main`; roda em paralelo com f7-01 e f7-03)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-02-notificacoes-push-relatorio.md`.

- Biblioteca `web-push` (versão fixada). Chaves VAPID por variável (`VAPID_PUBLICA`, `VAPID_PRIVADA`, `VAPID_ASSUNTO`);
  sem chaves → push desligado sem quebrar. Registre no relatório o que precisa ir para `.env.example`/compose
  (quem mexe no compose é o Sonnet).
- Tabela `inscricoes_push` (usuarioId, endpoint único, p256dh, auth, userAgent curto, criadoEm). `POST/DELETE
  /notificacoes/push/inscricao`, `GET /notificacoes/push/chave-publica`. Resposta 404/410 do serviço de push →
  apaga a inscrição.
- Envie push nos mesmos eventos que já geram notificação interna (nova proposta, mensagem — respeitando conversa
  silenciada —, sinal confirmado, prazo do saldo, ocorrência), respeitando as preferências de notificação da conta
  (adicione o canal "push" nelas). Conteúdo curto, sem dados sensíveis, com URL relativa do app.
- Lembretes por cron: evento em 7 dias e em 1 dia; saldo vencendo em 3 dias; avaliar após o evento. Idempotente
  (não repetir o mesmo lembrete).

Testes com envio falso: preferências respeitadas, conversa silenciada não recebe push de mensagem, 410 remove a
inscrição, lembrete não duplica. build/test/test:integration passam.

## Paralelo
Outras tarefas da API rodam ao mesmo tempo em outras worktrees. No `schema.prisma` só acrescente modelos/campos **no fim** do arquivo (ou no fim do modelo), migration com timestamp próprio, e não altere módulos que a sua tarefa não cita. Banco de teste exclusivo: `.../eventos_test_f702`.
