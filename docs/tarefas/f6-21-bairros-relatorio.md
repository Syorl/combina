# Relatório f6-21-bairros
Branch: tarefa/f6-21-bairros
Status: concluído

## Feito
- Tabela `bairros` com coordenadas, fonte e índice único `(municipio_id, nome_busca)` + migração de dados de `perfis_fornecedor` → `api/prisma/schema.prisma`, `api/prisma/migrations/20261104120000_bairros_e_coordenadas/`
- Consulta CEP (`GET /localidades/cep/:cep`) via ViaCEP com timeout de 3s, validação de 8 dígitos e cache em memória (logradouro não persistido) → `api/src/modules/localidades/service/via-cep.service.ts`
- Geocodificação Nominatim com limitador de fila a 1 req/s, timeout de 5s, controle por `GEOCODIFICACAO_ATIVA` e fallback para coordenadas da cidade com cron diário → `api/src/modules/localidades/service/geocodificacao.service.ts`, `api/src/modules/localidades/service/nominatim-limitador.service.ts`
- Endpoints de autocomplete (`GET /localidades/bairros`) e criação concorrente segura (`POST /localidades/bairros`) → `api/src/modules/localidades/controller/localidades.controller.ts`, `api/src/modules/localidades/service/localidades.service.ts`
- `GET /localidades/proxima` enriquecido com busca de bairro mais próximo conhecido até 3 km sem salvar coordenadas do GPS → `api/src/modules/localidades/repository/localidades.repository.ts`
- Fornecedor com `bairroId` (raio parte do bairro dele) e Evento com `bairroId` opcional → `api/src/modules/fornecedores/`, `api/src/modules/eventos/`
- Marketplace com filtro `bairroId`, cálculo de distância e público vendo centro do bairro e cidade → `api/src/modules/fornecedores/repository/fornecedores.repository.ts`
- Atualização da documentação de domínio → `docs/especificacao.md`

## Verificação
- build: ok (`npm run build`)
- testes: 248 passando, 0 falhando (`npm test`)
- extras: `npm run test:integration` → 278 passando, 0 falhando (22 test suites)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
