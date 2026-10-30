# Relatório f6-02-localizacao-e-carga
Branch: tarefa/f6-02-localizacao-e-carga
Status: concluído

## Feito
- Base de municípios: CSV com 5.571 municípios brasileiros (origem: github.com/kelvins/municipios-brasileiros, licença MIT) salvo em `api/prisma/dados/municipios.csv`, tabela `municipios`, migration e script idempotente `npm run seed:municipios` integrado ao `start:prod` → `prisma/schema.prisma`, `migration.sql`, `seed-municipios.ts`
- Endpoints de localização: `GET /localidades?busca=` (mínimo 3 letras, sem acento, capitais primeiro) e `GET /localidades/proxima?lat=&lng=` com fórmula de Haversine em SQL e validação de limites do Brasil → `localidades.controller.ts`, `localidades.service.ts`, `localidades.repository.ts`
- Fornecedor e evento com cidade: campos `municipioId`, `raioAtendimentoKm` (1–500, padrão 30) e `bairro` (80) em `PerfilFornecedor`; `municipioId` em `Evento`; sincronização de `cidade`/`uf` a partir do município; filtro de raio com Haversine parametrizado e `distanciaKm` no marketplace `GET /fornecedores` → `eventos/`, `fornecedores/`
- Carga de exemplo: `npm run seed:demo` com limpeza idempotente de contas `@exemplo.combina.dev`, recusa `NODE_ENV=production`, senha via `SEED_SENHA` documentada em `.env.example` → `seed-demo.ts`
  - Contagem criada: 106 usuários (1 admin, 3 organizadores, 102 fornecedores: 95 aprovados, 5 pendentes, 2 suspensos) em Salvador, SP, RJ, BH, Recife e regiões metropolitanas, 1–4 serviços com preços em BRL, eventos futuros e passados, orçamentos, tarefas, cronogramas, solicitações, propostas, contratações ativas e canceladas, pagamentos, avaliações bilaterais, chat e notificações
- Testes unitários e de integração de localização, raio e recusa de produção em `seed:demo` → `localizacao.spec.ts`, `localidades-e-carga.spec.ts`

## Verificação
- build: ok (`nest build` concluído sem erros)
- testes: 181 unitários passando (0 falhando), 142 de integração passando (0 falhando) em 11 suítes
- extras: `npm run seed:municipios` → 5.571 municípios carregados; `npm run seed:demo` → 106 usuários e dados de exemplo criados e repetíveis com sucesso

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
