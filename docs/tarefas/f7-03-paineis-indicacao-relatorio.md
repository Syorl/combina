# Relatório f7-03-paineis-indicacao
Branch: tarefa/f7-03-paineis-indicacao
Status: concluído

## Feito
- Tabela agregada diária `visitas_loja` (perfilFornecedorId, dia, total), rotas `POST /fornecedores/:id/visita(s)` anônimas/autenticadas sem guardar IP/usuário, ignorando o próprio fornecedor → `api/prisma/schema.prisma`, `api/src/modules/fornecedores/service/metricas-fornecedor.service.ts`, `api/src/modules/fornecedores/controller/fornecedores.controller.ts`
- `GET /fornecedores/me/metricas?periodo=30d|90d|12m`: visitas, pedidos recebidos, taxa e tempo médio de resposta, propostas aceitas, faturamento (Decimal), nota média e séries temporais por dia/mês → `api/src/modules/fornecedores/service/metricas-fornecedor.service.ts`, `api/src/modules/fornecedores/controller/fornecedores.controller.ts`
- `GET /admin/metricas` restrito a ADMIN: novos usuários, fornecedores ativos/pendentes, pedidos, contratações, valor em custódia, ocorrências abertas, denúncias pendentes, top categorias/cidades e séries → `api/src/modules/moderacao/controller/moderacao.controller.ts`, `api/src/modules/moderacao/service/moderacao.service.ts`, `api/src/modules/moderacao/repository/moderacao.repository.ts`
- Programa de Indicação: tabela `indicacoes`, código único e lista mascarada via `GET /conta/indicacao`, cadastro com `codigoIndicacao` opcional com bloqueio de autoindicação, concessão única de crédito (R$ 50) para indicador e indicado na primeira contratação ativa → `api/src/modules/conta/service/indicacao.service.ts`, `api/src/modules/conta/controller/conta.controller.ts`, `api/src/modules/contratacoes/service/contratacoes.service.ts`, `api/src/modules/auth/dto/cadastro.dto.ts`, `api/src/modules/auth/service/auth.service.ts`
- Testes de integração cobrindo visitas, métricas de fornecedor, métricas admin-only e fluxo completo de indicação → `api/tests/integration/paineis-indicacao.spec.ts`
- Documentação de domínio atualizada → `docs/especificacao.md`

## Verificação
- build: ok (`npm run build`)
- testes: 251 passando (unitários), 11 novos passando (integração f7-03), 24 legados passando (financeiro/métricas)
- extras: `npm run test:integration -- tests/integration/paineis-indicacao.spec.ts` no banco `eventos_test_f703` → 11 passed (100%)

## Desvios do pedido
- Adicionados campo opcional `codigoIndicacao` em `CadastroDto` e vinculação de indicação no `AuthService` estritamente para viabilizar o cadastro com código de indicação solicitado na tarefa.

## Dúvidas
- nenhuma
