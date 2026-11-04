# Tarefa f7-05 — Testes de ponta a ponta (Playwright) e CI no GitHub

Executor: Sonnet

Branch: `tarefa/f7-05-e2e-ci` (depois da f6-27)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-05-e2e-ci-relatorio.md`.

- Playwright (versão fixada) em `e2e/` na raiz, contra o stack do compose com banco de teste e carga própria
  (nunca a carga de demo do usuário). Fluxos: cadastro/login/sair; organizador cria evento → busca por cidade/bairro →
  pede orçamento; fornecedor envia proposta; organizador aceita e paga o sinal (simulado); chat em tempo real entre
  as duas contas; avaliar; conta (modo escuro, dispositivos conectados); popup de localização; carrosséis; conversas.
  Em 375 e 1280 px. Seletores por papel/rótulo (acessíveis), sem `waitForTimeout`.
- GitHub Actions (`.github/workflows/ci.yml`): API (build, unit, integração com Postgres de serviço), front (build,
  lint) e e2e (compose). Cache de npm, sem segredos reais (variáveis de teste geradas no job),
  `permissions: contents: read`, actions fixadas por SHA.
- Selo do CI no README.

Verificação: tudo verde localmente; descreva no relatório como rodar (`npm run e2e`).
