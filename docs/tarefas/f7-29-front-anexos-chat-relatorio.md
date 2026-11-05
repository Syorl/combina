# Relatório f7-29-front-anexos-chat
Branch: tarefa/f7-29-front-anexos-chat
Status: concluído

## Feito
- Tipos de anexos e suporte na mensagem de chat → `front/src/types/dominio.ts`, `front/src/features/chat/util-anexos.ts`
- Ícone de clipe no padrão Feather/Lucide do Combina → `front/src/components/ui/icones.tsx`
- Botão de clipe (`BotaoArquivo`), suporte a arrastar-soltar, validação (fotos até 8 MB, PDFs até 10 MB, máx 4), prévia com remoção e barra de progresso de upload via XHR → `front/src/features/chat/painel-conversa.tsx`, `previa-envio.tsx`, `envio-anexos.ts`
- Exibição de grade de fotos com miniatura e abertura em visualizador modal acessível (`<dialog>`, teclado, contador) → `front/src/features/chat/grade-anexos.tsx`, `visualizador-foto.tsx`
- Exibição de PDFs como cartão para download com nome e tamanho legível → `front/src/features/chat/grade-anexos.tsx`
- Rotas BFF para upload seguro (`/bff/conversas/:id/mensagens`) e download/miniatura (`/bff/conversas/:id/anexos/:anexoId[/miniatura]`) sem expor token → `front/src/app/bff/conversas/...`
- Merge da API `tarefa/f7-27-api-anexos-chat` e teste e2e com envio de foto e PDF e verificação do outro lado → `e2e/testes/conversas.spec.ts`

## Verificação
- build: ok (`npm run build` em `front/` e em `api/`)
- testes: 331 unitários passando, 15 de integração de anexos passando, 4 testes e2e de conversas passando
- extras: `npx playwright test testes/conversas.spec.ts` → 4/4 passando (desktop e celular)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
