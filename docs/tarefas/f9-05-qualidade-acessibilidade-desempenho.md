# Tarefa f9-05 — Polimento final: acessibilidade, desempenho e estados vazios

Executor: (definido no despacho)

Branch: `tarefa/f9-05-qualidade` (a partir da `main`, **por último**, depois das f8 e das outras f9)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-05-qualidade-relatorio.md`. **Só `front/`.**

**Acessibilidade (WCAG 2.2 AA)**
- Passe `@axe-core/playwright` nas rotas principais do cliente, do fornecedor, do admin, do Agora e das páginas públicas.
- Não pode sobrar nenhuma violação séria ou crítica.
- Confira contraste nos dois temas, foco visível, rótulos e a ordem do teclado.

**Desempenho**
- Rode o Lighthouse no build de produção (celular) para a home, `/agora`, o cardápio e o convite público.
- Metas: Performance ≥ 90, Acessibilidade ≥ 95, Boas práticas ≥ 95 e SEO ≥ 95.
- O que costuma resolver: `next/image` com tamanhos, fontes com `display: swap`, carregamento sob demanda do que fica abaixo da dobra e redução do JS das páginas públicas.

**Estados vazios, de carregamento e de erro**
- Revise todas as telas novas das f8 e f9: nenhuma lista vazia sem orientação, esqueletos em vez de spinners soltos e mensagens de erro em português claro.

**Relatório**
- Registre as notas do Lighthouse antes e depois de cada página.
- Inclua o resumo do axe.

**Verificação**
- Build e lint.
- `npm run e2e` verde, com os testes do axe incluídos.
