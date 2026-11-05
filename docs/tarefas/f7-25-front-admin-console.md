# Tarefa f7-25 — Admin como um painel de controle de verdade

Executor: Sonnet

Branch: `tarefa/f7-25-front-admin-console` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-25-front-admin-console-relatorio.md`. **Só `front/`.**
Base: `docs/admin-levantamento.md` e relatórios f7-22 (já na `main`) e f7-23 (API de ficha 360, qualidade,
configurações, comunicados, catálogo, LGPD e saúde — em andamento; quando o relatório dela aparecer, `git merge main`
e faça a parte 2). Use a linguagem visual da f7-24 (`Pagina`, `Secao`, `CartaoNumero`, `ItemLista`, `Selo`, `Vazio`).
O OpusDesign está nas telas do cliente/fornecedor (f7-26) e o Argon nos controles nativos (f7-21): não mexa nisso.

## Parte 1 (APIs da f7-22)
- **Navegação do admin**: barra lateral no computador (Atenção, Financeiro, Contratações, Agenda, Fornecedores,
  Usuários, Moderação, Ocorrências, Relatórios, Auditoria, e na parte 2 Qualidade, Comunicados, Catálogo, LGPD,
  Configurações, Saúde) com contadores; no celular, menu em folha.
- **Atenção** (nova página inicial do admin): caixa de entrada por prioridade, com prazo, link e ação rápida.
- **Financeiro**: cartões (custódia, a liberar, liberado, reembolsado, créditos, multas), gráfico por período
  (skill `dataviz`) e extrato filtrável.
- **Contratações**: lista com filtros de status e risco, sinais de risco visíveis. **Agenda**: semana/mês.
- **Relatórios**: escolher tipo e período e baixar o CSV.

## Parte 2 (APIs da f7-23, quando chegar)
Fichas 360 (usuário e fornecedor) com ações, qualidade com alertas, configurações com validação e confirmação,
comunicados (escrever, público, agendar, histórico), catálogo (categorias e destaques), LGPD (prazos) e saúde do
sistema (semáforos).

Segurança: tudo atrás da checagem de perfil ADMIN que já existe no BFF; downloads de CSV via BFF, sem expor o token.
Verificação: build e lint; `npm run e2e` verde (acrescente: admin abre Atenção, filtra contratações em risco e baixa
um CSV); navegador em 375 e 1280 px, claro e escuro; capturas em `docs/design/capturas/f7-25/`.
