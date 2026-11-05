# Relatório f7-16-front-admin-moderacao
Branch: tarefa/f7-16-front-admin-moderacao
Status: concluído

## Feito
- Fila de moderação em `/admin/denuncias` e `/admin/fila` com conteúdo da avaliação/mensagem/perfil denunciado, motivo, quem denunciou (cruzando dados da fila/usuários e `denuncianteId`), contadores por status e tipo, filtros navegáveis sem recarregar a página e estados vazios → `front/src/app/admin/denuncias/page.tsx`, `front/src/app/admin/fila/page.tsx`, `front/src/app/admin/page.tsx`, `front/src/components/ui/blocos.tsx`
- Ações de moderação **Ocultar / Manter / Advertir** (e **Suspender fornecedor** para perfis) em popup modal (`<Folha>`) acessível por teclado, com explicação de confirmação, campo obrigatório de motivo e atualização sem full reload → `front/src/features/admin/form-decisao.tsx`, `front/src/features/admin/actions.ts`
- Verificação de fornecedores em `/admin/fornecedores` e `/admin/fila` com lista de pedidos pendentes (CNPJ formatado, razão social, telefone, comprovante, dados da loja e galeria de fotos do portfólio), ação **Verificar** em popup de confirmação (`POST /admin/fornecedores/:id/verificar` e `POST /admin/verificacoes/:id/decidir`) e seção de histórico de verificações → `front/src/features/admin/painel-verificacao.tsx`, `front/src/features/verificacao/form-decisao.tsx`, `front/src/features/verificacao/actions.ts`, `front/src/app/admin/fornecedores/page.tsx`, `front/src/types/dominio.ts`, `front/src/lib/formatar.ts`
- Teste E2E cobrindo a ocultação de uma avaliação denunciada pelo admin e responsividade/acessibilidade em 375 px e 1280 px → `e2e/testes/moderacao-admin.spec.ts`

## Verificação
- build: ok (`npm run build` em `front/`)
- lint: ok (`npm run lint` em `front/`)
- extras: `npx playwright test testes/moderacao-admin.spec.ts --list` → 4 testes listados e validados (`desktop-1280` e `celular-375`)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
