# Relatório f7-20
Branch: tarefa/f7-20-api-seed-video
Status: concluído

## Feito
- `respondeRapido` adicionado à vitrine pública e sanitização de fornecedores → `api/src/modules/fornecedores/service/fornecedores.service.ts`, `docs/especificacao.md`, `api/tests/integration/publico-vitrine.spec.ts`
- Carga de dados `seed:demo` pronta para todas as cenas de `roteiro-video.md` com total idempotência fora de produção → `api/src/scripts/seed-demo.ts`:
  - 3 propostas abertas de fornecedores distintos no evento futuro de Marina para o comparador
  - Contratação com sinal pago via Pix em custódia e contrato canônico com aceite eletrônico pendente do fornecedor001
  - Métricas do fornecedor001 com 90 dias de visitas/pedidos realistas e selo Responde Rápido ativo
  - 3 pacotes detalhados e agenda do fornecedor001 com bloqueio por contratação e 2 bloqueios manuais
  - Avaliações bilaterais 5 estrelas com comentários detalhados e respostas públicas
  - Conversas com mensagens recentes e não lidas para Marina e fornecedor001, além de conversa arquivada
  - Fila de moderação do admin com 3 denúncias abertas (perfil, avaliação, mensagem) e 2 verificações pendentes

## Verificação
- build: ok (`npm --prefix api run build`)
- testes: 295 unitários passando (0 falhas); 342 de integração passando (0 falhas)
- extras: `seed:demo` executado duas vezes seguidas em `.../eventos_test` com sucesso absoluto:
  - 106 usuários criados (1 admin, 3 organizadores, 102 fornecedores: 95 aprovados, 5 pendentes, 2 suspensos, 15 verificados, 2 com verificação pendente)
  - Limpeza idempotente removeu 106 contas anteriores e todas as entidades vinculadas sem violação de integridade referencial

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
