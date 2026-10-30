# Tarefa f6-02 — Localização por cidade + raio e carga de dados de exemplo

Executor: Antigravity

Branch: `tarefa/f6-02-localizacao-e-carga` (a partir da `main` depois do merge da f6-01)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-02-localizacao-e-carga-relatorio.md`.
Telas de referência: `docs/design/combina/Localizacao.dc.html`, `WebLocalizacao.dc.html`, `Busca.dc.html`.

## 1. Municípios (base local, sem serviço externo)
- Tabela `municipios`: codigoIbge (int, PK), nome, uf (char 2), latitude, longitude (Decimal 9,6), capital (bool),
  nomeBusca (sem acento, minúsculo; índice). Dados: CSV público com as ~5.570 cidades e coordenadas (ex.:
  github.com/kelvins/municipios-brasileiros, licença MIT) salvo em `api/prisma/dados/municipios.csv`, com a
  origem e a licença anotadas no relatório.
- Script idempotente `npm run seed:municipios` (upsert; rápido se já estiver carregado) chamado também no
  `start:prod` depois do `migrate deploy`.
- `GET /localidades?busca=` (autenticado ou não; mín. 3 letras, sem acento, até 10, capitais e cidades maiores
  primeiro) e `GET /localidades/proxima?lat=&lng=` (valida faixas do Brasil; devolve a cidade mais próxima;
  **não grava** as coordenadas). Throttle razoável nas duas.

## 2. Fornecedor e evento com cidade
- `PerfilFornecedor`: `municipioId` (FK), `raioAtendimentoKm` (int 1–500, padrão 30), `bairro` (opcional, 80).
  `Evento`: `municipioId` (FK). Migration que preenche `municipioId` a partir de `cidade`+`uf` existentes
  (comparando sem acento); mantenha `cidade`/`uf` sincronizados a partir do município (não aceitar do cliente).
  DTOs passam a receber `municipioId`.
- Marketplace `GET /fornecedores`: novo filtro `municipioId` → só fornecedores cuja distância entre a cidade-base e a
  cidade pedida seja ≤ `raioAtendimentoKm` deles, ordenados por distância, com `distanciaKm` (inteiro) na resposta.
  Haversine em SQL com `$queryRaw` em template (parâmetros ligados; **nunca** `$queryRawUnsafe` com valores do
  usuário). Filtros antigos continuam. Nunca expor endereço; o público vê cidade, UF, bairro e o raio.
- Resposta do fornecedor (público) inclui latitude/longitude **da cidade** (centro do município, não do fornecedor),
  para o mapa (Leaflet) do front.

## 3. Carga de exemplo (só desenvolvimento)
`npm run seed:demo`, que **recusa** rodar com `NODE_ENV=production` e pode ser repetido (limpa só o que ele mesmo
criou, marcado por e-mails `@exemplo.combina.dev`):
- ~100 fornecedores fictícios APROVADOS (nomes inventados, nenhum nome de empresa real), espalhados por Salvador,
  São Paulo, Rio de Janeiro, Belo Horizonte, Recife e cidades vizinhas de cada uma, todas as categorias, raios
  variados, 1–4 serviços cada com preços realistas em BRL, alguns PENDENTES e 2 SUSPENSOS;
- 1 admin, 3 organizadores com eventos futuros e passados, solicitações, propostas, contratações (algumas
  canceladas), avaliações dos dois lados, mensagens de chat e notificações, para todas as telas terem conteúdo.
- Senha de todas as contas vem de `SEED_SENHA` (obrigatória; documente em `api/.env.example`). No fim, o script
  imprime só os e-mails das contas principais, nunca a senha.

## 4. Testes
Unitários: Haversine (Salvador→Lauro de Freitas ≈ 20 km), normalização de busca. Integração: busca de localidade,
cidade mais próxima, filtro por raio (fornecedor fora do raio não aparece, ordem por distância), `seed:demo` recusa
produção. Use `DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`.

## Fora do escopo
Front (mapa e telas), sinal, demais telas novas.

## Pronto quando
`npm run build`, `npm test`, `npm run test:integration` passam em `api/`; relatório com contagens da carga.
