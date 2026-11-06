# Relatório f8-02-api-agora-grupo
Branch: tarefa/f8-02-api-agora-grupo
Status: concluído

## Feito
- Submódulo de Chamados abertos ("o primeiro aceite leva") com concorrência atômica, orçamento máximo e sockets → `api/src/modules/agora/chamados/`
- Submódulo de Link da Galera (grupos, convite público seguro >= 128 bits, token com hash SHA-256, votação, presença e preferência, divisão de conta e happy hour de empresa com reembolso) → `api/src/modules/agora/grupos/`
- Avaliação de 10 segundos com duplo-cego (72h ou mútua) e etiquetas fixas por perfil → `api/src/modules/agora/avaliacoes/`
- Adendo f8-07: Avaliação de itens (`POST /agora/pedidos/:id/avaliar-itens` e `POST /contratacoes/:id/avaliar-itens`), agregados (média, total, selos "Mais pedido" e "Favorito da galera", comentários recentes) e painel do fornecedor "Críticas e elogios" com resposta pública e alerta de crítica (`AVALIACAO_ITEM_CRITICA`) → `api/src/modules/agora/avaliacoes/avaliacoes-itens.service.ts`
- Selos (`RESPONDE_RAPIDO`, `SUPER_FORNECEDOR`, `ORGANIZADOR_CONFIAVEL`) e cancelamentos em cima da hora integrados à nota média onde a reputação já aparece (loja, comparador, solicitação) → `api/src/modules/agora/selos/`, `api/src/modules/avaliacoes/`, `api/src/modules/fornecedores/`, `api/src/modules/propostas/`
- Módulo integrado e WebSocket gateway para eventos `agora:chamado` e `agora:grupo` → `api/src/modules/agora/agora-grupo.module.ts`, `api/src/modules/agora/socket/`
- Testes unitários de regras puras e testes de integração cobrindo os cenários exigidos e o adendo f8-07 → `api/tests/unit/agora-grupo-regras.spec.ts`, `api/tests/integration/agora-grupo.spec.ts`

## Verificação
- build: ok (`npm run build` passou sem erros)
- testes: 407 testes unitários passando (0 falhando) em `npm test`
- extras:
  - `npm test tests/unit/agora-grupo-regras.spec.ts` → 17 passed
  - `npm run test:integration -- tests/integration/agora-grupo.spec.ts` no banco `eventos_test_f702` → 5 passed (incluindo teste completo de avaliação de itens do adendo f8-07)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
