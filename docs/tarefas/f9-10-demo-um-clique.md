# Tarefa f9-10 — Demo em 1 clique e modo apresentação

Executor: Antigravity2

Branch: `tarefa/f9-10-demo-um-clique` (a partir da `main`, que já tem o Combina Agora)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-10-demo-um-clique-relatorio.md`. API e front.
Contexto: `docs/apresentacao/roteiro-video.md`, `docs/combina-agora.md` e o modo demo (`AGORA_DEMO`) da f8-03.

## Rota `/demo` (só fora de produção)

A rota só existe com `DEMO_HABILITADA=1` e `NODE_ENV !== 'production'`. **Em produção ela responde 404**, tanto no front quanto na API.

O botão **"Montar cenário"** chama `POST /dev/demo/cenario`, que é idempotente e recria o cenário. O cenário tem:
- um organizador com um evento de aniversário, com:
  - 3 propostas recebidas, para comparar;
  - 1 contratação com sinal "pago" (simulado);
  - cronograma e tarefas;
- fornecedores do Agora abertos em modo demo, que aceitam sozinhos;
- um grupo da galera com 3 votos;
- um fornecedor com pedidos na fila;
- um admin com itens na caixa "Precisa da sua atenção".

A tela mostra os botões **"Entrar como organizador / fornecedor / admin"**. Eles fazem login direto **só nessas contas de demo**, por um token de uso único com validade de 60 s, gerado pela API.

## Painel flutuante "Roteiro da demo"

- Fica num canto, pode ser recolhido.
- Mostra os passos do roteiro do vídeo com "próximo passo" e um link que leva direto à tela de cada passo.
- O progresso fica guardado no próprio navegador.

## Modo apresentação

O modo apresentação é uma chave no painel:
- cada toque ou clique mostra um círculo que se expande;
- notificações e toasts ficam maiores e duram mais;
- animações longas são encurtadas;
- a escala da fonte sobe para 110 %.

## Segurança

- **Nada disso pode funcionar em produção.** Teste isso: com `NODE_ENV=production`, as rotas não existem.
- O login de demo só funciona para as contas marcadas como demo no seed.
- O token é de uso único e curto.

## Verificação

- API: build, test e test:integration (banco `.../eventos_test_f702`).
- Front: build e lint.
- E2E: montar o cenário → entrar como organizador → seguir 3 passos do roteiro.
- **A memória do PC está apertada:** rode só os e2e novos.
