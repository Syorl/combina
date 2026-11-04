# Tarefa f7-06 — Comparador de propostas, páginas públicas para o Google e animações de listas

Executor: OpusDesign

Branch: `tarefa/f7-06-design-comparador-seo`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-06-design-comparador-seo-relatorio.md`. **Só `front/`.**
O Sonnet está em `/conversas` e na barra de abas (f6-27): não mexa nessas telas nem em
`components/layout/navegacao.tsx`. Antes de começar, leia `docs/design/combina/README.md` e os relatórios f6-22,
f6-24 e f6-26 (tokens, vidro, Motion).

## 1. Comparador de propostas
No evento, "Comparar propostas" (2 a 4 lado a lado): fornecedor (logo, nota, selos), valor total, sinal, o que inclui,
validade, distância, prazo de resposta; destaque do menor preço e da melhor nota; aceitar direto dali. No celular,
cartões deslizáveis com a coluna de critérios fixa.

## 2. Páginas públicas (SEO)
Rotas públicas renderizadas no servidor: `/fornecedores/[uf]/[cidade]` e `/fornecedores/[uf]/[cidade]/[categoria]`
(e com bairro quando houver), listando fornecedores aprovados com nota; loja pública. `generateMetadata` (título,
descrição, Open Graph), dados estruturados JSON-LD (`LocalBusiness`, `AggregateRating`), `sitemap.ts`, `robots.ts`,
links canônicos. Use a API pública que já existir; se faltar rota pública, registre em "Dúvidas" (não mexa na API).

## 3. Pendências da f6-26
Entrada em cascata e reordenação/remoção animadas (Motion `layout` + `AnimatePresence`) em favoritos, checklist,
notificações e propostas — extraia só a parte interativa em componentes cliente pequenos, mantendo a renderização
no servidor.

Use as skills `frontend-design:frontend-design`, as de motion e, no fim, `vectorlab-ux-skills:ux-audit`.
Verificação: build e lint; navegador em 375 e 1280 px, claro e escuro; Lighthouse de SEO e acessibilidade das
páginas públicas no relatório.
