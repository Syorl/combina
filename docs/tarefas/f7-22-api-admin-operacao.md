# Tarefa f7-22 — API do admin: atenção, financeiro, contratações e relatórios

Executor: Antigravity

Branch: `tarefa/f7-22-api-admin-operacao` (a partir da `main`; roda em paralelo com a f7-23)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-22-api-admin-operacao-relatorio.md`.
Base: itens 1, 2, 3 e 11 de `docs/admin-levantamento.md`. Tudo só ADMIN (`PerfisGuard`), paginado, sem N+1, valores
em Decimal; sem taxa da plataforma por enquanto.

1. `GET /admin/atencao`: itens com tipo, prioridade (alta/média/baixa), prazo, link relativo e contadores por tipo
   (fornecedor aguardando > 48 h, verificação, denúncia, ocorrência, sinal/saldo vencido, evento em 48 h com pendência,
   repasse a liberar hoje).
2. `GET /admin/financeiro/resumo?periodo=` (em custódia, a liberar, liberado, reembolsado, créditos emitidos/usados,
   multas) + séries; `GET /admin/financeiro/movimentos?tipo=&status=&periodo=` (extrato por contratação).
3. `GET /admin/contratacoes?status=&risco=&periodo=&busca=` com sinais de risco calculados e
   `GET /admin/eventos/agenda?de=&ate=` (eventos com contratação ativa no período).
4. Relatórios CSV: `GET /admin/relatorios/{contratacoes|financeiro|usuarios|fornecedores}.csv?periodo=` (cabeçalhos em
   português, separador `;`, UTF-8 com BOM, sem dados sensíveis desnecessários — sem senha/hash/token/IP), auditado.
5. `seed:demo`: garanta dados que alimentem tudo isso (alguns vencidos, repasses a liberar, eventos na semana).

## Paralelo
No `schema.prisma` só acrescente no fim; migration com timestamp próprio; não mexa em módulos da f7-23
(usuários 360, qualidade, configurações, comunicados, catálogo, LGPD, saúde). Banco de teste `.../eventos_test`.

## Testes
Integração: só admin (403 para outros), números conferidos com dados montados, CSV com BOM e cabeçalhos, sem campos
sensíveis. build/test/test:integration passam.
