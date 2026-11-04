# Tarefa f7-10 — Entrar e criar conta em popup

Executor: Sonnet

Branch: `tarefa/f7-10-login-popup` (a partir da `main` com a f7-09)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-10-login-popup-relatorio.md`.

Pedido do usuário: a tela de **Entrar** (e a de **Criar conta**) hoje é uma página solta, com o cartão no meio de um
fundo vazio. Ele quer as duas como **popup**, como fizemos com a localização (f6-24).

- Rotas interceptadas `@modal/(.)auth/login` e `@modal/(.)auth/cadastro` (mantendo os caminhos atuais): abrem por
  cima da página atual (vitrine pública, loja, início do visitante) com o fundo desfocado e o material de vidro.
  Acesso direto pela URL: mesmo popup sobre o cenário desfocado (reaproveite `features/localizacao/cenario.tsx` ou
  equivalente), nunca fundo vazio.
- Uma folha só, com abas **Entrar | Criar conta** que trocam sem fechar (indicador deslizante do Motion), "Esqueci
  minha senha" como terceiro passo dentro do mesmo popup. No celular, folha inferior com arrastar para fechar.
- Ações que exigem conta (favoritar, pedir orçamento, conversar) feitas por visitante abrem esse popup e, depois de
  entrar, **voltam para onde ele estava** e concluem a ação (parâmetro `voltar` validado: só caminhos internos, nunca
  URL externa — evite open redirect).
- Mantém tudo o que existe: aceite dos Termos (f7-09), máscaras, mensagens de erro, limite de tentativas, cookie
  `sessao` httpOnly, CSRF/Server Actions como hoje. Mostrar/ocultar senha, `autocomplete` correto
  (`email`, `current-password`, `new-password`), foco no primeiro campo.

## Verificação
Front: build e lint; `npm run e2e` verde (ajuste os testes de acesso para o popup e acrescente: visitante favorita →
popup → entra → volta favoritado; `voltar=https://externo` é ignorado). Navegador em 375 e 1280 px, claro e escuro.
