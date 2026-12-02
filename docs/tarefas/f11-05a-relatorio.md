# Relatório f11-05a
Branch: tarefa/f11-05a-datas-fixas
Status: concluído

## Feito
- Substituídas datas fixas (ex.: `2026-11-20`, `2026-10-10`, `2026-12-01`, `2026-12-20/25/30`, `2027-01-15`) por helpers relativos a hoje em UTC → `api/tests/integration/agenda-pacotes.spec.ts`, `api/tests/integration/orcamento-tarefas-agenda.spec.ts`
- Corrigida falha noturna em UTC-3 (`data-ocorrencias-substitutos.spec.ts:383`) fixando datas relativas ao meio-dia UTC (`12:00:00.000Z` = `09:00` BRT) → `api/tests/integration/data-ocorrencias-substitutos.spec.ts`
- Corrigidas 2 falhas extras encontradas na suíte completa de integração para atingir 0 falhas:
  - Asserção de notificações em convite repetido/reenviado adaptada ao agrupamento (`agrupadas`) → `api/tests/integration/equipe.spec.ts`
  - Chamadas fire-and-forget (`void this.notificacoes.notificar`) convertidas em `await` com `try/catch` para eliminar corrida de FK/lock no `afterEach` (`agora-grupo.spec.ts` e `seguranca-leva-f8-f9.spec.ts`) → `api/src/modules/agora/avaliacoes/avaliacoes-agora.service.ts`, `api/src/modules/agora/avaliacoes/avaliacoes-itens.service.ts`, `api/src/modules/agora/chamados/chamados.service.ts`
- Merge realizado com `origin/main` (incluindo f11-05b e f11-06).

## Verificação
- build: ok (`npm run build` em `api/`)
- testes: 616 passando, 0 falhando (61 suítes unitárias em `api/`)
- extras:
  - `npm run test:integration` completo (`eventos_test_neon1`) → 51 suítes, 518 passando, 0 falhando
  - revalidação pós-merge `origin/main` nas 7 suítes de integração tocadas (`reputacao-dois-lados`, `cancelamentos-avaliacoes`, `recomendacoes`, `agora-grupo`, `agenda-pacotes`, `orcamento-tarefas-agenda`, `data-ocorrencias-substitutos`) → 7 suítes, 56 passando, 0 falhando

## Desvios do pedido
- Além dos 3 arquivos de data fixa, corrigimos as falhas reais em `equipe.spec.ts` (agrupamento de notificações) e nos 3 serviços do módulo Agora (`avaliacoes-agora`, `avaliacoes-itens`, `chamados`) para cumprir a meta de 0 falhas na suíte completa de integração.

## Dúvidas
- nenhuma
