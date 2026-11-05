# Relatório f7-18-front-selects
Branch: tarefa/f7-18-front-selects
Status: concluído

## Feito
- Componente `Selecao` (`front/src/components/ui/selecao.tsx`) no visual do Combina:
  - Modo lista (`combobox` + `listbox` ARIA): botão em pílula com seta animada, ícone opcional por opção, lista suspensa em material de vidro (`vidro-espesso vidro-pop`) com entrada curta via Motion (`prefers-reduced-motion` respeitado) no computador e folha inferior (`<Folha>`) no celular (`< 768 px`).
  - Modo controle segmentado (`radiogroup` + `radio` ARIA): pílulas lado a lado com destaque na cor primária do Combina para escolhas de 2–3 opções curtas.
  - Teclado completo (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `Enter`, `Space`, `Escape`, busca por inicial/typeahead), foco visível e `<input type="hidden" data-rascunho="1">` integrado a Server Actions e rascunhos (`front/src/lib/rascunho.ts`).
- Substituição de todos os `<select>` do front (`0` ocorrências restantes em `front/src`) e integração em `Seletor` (`front/src/components/ui/form-acao.tsx`).
- Telas trocadas:
  - `/auth/cadastro` e `@modal/(.)auth/cadastro`: campo **Perfil** (controle segmentado Organizador / Fornecedor) → `front/src/features/auth/formularios.tsx`
  - `/organizador/marketplace`: filtro **Categoria** → `front/src/app/organizador/marketplace/page.tsx`
  - `/organizador/favoritos`: filtro **Filtrar por evento** → `front/src/app/organizador/favoritos/page.tsx`
  - `/organizador/eventos/novo` e `/organizador/eventos/[id]/editar`: **Tipo de evento** → `front/src/features/eventos/assistente-evento.tsx`
  - `/organizador/eventos/[id]/tarefas` e `[tarefaId]`: **Responsável** (lista) e **Situação** (controle segmentado) → `front/src/features/tarefas/formularios.tsx`
  - `/organizador/eventos/[id]/orcamento` e `gastos/[gastoId]`: **Categoria** → `front/src/features/orcamento/formularios.tsx`
  - `/organizador/marketplace/[id]` e `/fornecedores/loja/[id]`: **Evento**, **Pacote** e **Serviço** no pedido de orçamento, e **Motivo** em denunciar → `front/src/features/solicitacoes/form-solicitacao.tsx`, `front/src/features/denuncias/botao-denunciar.tsx`
  - `/ocorrencias`: **O que aconteceu?** → `front/src/features/ocorrencias/formularios.tsx`
  - `/fornecedor/servicos/novo` e `[id]`: **Categoria** → `front/src/features/fornecedores/formularios.tsx`
  - `/fornecedor/portfolio`: **Tipo de evento (opcional)** → `front/src/features/portfolio/form-descricao.tsx`
  - `/admin/auditoria`: filtro **Ação** → `front/src/app/admin/auditoria/page.tsx`
- Ajuste dos seletores nos testes E2E onde o papel mudou de `<select>` para `radiogroup`/`combobox` → `e2e/testes/acesso.spec.ts`, `e2e/testes/fluxo.spec.ts`, `e2e/testes/moderacao-admin.spec.ts`

## Verificação
- build: ok (`npm run build` em `front/`)
- lint: ok (`npm run lint` em `front/`)
- extras:
  - `grep -rn "<select" front/src` → 0 ocorrências
  - Verificação em navegador Chromium (Playwright) em 375 px e 1280 px, temas claro e escuro → todos os cenários passando (controle segmentado, listbox em vidro no desktop, folha inferior no celular, teclado e filtros)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
