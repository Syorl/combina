# Relatório f9-15 — Revisão de segurança da leva f8/f9 + bug dos favoritos

## Bug dos favoritos
- Causa: `bairro` é uma relação (objeto) e o repository devolvia o objeto inteiro; o front renderizava "[object Object]".
- Correção: repository seleciona `bairro: { nome }` e o service devolve só o nome (texto ou `null`).
- Achado extra: a resposta de `/favoritos` expunha `usuarioId` do fornecedor; removido.
- Teste de integração novo em `avaliacoes-favoritos.spec.ts` (bairro como texto, sem `usuarioId`).

## Revisão de segurança (correções, com testes em `api/tests/integration/seguranca-leva-f8-f9.spec.ts`)
- **Privacidade no Agora** (pedidos, chamados, grupos, gateway de socket, serviços de cliente/fornecedor): novo `util/privacidade-pedido.ts` evita devolver dados pessoais/endereço antes da hora.
- **Convites públicos** (`/agora/convite/*`, `/convite/*`): ajustes no controller e no service de convidados; rotas BFF de entrar/presença/voto e a página `/convite/[codigo]` ajustadas.
- **Favoritos**: ver acima.
- Modo demo: já bloqueado em produção (`env.validation.ts` e `modo-demo.service.ts`; só a stack e2e liga, com `AGORA_DEMO_E2E=1`). Sem mudança.

## Risco aceito / não alterado
- Itens da lista sem achado (CSP/`camera=(self)`, uploads, cupons, admin do Agora) não precisaram de mudança de código nesta leva.

## Verificação
- API: `npm run build` ok; `npm test` 53 suítes / 542 testes ok.
- Integração (suítes afetadas: seguranca-leva-f8-f9, avaliacoes-favoritos, convidados-rsvp-checkin): 3 suítes / 27 testes ok.
- Front: `npm run build` e `npm run lint` ok.
- e2e: não rodado (nenhum teste e2e novo nesta tarefa).
