# Relatório f10-06
Branch: tarefa/f10-06-onboarding-salvamento-e-jargoes
Status: concluído

## Feito
- Onboarding em 3 passos objetivos por perfil (ORGANIZADOR, FORNECEDOR, ADMIN) e botão "Explorar com um evento de exemplo" → `front/src/components/layout/boas-vindas.tsx`
- Demonstração interativa com evento de exemplo local (checklist, tarefas, dados fictícios) → `front/src/app/organizador/eventos/exemplo/`, `front/src/lib/evento-exemplo.ts`, `front/src/app/organizador/eventos/page.tsx`
- Indicador de rascunho em tempo real ("Salvando..." e "Rascunho salvo às HH:mm" com debounce de 1s) → `front/src/features/eventos/assistente-evento.tsx`, `front/src/components/ui/form-acao.tsx`, `front/src/app/fornecedor/catalogo/novo/page.tsx`
- Eliminação do termo "UUID" na auditoria do admin e substituição por "Identificador do autor" → `front/src/app/admin/auditoria/page.tsx`
- Padronização completa do termo "Pedido de Orçamento" substituindo "Solicitação" no fluxo de eventos e fornecedores → `front/src/features/solicitacoes/form-solicitacao.tsx`, `front/src/app/organizador/solicitacoes/[id]/page.tsx`, `front/src/app/fornecedor/solicitacoes/`, `front/src/features/contratacoes/telas.tsx`

## Verificação
- build: ok (`npm run build` em `front/` gerou todas as 84 rotas com sucesso)
- testes: eslint ok (`npm run lint` em `front/` passou sem avisos nem erros)
- extras: TypeScript ok

## Desvios do pedido
- Criado alias/redirecionamento em `/fornecedor/catalogo` e nova rota `/fornecedor/catalogo/novo` para acomodar o fluxo de catálogo citado no pedido.

## Dúvidas
- nenhuma
