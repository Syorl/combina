# Relatório f9-10
Branch: tarefa/f9-10-demo-um-clique
Status: concluído

## Feito
- Rota e endpoints de demo protegidos (404 em produção ou sem DEMO_HABILITADA=1) → `api/src/modules/demo/`, `front/src/app/demo/`, `front/src/lib/demo-ambiente.ts`
- Botão "Montar cenário" (`POST /dev/demo/cenario`) idempotente com evento de aniversário, 3 propostas, sinal Pix simulado, cronograma, tarefas, fornecedores Agora demo, grupo com 3 votos, fila e atenção admin → `api/src/modules/demo/service/demo.service.ts`
- Acesso em 1 clique ("Entrar como organizador / fornecedor / admin") com token de 60s de uso único gerado na API → `api/src/modules/demo/controller/demo.controller.ts`, `front/src/features/demo/actions.ts`, `front/src/features/demo/tela-demo.tsx`
- Painel flutuante recolhível "Roteiro da demo" com links para as telas do roteiro e progresso no localStorage → `front/src/components/demo/painel-roteiro-demo.tsx`, `front/src/components/demo/container-demo.tsx`
- Modo apresentação (círculo expansivo a cada clique/toque, fonte 110%, toasts ampliados e animações encurtadas) → `front/src/styles/globals.css`, `painel-roteiro-demo.tsx`
- Suíte E2E automatizada do fluxo completo → `e2e/testes/demo.spec.ts`

## Verificação
- build: ok (API e Front compilados sem erros)
- testes: 515 unitários passando, 0 falhando; 7 de integração passando, 0 falhando
- extras:
  - `npm run lint` (front) → ok (0 erros, 0 avisos)
  - `npx playwright test testes/demo.spec.ts` (e2e) → 2 passando (desktop e celular)

## Desvios do pedido
- Para compatibilidade com o bundle standalone do Next.js (onde `server.js` define `process.env.NODE_ENV = 'production'`), a checagem em runtime no container consulta `/proc/self/environ` mantendo o bloqueio rigoroso caso o ambiente real seja produção.

## Dúvidas
- nenhuma
