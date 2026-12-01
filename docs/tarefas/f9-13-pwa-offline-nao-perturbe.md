# Tarefa f9-13 — PWA offline e notificações "não perturbe"

Executor: Opus2

Branch: `tarefa/f9-13-pwa-offline` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-13-pwa-offline-relatorio.md`. API e front.
Ideias N11 e N12 de `docs/ideias-brainstorm.md`.

## Offline (service worker já existe — f6/f7)

- **Sem internet, o usuário logado ainda vê, em modo leitura e com a última versão salva:**
  - os próprios eventos;
  - a contratação com o contrato;
  - o pedido do Agora em andamento;
  - o cronograma do Dia D, se existir.
- **Estratégia de cache:** stale-while-revalidate nas páginas do próprio usuário. **Nunca** guarde respostas de outras pessoas nem dados de admin.
- **Logout:** limpa o cache por usuário.
- **Faixa "Você está offline — mostrando a última versão de hh:mm":** aparece quando cai a conexão. Ações que gravam ficam desabilitadas, com explicação.
- **Ao voltar a internet:** um toast "De volta online" e a página atualiza.

## Não perturbe e notificações agrupadas

- **Preferência "Não perturbe":** de / até, padrão 22h–8h, e desligada por padrão. Fica em `PreferenciaNotificacao`.
- **Durante o não perturbe:**
  - push e e-mail não saem;
  - o que acumular vai num resumo único ao fim do período ("Enquanto você descansava: 3 propostas, 2 mensagens");
  - exceção: **pedidos do Agora para o fornecedor aberto agora**, porque ele escolheu estar aberto.
- **Agrupamento:** várias notificações do mesmo tipo e do mesmo evento em 10 min viram uma só ("3 novas propostas para Aniversário da Ana").
- **Tela de preferências:** mostra o não perturbe com `CampoHora`, sem controles nativos.

## Segurança

- O cache é por usuário e é limpo ao sair.
- Nada de token no cache.
- As respostas `/bff` com dados sensíveis vão com `Cache-Control: private`.

## Verificação

- API: build, test e test:integration (banco `.../eventos_test_opus2`; crie se precisar).
- Front: build e lint.
- E2E: carregar o evento → ficar offline (`context.setOffline`) → recarregar e ainda ver o evento → voltar online.
- Use sua própria stack de e2e (veja `AGENTS.md`, seção e2e, f9-12) e rode só os testes novos.
