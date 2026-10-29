# Tarefa f2-03 — Telas da Fase 2 no front + projeção segura de contratações

Executor: Sonnet

Branch: `tarefa/f2-03-front-fase2`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f2-03-front-fase2-relatorio.md`.
Leia `docs/especificacao.md`. As rotas da API estão nos relatórios `f2-01-*-relatorio.md` e `f2-02-*-relatorio.md`
e nos controllers de `api/src/modules/{eventos,fornecedores,servicos,solicitacoes,propostas,contratacoes}`.

## 1. API: projeção segura em contratações (pequeno)
`contratacoes.repository.ts` usa `include` completo: devolve `perfilFornecedor` inteiro (usuarioId, motivoStatus,
statusAprovacao) e `evento` inteiro (organizadorId). Troque por `select` com só o necessário para as telas
(ex.: evento: id, nome, data, cidade, uf, endereco; fornecedor: id, nomeComercial, cidade, uf, telefone;
organizador: nome). O mesmo para o retorno de `POST /propostas/:id/aceitar`. Ajuste os testes.

## 2. Front (mesmo padrão da f1-01: BFF, Server Actions, cookie httpOnly, `server-only`)
Navegação no `/painel` conforme o perfil. Telas em português, acessíveis, funcionando no celular.

Organizador:
- Eventos: listar (paginado), criar, editar, cancelar (com confirmação).
- Evento: detalhes, solicitações enviadas daquele evento e contratações.
- Marketplace: lista de fornecedores com filtros (categoria, UF, cidade, busca) e página do fornecedor com serviços.
  Botão "Solicitar orçamento": escolhe um dos seus eventos ativos, serviço opcional e mensagem.
- Solicitação: propostas recebidas, aceitar (confirmação deixando claro que o pagamento total é simulado),
  recusar, cancelar a solicitação.
- Contratações: lista e detalhe com o pagamento.

Fornecedor:
- Meu perfil: formulário, status de aprovação em destaque e motivo quando REJEITADO/SUSPENSO.
- Meus serviços: criar, editar, desativar.
- Solicitações recebidas: lista, detalhe, enviar proposta (valor, descrição, validade), recusar.
- Contratações: lista e detalhe.

Admin:
- Fornecedores por status (padrão PENDENTE): aprovar; rejeitar e suspender pedindo o motivo.

Regras:
- Dinheiro: a API devolve `Decimal` como string; formate em BRL sem converter para float em cálculo. No envio,
  aceite "1.234,56" e mande no formato que o DTO espera.
- Ids vindos da URL validados como UUID antes de chamar a API; 404 da API vira `notFound()`.
- Mensagens de erro amigáveis (nunca o corpo bruto); estados de carregando e vazio.
- Uma página acessada pelo perfil errado redireciona para `/painel`.

## 3. Verificação
- `api/`: build, `npm test`, `npm run test:integration` (`DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`).
- `front/`: `npm run build` e `npm run lint`.
- `docker compose up --build -d` com tudo healthy. Fluxo no navegador (Playwright do MCP_DOCKER ou manual):
  admin (criar com `npm run admin:criar` no container) aprova fornecedor → organizador cria evento, solicita →
  fornecedor propõe → organizador aceita → os dois veem a contratação com o pagamento.

## Fora do escopo
Cancelamento de contratação, avaliações (Fase 3), upload de imagens, mudanças de regra de negócio na API
(se achar algo, registre em "Dúvidas").
