# Tarefa f7-03 — Painéis com métricas (fornecedor e admin) e indicação

Executor: Antigravity

Branch: `tarefa/f7-03-paineis-indicacao` (a partir da `main`; roda em paralelo com f7-01 e f7-02)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-03-paineis-indicacao-relatorio.md`.

- Visitas à loja: tabela agregada por dia (`visitas_loja`: perfilFornecedorId, dia, total), incrementada sem guardar
  quem visitou (sem IP, sem usuário); ignorar o próprio dono.
- `GET /fornecedores/me/metricas?periodo=30d|90d|12m`: visitas, pedidos recebidos, taxa e tempo médio de resposta,
  propostas aceitas, faturamento (Decimal), nota média, séries por dia/mês.
- `GET /admin/metricas` (só ADMIN): usuários novos, fornecedores ativos/pendentes, pedidos, contratações, valor em
  custódia, ocorrências abertas, denúncias pendentes, por período, e top categorias/cidades.
- Indicação: código por usuário (`GET /conta/indicacao`), cadastro com `codigoIndicacao` opcional; quando o indicado
  fecha a primeira contratação, os dois ganham crédito (use o crédito existente, valor por configuração, padrão
  R$ 50), uma vez por indicado, sem autoindicação. Lista "suas indicações" (nome mascarado).

Testes de integração para métricas (números conferidos com dados montados), admin-only, indicação (uma vez,
sem autoindicação). build/test/test:integration passam.

## Paralelo
Outras tarefas da API rodam ao mesmo tempo em outras worktrees. No `schema.prisma` só acrescente modelos/campos **no fim** do arquivo (ou no fim do modelo), migration com timestamp próprio, e não altere módulos que a sua tarefa não cita. Banco de teste exclusivo: `.../eventos_test_f703`.
