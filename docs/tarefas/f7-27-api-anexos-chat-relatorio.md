# Relatório f7-27-api-anexos-chat
Branch: tarefa/f7-27-api-anexos-chat
Status: concluído

## Feito
- Schema e migration para `AnexoMensagem` e enum `TipoAnexoMensagem`, com `Mensagem.texto` opcional → `api/prisma/schema.prisma`, `api/prisma/migrations/20261105170000_anexos_chat/migration.sql`
- Pipeline de upload e armazenamento com conferência por magic bytes (JPEG/PNG/WebP até 8 MB, PDF até 10 MB), reprocessamento via sharp (largura máx. 1600 px + miniatura 320 px WebP, sem EXIF), nomes UUID fora da pasta pública → `api/src/modules/chat/service/armazenamento-anexos.service.ts`
- Interceptor multipart/form-data e rotas de envio e download de anexos (`GET /solicitacoes/:id/anexos/:anexoId` e `/miniatura`) restritas às partes da conversa (terceiros → 404), com headers seguros (`nosniff`, `inline`, PDF como `attachment`) → `api/src/modules/chat/controller/chat.controller.ts`, `chat-upload.interceptor.ts`, `api/src/modules/chat/service/chat.service.ts`
- Projeção de anexos no retorno HTTP, emissão em tempo real no socket `mensagem:nova` e prévia da conversa ("📷 Foto" / "📄 Arquivo" quando sem texto) → `api/src/modules/chat/gateway/chat.gateway.ts`, `api/src/modules/conversas/repository/conversas.repository.ts`, `conversas.service.ts`
- Ocultação de anexos pela moderação (404 no download e lista vazia) e expurgo físico de arquivos em disco na exclusão de conta LGPD → `api/src/modules/conta/service/conta.service.ts`, `chat.service.ts`
- Throttle de envio de anexos (20/min por usuário) → `chat.service.ts`
- Documentação de domínio atualizada → `docs/especificacao.md`
- Testes unitários e de integração cobrindo todos os cenários solicitados → `api/tests/unit/armazenamento-anexos.spec.ts`, `api/tests/integration/chat-anexos.spec.ts`

## Verificação
- build: ok (`npm run build`)
- testes: 331 unitários passando, 0 falhando
- extras: `npm run test:integration` → 32 suites passando, 384 testes passando

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
