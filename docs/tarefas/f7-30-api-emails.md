# Tarefa f7-30 — E-mails bonitos e úteis (HTML) com pré-visualização local

Executor: Antigravity

Branch: `tarefa/f7-30-api-emails` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-30-api-emails-relatorio.md`.
Hoje os e-mails (SMTP genérico, fase 5) são simples. Para a apresentação, queremos e-mails no visual do Combina.

- Modelos HTML responsivos (tabelas inline, compatíveis com Gmail/Outlook) + versão texto, com logo, cores do Combina,
  botão de ação e rodapé (por que recebeu, link para preferências). Sem imagens externas além do logo servido pelo app.
- Eventos: boas-vindas, confirmar e-mail, redefinir senha, troca de e-mail, nova proposta, proposta aceita, sinal
  confirmado (recibo), lembrete do saldo, lembrete do evento (7 dias e 1 dia), avaliar depois do evento, nova
  mensagem (resumo agrupado, no máx. 1 a cada 15 min por conversa e respeitando silenciada), comunicado do admin.
  Respeite as preferências de notificação (canal e-mail).
- Escape de todo dado vindo de usuário (nome, mensagem) — nada de HTML injetado. Links só relativos ao `SITE_URL`.
- Desenvolvimento: serviço **Mailpit** no `docker-compose.yml` (perfil `dev`, porta 8025 só em localhost) para ver os
  e-mails; registre no relatório para o Sonnet revisar o compose. `GET /dev/emails/:modelo` (só fora de produção)
  renderiza um modelo com dados de exemplo.

Testes: unitários de cada modelo (renderiza, escapa HTML, tem versão texto), integração do agrupamento de mensagens.
Banco de teste `.../eventos_test_f703`. build/test/test:integration passam.
