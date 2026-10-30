# Relatório f2-03-front-fase2
Branch: tarefa/f2-03-front-fase2
Status: concluído

## Feito
- API: `select` em contratações e no retorno de `POST /propostas/:id/aceitar` (sem `organizadorId`, `usuarioId`, `statusAprovacao`, `motivoStatus`; evento só com id/nome/data/cidade/uf/endereco/organizador.nome; fornecedor com id/nomeComercial/cidade/uf/telefone). O detalhe lê os ids de dono só para autorizar e os remove da resposta → `api/src/modules/contratacoes/repository/`, `.../service/`, `propostas/service/`
- Testes ajustados/ampliados (unit + integração checam a projeção)
- Front, mesmo padrão BFF/Server Actions/`server-only`: organizador (eventos CRUD+cancelar com confirmação, detalhe com solicitações e contratações, marketplace com filtros, página do fornecedor + solicitar orçamento, solicitação com aceitar/recusar/cancelar, contratações), fornecedor (perfil com status em destaque e motivo, serviços criar/editar/desativar, solicitações recebidas + proposta/recusa, contratações), admin (fornecedores por status; aprovar, rejeitar e suspender com motivo) → `front/src/app/{organizador,fornecedor,admin,painel}`, `front/src/features/*`
- Dinheiro: formatação BRL a partir da string da API (sem float); entrada "1.234,56" validada por regex e enviada como número com 2 casas
- Ids da URL validados como UUID; 404 da API → `notFound()`; 401 → login; 403/perfil errado → `/painel`; `error.tsx` e `not-found.tsx` amigáveis; `loading.tsx` por área e estados vazios

## Verificação
- api: build ok; `npm test` 85 passando; `test:integration` 29 passando
- front: `npm run build` e `npm run lint` ok (0 avisos)
- compose: `database`, `api`, `front` healthy
- navegador (Playwright): admin criado por `admin:criar` aprova fornecedor → organizador cria evento e solicita → fornecedor propõe R$ 4.500,50 → organizador aceita (confirmação cita pagamento simulado) → contratação com pagamento para os dois. Também: perfil errado volta ao `/painel`; id não-UUID → 404.

## Desvios do pedido
- Datas/horas: formulários usam horário de Brasília (UTC-03:00 fixo); exibição em `America/Sao_Paulo`.
- Testes em portas/sub-rede alternativas por colisão com outro projeto no host (3001/4001 e 172.29.88.0/24 via override temporário, não commitado). Também usei `COOKIE_SEGURO=false`: o cookie `Secure` não é guardado pelo Chromium em `host.docker.internal` via HTTP. Isso mostra que a validação da f1-01 não reabriu uma página após o login; em `localhost` funciona.

## Dúvidas
- Colisão da sub-rede `172.29.77.0/24` do compose (f1-02) com outra stack rodando no mesmo Docker (o `docker compose up` falha com "Pool overlaps"). Vale trocar por uma faixa menos comum ou documentar.
- Segurança na API (não alterei, fora do escopo): `GET /solicitacoes/:id` e `/solicitacoes/enviadas` devolvem `perfilFornecedor` inteiro (inclui `usuarioId`, `motivoStatus`) ao organizador; `GET /fornecedores/:id` só devolve campos públicos (ok).
- Não há filtro por evento em `GET /contratacoes`; o detalhe do evento lê a 1ª página (50) e filtra no servidor do front. Também não há `GET /servicos/:id` (a edição busca em `/servicos/meus`).
- Fornecedor `REJEITADO`: o front permite reenviar o perfil (a API decide o novo status); o admin vê o botão Aprovar também para rejeitados/suspensos, e a API valida.
