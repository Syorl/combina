# Tarefa f2-01 — Eventos, perfil de fornecedor, serviços e marketplace

Executor: Antigravity

Branch: `tarefa/f2-01-eventos-fornecedores`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f2-01-eventos-fornecedores-relatorio.md`.
Leia antes `docs/especificacao.md` (decisões e regras gerais de segurança).

Use o que já existe: `JwtAuthGuard`, `@Perfis(PerfilUsuario.X)` + `PerfisGuard`, `PrismaService`.
Não altere guards, auth, utils de senha/token (ver `AGENTS.md`). Estrutura por módulo igual a `modules/auth`
(controller, service, dto, repository) em `modules/eventos`, `modules/fornecedores` e `modules/servicos`.

## 1. Schema (uma migration nova; não edite a existente)
- `Evento` (`eventos`): organizadorId (FK usuarios), nome (120), descricao (texto, opcional), data (timestamptz),
  cidade (100), uf (char 2), endereco (opcional), convidadosEstimados (int opcional), status `ATIVO | CANCELADO`,
  criadoEm/atualizadoEm. Índice em organizadorId.
- `PerfilFornecedor` (`perfis_fornecedor`): usuarioId único (FK usuarios), nomeComercial (120), descricao,
  cidade, uf, telefone (opcional), statusAprovacao `PENDENTE | APROVADO | REJEITADO | SUSPENSO` (padrão PENDENTE),
  motivoStatus (opcional), aprovadoEm (opcional), criadoEm/atualizadoEm. Índice em (statusAprovacao, uf, cidade).
- `Servico` (`servicos`): perfilFornecedorId (FK), categoria (enum `CategoriaServico`: BUFFET, BEBIDAS, DECORACAO,
  FOTOGRAFIA, VIDEO, MUSICA, ESPACO, CERIMONIAL, OUTROS), titulo (120), descricao, precoBase `Decimal(12,2)` opcional
  ("a partir de"), ativo (bool, padrão true). Índice em (categoria, ativo).

## 2. Endpoints
Eventos — só ORGANIZADOR, só os próprios:
- `POST /eventos`, `GET /eventos` (paginado), `GET /eventos/:id`, `PATCH /eventos/:id`, `POST /eventos/:id/cancelar`.
- A data do evento precisa ser futura ao criar/alterar. Evento CANCELADO não pode ser editado.

Perfil de fornecedor — só FORNECEDOR:
- `PUT /fornecedores/meu-perfil` (cria ou atualiza), `GET /fornecedores/meu-perfil`.
- Atualizar um perfil REJEITADO volta o status para PENDENTE. SUSPENSO não pode se reenviar.

Serviços — só FORNECEDOR com perfil criado, só os próprios:
- `POST /servicos`, `GET /servicos/meus`, `PATCH /servicos/:id`, `DELETE /servicos/:id` (desativa: `ativo=false`).

Marketplace — qualquer usuário autenticado:
- `GET /fornecedores` (paginado; filtros `categoria`, `uf`, `cidade`, `busca` no nomeComercial): só APROVADO,
  com seus serviços ativos.
- `GET /fornecedores/:id`: só APROVADO; senão 404. Nunca expor e-mail, telefone ou usuarioId do fornecedor aqui.

Admin — só ADMIN:
- `GET /admin/fornecedores?status=PENDENTE` (paginado).
- `POST /admin/fornecedores/:id/aprovar`, `.../rejeitar` (motivo obrigatório), `.../suspender` (motivo obrigatório).

## 3. Testes
- Unitários dos services com as regras acima (data futura, transições de status, dono).
- Integração (supertest) cobrindo pelo menos: organizador A não vê/edita evento de B (404); fornecedor PENDENTE não
  aparece no marketplace e aparece depois que o admin aprova; organizador e fornecedor recebem 403 nas rotas de admin;
  campos extras no corpo (ex.: `statusAprovacao`, `organizadorId`) são rejeitados com 400.

## Fora do escopo
Solicitações, propostas, contratações (próxima tarefa), upload de imagens/portfólio, `front/`, Docker.

## Pronto quando
- `npm run build`, `npm test` e `npm run test:integration` passam em `api/`.
- Relatório lista os endpoints criados e a migration.
