# Relatório f6-15-ajustes-ocorrencias-mudanca-data
Branch: tarefa/f6-15-ajustes-ocorrencias-mudanca-data
Status: concluído

## Feito
- `GET /ocorrencias/:id`: liberado acesso irrestrito para usuário com perfil ADMIN visualizar qualquer ocorrência com histórico, pagamentos e `valorCongelado`; organizador e fornecedor donos continuam acessando; terceiros recebem 404 → `api/src/modules/ocorrencias/{controller/ocorrencias.controller.ts,service/ocorrencias.service.ts}`
- `GET /ocorrencias`: listagem de minhas ocorrências (para organizador e fornecedor), paginada, com filtro opcional por `status` (`ABERTA`, `EM_ANALISE`, `RESOLVIDA`), incluindo histórico, pagamentos e `valorCongelado` → `api/src/modules/ocorrencias/{controller/ocorrencias.controller.ts,repository/ocorrencias.repository.ts,service/ocorrencias.service.ts}`
- `GET /fornecedores/pedidos-mudanca-data`: listagem de pedidos de mudança de data do fornecedor autenticado (pendentes e respondidos), com filtro opcional por `situacao` (`PENDENTE`, `DISPONIVEL_SEM_CUSTO`, `DISPONIVEL_COM_CUSTO`, `INDISPONIVEL`); organizador recebe 403 → `api/src/modules/fornecedores/controller/fornecedores.controller.ts`, `api/src/modules/eventos/{service/mudanca-data.service.ts,repository/mudanca-data.repository.ts}`
- `GET /fornecedores/pedidos-mudanca-data/:id`: consulta detalhada do pedido de mudança de data para o fornecedor titular; outro fornecedor ou pedido inexistente recebe 404 → `api/src/modules/fornecedores/controller/fornecedores.controller.ts`, `api/src/modules/eventos/{service/mudanca-data.service.ts,repository/mudanca-data.repository.ts}`
- `GET /admin/ocorrencias` e `GET /admin/fila`: agora trazem a linha do tempo (`historico: []`), lista de `pagamentos` e `valorCongelado` (total com status `EM_CUSTODIA`) → `api/src/modules/ocorrencias/{repository/ocorrencias.repository.ts,service/ocorrencias.service.ts}`, `api/src/modules/moderacao/service/moderacao.service.ts`

## Verificação
- build: ok (`npm run build`)
- testes: 231 unitários passando, 0 falhando
- extras: `npm run test:integration` → 17 suítes passando, 228 testes passando (incluindo os 19 testes novos de `ajustes-ocorrencias-mudanca-data.spec.ts`)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
