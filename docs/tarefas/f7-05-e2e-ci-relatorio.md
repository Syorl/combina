# Relatório f7-05
Branch: tarefa/f7-05-e2e-ci
Status: concluído

## Feito
- Playwright `@playwright/test` 1.56.0 (versão fixada) em `e2e/`, contra uma stack **isolada** do compose (`e2e/docker-compose.e2e.yml`: projeto `combina-e2e`, portas 3300/4300, rede própria, banco em memória). A carga de exemplo é a do `seed:demo` rodada dentro da API **desta** stack (nunca a do usuário); segredos de teste (JWT e senha) são gerados em `e2e/.estado/` (fora do git) → `e2e/scripts/stack.mjs`.
- Suíte em 1280 e 375 px (`playwright.config.ts`, 2 projetos), seletores por papel/rótulo, nenhum `waitForTimeout`. Cada teste usa um IP de origem próprio (`X-Forwarded-For`) para não esbarrar no limite por IP da API.
  - `acesso`: cadastro, login, sair, senha errada, barra de navegação (5 abas no celular).
  - `fluxo` (serial): organizador cria o evento (assistente de 5 etapas com cidade/bairro) → busca a partir do evento → pede orçamento; fornecedor envia a proposta; organizador aceita e paga o sinal (simulado); chat em tempo real entre as duas contas; caixa de Conversas (prévia, arquivar/desarquivar).
  - `avaliacao`: organizador avalia um evento passado (só no 1280; a avaliação é única por contratação).
  - `aparencia`: modo escuro persistente e Sistema; dispositivos conectados (encerrar a sessão de outro navegador).
  - `navegacao`: popup de localização (Esc, URL direta, cidade + bairro) e carrossel (setas e teclado).
  - `conversas`: lista, busca, filtros e abrir a conversa (voltar no celular).
- CI (`.github/workflows/ci.yml`): API (build, unitários, integração com Postgres de serviço), front (lint, build) e e2e (compose); cache de npm, `permissions: contents: read`, actions fixadas por SHA, sem segredos reais, relatório do Playwright como artefato.
- Selo do CI e seção "Testes de ponta a ponta" no `README.md`.

## Verificação
- `cd e2e && npm run e2e` (stack nova do zero): 27 passando, 1 ignorado (avaliação no celular), 0 falhando, ~1,3 min de testes + build das imagens.
- Como rodar: `npm ci && npx playwright install chromium && npm run e2e` em `e2e/`; para iterar `npm run stack:subir`, `npm test`, `npm run stack:descer`. Com Chromium local: `E2E_CHROMIUM=/caminho/chrome`.
- O workflow do GitHub não foi executado aqui (não há push); os passos equivalentes (API/front) vêm das mesmas verificações das tarefas anteriores.

## Desvios do pedido
- "Carrosséis": só setas e teclado; arrastar com o mouse não está coberto.
- O teste de avaliação precisa de um caso que a carga de exemplo já consumiu: `stack.mjs` remove, só no banco de teste, a avaliação do organizador no evento passado antes de a suíte rodar.
- Pagamento do sinal, chat e avaliação rodam em modo simulado (`PAGAMENTO_MODO=simulado`).
- A suíte usa `networkidle` para esperar a hidratação dos formulários, exceto em telas com chat (o socket nunca fica ocioso), onde usa `load`.

## Dúvidas
- nenhuma
