# Relatório f7-02-notificacoes-push
Branch: tarefa/f7-02-notificacoes-push
Status: concluído

## Feito
- Suporte a Web Push com `web-push` fixado (3.6.7) e VAPID gracioso sem chaves → `api/src/modules/notificacoes/service/push.service.ts`
- Tabela `inscricoes_push` e rotas `POST/DELETE /notificacoes/push/inscricao`, `GET /notificacoes/push/chave-publica` → `api/src/modules/notificacoes/controller/notificacoes.controller.ts`, `api/src/modules/notificacoes/repository/inscricoes-push.repository.ts`
- Remoção automática de inscrição ao receber HTTP 404/410 do serviço push → `api/src/modules/notificacoes/service/push.service.ts`
- Adição do canal `push` nas preferências da conta e envio integrado nos eventos → `api/src/modules/conta/service/conta.service.ts`, `api/src/modules/notificacoes/service/notificacoes.service.ts`
- Crons de lembretes idempotentes (evento 7d e 1d, saldo 3d, avaliação pós-evento) com tabela `lembretes_enviados` → `api/src/modules/notificacoes/service/lembretes-cron.service.ts`
- Testes unitários e de integração com envio falso, preferências, conversa silenciada, 410 e idempotência → `api/tests/unit/push.service.spec.ts`, `api/tests/unit/lembretes-cron.service.spec.ts`, `api/tests/integration/notificacoes-push-e-lembretes.spec.ts`

## Verificação
- build: ok (`npm run build` em api)
- testes: 574 passando (275 unitários, 299 de integração), 0 falhando
- extras: `npm run test:integration -- tests/integration/notificacoes-push-e-lembretes.spec.ts` → 11/11 passando

## Desvios do pedido
- nenhum

## Dúvidas
- Variáveis que precisam ir para `.env.example` e `docker-compose.yml` (para o Sonnet configurar):
  - `VAPID_PUBLICA`: chave pública VAPID para Web Push (formato base64url)
  - `VAPID_PRIVADA`: chave privada VAPID
  - `VAPID_ASSUNTO`: contato/e-mail de assunto (ex.: `mailto:contato@combina.com.br`)
