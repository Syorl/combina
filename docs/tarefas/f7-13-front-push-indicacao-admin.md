# Tarefa f7-13 — Front: notificações push, indicação e painel do admin

Executor: Argon

Branch: `tarefa/f7-13-front-push-indicacao-admin` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-13-front-push-indicacao-admin-relatorio.md`.
O OpusDesign está no lado do fornecedor (métricas, agenda, pacotes, onboarding) e o Sonnet no popup de Entrar/Criar conta (`app/auth`, `@modal/(.)auth`, `features/auth`): não mexa nessas telas. No cadastro, só acrescente a leitura de `?indicacao=` depois que a f7-10 estiver na `main` (`git merge main`); até lá, deixe registrado no relatório.
Leia os relatórios f7-02 e f7-03.

1. **Push**: no service worker atual, tratar `push` (mostrar notificação com ícone do Combina) e `notificationclick`
   (abrir/focar a URL relativa recebida, só do próprio site). Pedido de permissão **só depois de um clique** num
   convite contextual (ex.: depois de pedir o primeiro orçamento) e em `/conta/notificacoes` (canal Push com
   liga/desliga, que inscreve/desinscreve em `/notificacoes/push/inscricao`). Gere chaves VAPID de desenvolvimento
   para o `.env` local (não versionado) e documente no relatório como gerar.
2. **Indicação**: em `/conta`, "Convide e ganhe R$ 50": código, link de cadastro com o código, compartilhar
   (Web Share API com fallback de copiar), lista das indicações (nomes mascarados) e status do crédito. Cadastro lê
   `?indicacao=` e envia `codigoIndicacao`.
3. **Admin**: painel `GET /admin/metricas` com cartões e gráficos simples (skill `dataviz`), período selecionável.

Verificação: build e lint; `npm run e2e` verde (acrescente: cadastro com código de indicação; liga/desliga do push na
conta). Navegador em 375 e 1280 px, claro e escuro.
