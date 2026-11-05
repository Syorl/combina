# Relatório f7-11-api-aceite-estatisticas
Branch: tarefa/f7-11-api-aceite-estatisticas
Status: concluído

## Feito
- Adicionados campos `aceiteTermosVersao` e `aceiteTermosEm` ao model `Usuario` e migration criada → `api/prisma/schema.prisma`, `api/prisma/migrations/20261104193000_aceite_termos_usuario/`
- Constante `VERSAO_TERMOS_ATUAL = '1.0'` criada → `api/src/config/termos.config.ts`
- `CadastroDto` exige `aceiteTermosVersao`, gravando versão e data no cadastro e rejeitando ausência com 400 → `api/src/modules/auth/dto/cadastro.dto.ts`, `api/src/modules/auth/service/auth.service.ts`
- `GET /conta` devolve `aceiteTermosVersao`, `aceiteTermosEm` e flag `precisaAceitarTermos` → `api/src/modules/conta/service/conta.service.ts`
- `POST /conta/aceitar-termos` registra nova versão aceita e zera pendência → `api/src/modules/conta/controller/conta.controller.ts`, `api/src/modules/conta/dto/aceitar-termos.dto.ts`
- Módulo público com `GET /publico/estatisticas` sem login, cache em memória de 10 min e throttle 30/min, retornando agregados da plataforma → `api/src/modules/publico/`
- Atualização da especificação de domínio → `docs/especificacao.md`
- Testes unitários e de integração completos cobrindo os fluxos de aceite e estatísticas → `api/tests/unit/`, `api/tests/integration/`

## Verificação
- build: ok (`npm run build` passou)
- testes: 278 passando, 0 falhando (`npm test`)
- extras: `npm run test:integration -- tests/integration/aceite-estatisticas.spec.ts` → 6 passando, 0 falhando

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
