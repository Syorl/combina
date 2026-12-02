# f11-09 — Verificação final (e2e) — BLOQUEADO

Branch: `tarefa/f11-09-e2e-final` (= `origin/main` em 8c85e08). Nenhuma correção de código.

## Tentativa 1 (manhã)
- 1ª rodada não carregou os specs: `Cannot find module '@axe-core/playwright'` (node_modules velho; `npm ci` resolveu).
- 2ª rodada: 1 teste passou e a memória livre caiu para ~1,27 GB (limite era 1,5 GB) → parada.

## Tentativa 2 (02/12, 10h09–10h17)
- Stack `combina-e2e-opusdesign` subiu saudável com 3,3 GB livres (2,4 GB com ela no ar).
- Rodada completa (132 testes, `--workers=1`, headless) interrompida no teste 43 com 886 MB livres (limite 1 GB).
- Com a stack derrubada e o Chromium fechado, a memória continuou em ~843 MB: o consumo vem de fora do e2e.

## Contagem
| Rodada | Passou | Falhou | Não rodou |
|---|---|---|---|
| Antes (tentativa 2, interrompida) | 41 | 2 | 89 |
| Depois | — (não houve nova rodada por falta de memória) | | |

Falhas vistas (só desktop-1280; ainda não diagnosticadas, artefatos em `e2e/test-results/`):
1. `agora-galera.spec.ts:4` — link da galera, votação e divisão da conta (17,4 s).
2. `legal.spec.ts:24` — aviso de cookies informativo, dispensável e lembrado no aparelho (10,9 s).

Capturas do vídeo: puladas (pedido do coordenador).

## Para retomar
Liberar memória de fato (ver no Gerenciador de Tarefas o que está acima de ~1 GB), então
`cd e2e && npm run stack:subir && npx playwright test --workers=1`, ou só os dois specs acima.
