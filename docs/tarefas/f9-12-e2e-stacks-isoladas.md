# Tarefa f9-12 — Stacks de e2e isoladas por worker

Executor: Sonnet · Branch: `tarefa/f9-12-e2e-stacks-isoladas` (a partir da `main`) · Só `e2e/` e scripts.

Hoje toda stack de e2e usa o mesmo nome de projeto (`combina-e2e`) e as mesmas portas (3300 e 4300). Quando dois workers rodam ao mesmo tempo, um derruba o do outro e troca a carga do banco no meio dos testes.

- Os scripts `stack:subir` / `stack:descer` e o `playwright.config` passam a ler:
  - `E2E_PROJETO`: o padrão vem do nome da pasta da worktree, convertido em slug;
  - `E2E_PORTA_FRONT` e `E2E_PORTA_API`: o padrão é derivado do projeto, por hash, entre 3300–3399 e 4300–4399, sem colisão com o padrão atual.
- O `docker-compose.e2e.yml` usa essas variáveis.
- `npm run e2e` mostra no começo qual projeto e quais portas está usando.
- Documente no `e2e/README` (ou crie) e no `AGENTS.md`, na seção de e2e: cada worker usa a própria stack.
- Verificação: subir duas stacks com nomes diferentes ao mesmo tempo, rodar um teste curto em cada, e as duas passarem. Depois, descer as duas.

Responda: CONCLUÍDO f9-12.
