# Tarefa f9-06 — Auditoria de usabilidade de todas as telas

Executor: o primeiro Antigravity livre

Branch: `tarefa/f9-06-auditoria-usabilidade` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. **Não altere código do app.** Entregue:
- o relatório `docs/tarefas/f9-06-auditoria-usabilidade-relatorio.md`;
- os prints em `docs/auditoria/`, em PNG comprimido, até 300 KB cada.

## Como fazer

1. Escreva um script Playwright em `e2e/auditoria/` que entra com as contas do seed e percorre **todas** as rotas de cada perfil: visitante, organizador, fornecedor e admin.
2. Tire print de cada tela em 375 e 1280 px, nos temas claro e escuro.
3. Avalie cada tela pelas 10 heurísticas de Nielsen e anote também:
   - alvos de toque menores que 44 px;
   - textos confusos;
   - becos sem saída;
   - passos demais;
   - inconsistências entre telas parecidas;
   - controles nativos que escaparam do design.

## Relatório

- Uma tabela com: tela, problema, heurística, gravidade (1–4), sugestão e print.
- Ordene pela gravidade.
- No fim, proponha de 3 a 6 tarefas de correção agrupadas, já no formato `docs/tarefas/<id>.md`. Use as ideias U2–U10 de `docs/ideias-brainstorm.md` quando couberem.

## Verificação

O script roda com `npx playwright test auditoria` contra a stack de e2e (`npm run stack:subir`).
