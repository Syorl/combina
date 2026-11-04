# Tarefa f6-21 — Localização por bairro (CEP + coordenadas do bairro)

Executor: Antigravity

Branch: `tarefa/f6-21-bairros` (a partir da `main` com a f6-19)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-21-bairros-relatorio.md`.
O usuário quer a geolocalização até o **bairro**, estilo OLX. Hoje é cidade + raio (`municipios`, f6-02).

## Desenho
- Tabela `bairros`: id, municipioId, nome, nomeBusca (sem acento), latitude, longitude, fonte, criadoEm; único em
  (municipioId, nomeBusca). Vai sendo preenchida sob demanda (cache), não há base nacional para importar.
- **CEP → endereço**: `GET /localidades/cep/:cep` consulta o ViaCEP (`https://viacep.com.br/ws/<cep>/json/`) pelo
  servidor (timeout 3 s, só 8 dígitos, cache em memória/tabela), devolve cidade (código IBGE vem no ViaCEP), bairro e
  logradouro — o logradouro **nunca é gravado** nem exposto publicamente.
- **Bairro → coordenadas**: ao salvar um bairro novo, geocodificar no servidor com o Nominatim do OpenStreetMap
  (`https://nominatim.openstreetmap.org/search`, `format=jsonv2`, `countrycodes=br`, `User-Agent` identificando o
  Combina, no máximo 1 requisição/s com fila, timeout 5 s). Falhou: grava o bairro com as coordenadas do centro da
  cidade e `fonte = 'CIDADE'`, para tentar de novo depois (cron diário, poucos por vez). Nunca geocodificar endereço
  completo; só "bairro, cidade, UF".
- `GET /localidades/bairros?municipioId=&busca=` (autocomplete do que já existe) e `POST /localidades/bairros`
  (autenticado; cria/geocodifica; throttle).
- `GET /localidades/proxima?lat=&lng=` passa a devolver também o bairro mais próximo conhecido (até 3 km), sem gravar
  a coordenada recebida.
- Fornecedor: `bairroId` (opcional; substitui o texto `bairro`, migrando o que existir). Evento: `bairroId` opcional.
- Marketplace: filtro `bairroId` → distância calculada a partir do bairro (se houver) ou da cidade; o raio do
  fornecedor parte do bairro dele. `distanciaKm` continua inteiro. Público vê bairro e cidade, nunca coordenada exata do
  fornecedor (só o centro do bairro).
- Variáveis: `GEOCODIFICACAO_ATIVA` (padrão true; false nos testes, que usam um geocodificador falso).

## Testes
Unitários do limitador (1 req/s) e do fallback. Integração (com geocodificador e ViaCEP falsos): CEP inválido → 400,
bairro criado uma vez só (concorrência), busca por bairro ordena por distância, coordenada do GPS não é gravada.
`npm run build`, `npm test`, `npm run test:integration` (`.../eventos_test`) passam.
