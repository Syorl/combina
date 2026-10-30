# Relatório f6-11-data-ocorrencias-substitutos
Branch: tarefa/f6-11-data-ocorrencias-substitutos
Status: concluído

## Feito
- Mudar data do evento: `POST /eventos/:id/solicitar-alteracao-data`, `POST /fornecedores/pedidos-mudanca-data/:id/responder`, `POST /eventos/:id/confirmar-alteracao-data` e `GET /eventos/:id/solicitacao-mudanca-data` (estados `PENDENTE`, `CONFIRMADA`, `CANCELADA`) → `src/modules/eventos/{service/mudanca-data.service.ts, repository/mudanca-data.repository.ts}`
- Ocorrências com custódia: `POST /contratacoes/:id/ocorrencias` (protocolo `OC-XXXX`), `POST /ocorrencias/:id/resposta`, `POST /admin/ocorrencias/:id/decidir`, `GET /ocorrencias/:id`, `GET /admin/ocorrencias` (estados `ABERTA`, `EM_ANALISE`, `RESOLVIDA`) → `src/modules/ocorrencias/`
- Congelamento de repasse: gancho `temOcorrenciaAberta` ativado em `ContratacoesCronService` bloqueando repasse enquanto houver ocorrência pendente
- Substitutos por cancelamento: `GET /contratacoes/:id/substitutos` (raio, mesma categoria, data livre e diferença de preço) e `POST /contratacoes/:id/pedir-substitutos` (solicitações urgentes) → `src/modules/contratacoes/`
- Ajustes rápidos: até 3 fotos públicas por fornecedor no marketplace em query única, validação `@Min(1)` `@Max(50)` em `capacidadePorDia` e 404 para resposta de terceiros em avaliações

## Verificação
- build: ok (`npm run build`)
- testes: 226 unitários (27 suítes) passando, 0 falhando (`npm test`)
- extras: `npm run test:integration` → 185 testes (15 suítes) passando, 0 falhando no banco `eventos_test`

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
