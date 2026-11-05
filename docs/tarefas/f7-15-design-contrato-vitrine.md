# Tarefa f7-15 — Contrato, selos, vitrine pública com dados reais e números vivos

Executor: OpusDesign

Branch: `tarefa/f7-15-design-contrato-vitrine` (a partir da `main` — atualize com `git merge main` quando ela andar)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-15-design-contrato-vitrine-relatorio.md`. **Só `front/`.**
O usuário vai gravar um **vídeo de apresentação** do app: estas telas precisam brilhar. Leia os relatórios f7-04,
f7-08 e f7-11. Não mexa em `app/auth`/`@modal/(.)auth` (Sonnet) nem no admin (Argon).

1. **Contrato**: na contratação, tela "Contrato" elegante (resumo legível: partes, evento, serviço, valores, sinal,
   cancelamento, hash), aceite eletrônico das duas partes com estado de cada um (aceito em … / aguardando), baixar o
   PDF, momento de celebração discreto quando os dois aceitam.
2. **Selos**: "Verificado" e "Responde rápido" com desenho próprio e explicação (tooltip/popup) na busca, loja,
   vitrine, comparador e propostas. No fornecedor: pedir verificação (CNPJ com máscara e validação + aviso das 3 fotos
   descritas) e acompanhar o status.
3. **Vitrine pública**: troque `features/publico/dados.ts` para as rotas `/publico/fornecedores`,
   `/publico/fornecedores/:id`, `/publico/fornecedores/:id/avaliacoes` e `/publico/vitrines` (sitemap); com isso as
   páginas `/fornecedores/[uf]/[cidade]/...` passam a mostrar dados reais e deixam de ser `noindex`. Comentários na
   loja pública.
4. **Números vivos** na página inicial pública (`GET /publico/estatisticas`): fornecedores, cidades, categorias,
   eventos realizados, com contagem animada ao entrar na tela (reduced-motion: valor final direto).

Skills: `frontend-design:frontend-design`, `design-superpowers:creative`, as de motion; no fim `vectorlab-ux-skills:ux-audit`.
Verificação: build e lint; navegador 375 e 1280, claro e escuro; capturas em `docs/design/capturas/f7-15/`.
