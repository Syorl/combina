# Tarefa f7-11 — API: aceite dos termos e estatísticas públicas

Executor: Antigravity

Branch: `tarefa/f7-11-api-aceite-estatisticas` (a partir da `main`; roda em paralelo com f7-04 e f7-08)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-11-api-aceite-estatisticas-relatorio.md`.
Pedidos vindos dos relatórios da f7-09 (Sonnet) e f7-07 (OpusDesign).

- **Aceite dos termos**: `CadastroDto` ganha `aceiteTermosVersao` (string curta, obrigatória, ex.: "1.0"); a API guarda
  `aceiteTermosVersao` e `aceiteTermosEm` no usuário e recusa o cadastro sem aceite (400). `GET /conta` devolve os dois.
  Constante `VERSAO_TERMOS_ATUAL` na API; se o usuário aceitou versão antiga, `GET /conta` indica `precisaAceitarTermos`
  e `POST /conta/aceitar-termos` registra a nova. (O DTO de cadastro é da área do Claude: altere só esse campo, sem
  mexer em validação de senha/e-mail.)
- **Estatísticas públicas**: `GET /publico/estatisticas` sem login, com cache de 10 min: total de fornecedores
  aprovados, cidades atendidas, categorias, eventos realizados (contratações concluídas) — só agregados, nunca dados
  individuais. Throttle 30/min.

## Paralelo
No `schema.prisma` só acrescente no fim do modelo/arquivo; migration com timestamp próprio. Banco de teste exclusivo:
`.../eventos_test_f703`.

## Testes
Integração: cadastro sem aceite → 400, com aceite grava versão e data, versão antiga → `precisaAceitarTermos`,
aceitar-termos atualiza; estatísticas sem login e só agregados. build/test/test:integration passam.
