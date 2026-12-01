# Correções da f9-07 — integrar a navegação estilo iFood com a main atual

Executor: Opus3 · Branch: `tarefa/f9-07-navegacao-ifood` (a mesma)

A `main` já tem: o Combina Agora completo (f8-01 a f8-08), a busca global (f9-03), o admin do Agora (f9-04), os cupons e a fidelidade (f9-02), os convidados (f9-01) e as respostas rápidas (f9-08).

1. Rode `git merge main`.
   - Conflitos em `painel/page.tsx`, `layout/navegacao.tsx`, `layout/pagina.tsx` e `busca/busca-global.tsx`. Mantenha a sua navegação nova e preserve o que as outras tarefas acrescentaram:
     - entradas de menu do Agora, do admin do Agora, de convidados e de cupons;
     - a busca global da f9-03.
2. Integração:
   - **Sacola única:** o cardápio do Agora (f8-04) passa a usar `adicionarNaSacola`, `FolhaItem` e `AcaoPrincipalFixa`. Troque o carrinho por fornecedor em sessionStorage pela sacola única, mantendo o campo de cupom da f9-02 na sacola.
   - **Remova** `prefetchAgora` e `lib/rotas-agora.ts`: as rotas existem agora. Também mude `AGORA_PRONTO` para `true` em `features/busca/comandos.ts`, troque o ícone dela para `raio` e ajuste o link do item do Agora para a rota real do cardápio.
   - **"Cupons" no Perfil:** aponte para a rota da f9-02.
3. Verificação:
   - Front: build e lint.
   - E2E: `navegacao-inferior`, `navegacao`, `agora`, `fluxo` e `aparencia`, em 375 e 1280 px.
   - **Rode numa stack de e2e só sua:** use outro nome de projeto (`-p combina-e2e-opus3`) e outras portas, para não derrubar a stack de outro worker.
   - Rode só esses testes.
4. Responda: CONCLUÍDO f9-07-correcoes.
