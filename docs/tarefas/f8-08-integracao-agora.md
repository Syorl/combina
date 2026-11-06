# Tarefa f8-08 — Integração final do Combina Agora + correções

Executor: Sonnet · Branch: `tarefa/f9-02-cupons-fidelidade` (continue nela; o coordenador junta tudo de uma vez)

1. Rode `git merge tarefa/f8-04-front-agora-cliente`, que está na versão mais nova (5c411f1). Resolva assim:
   - **API:** fique sempre com a versão da sua branch, que veio da `main`, onde a API já foi juntada e corrigida pelo coordenador. As rotas extras ficam em `agora-extras-*.controller.ts`.
   - **Front:**
     - tipos do cliente em `types/agora-cliente.ts`;
     - tipos do fornecedor em `types/agora.ts`;
     - ações unidas em `features/agora/actions.ts`;
     - `globals.css` e `dominio.ts` com os dois lados.
2. Bugs apontados no relatório da f8-04:
   - **`GET /agora/chamados/:id` dá 500:** `chamados.service.ts` seleciona `bairro.cidade`/`uf`, que não existem em `Bairro`. Use o município.
   - **Rota duplicada `GET /agora/fornecedores/:id/cardapio`:** deixe uma rota só, que devolva `{ fornecedor, itens }`, com os agregados de avaliação em cada item. Ajuste o front.
   - **Link da notificação de chamado atendido:** troque `/cliente/agora/pedidos/:id` por `/agora/pedidos/:id`.
   - **Acompanhamento do pedido:** o front espera `p.fornecedor` e a API devolve `perfilFornecedor`. Alinhe.
   - **Nas avaliações de itens de contratação:** só aceite o serviço/pacote **da solicitação que virou a contratação**, e não qualquer serviço do fornecedor.
3. Docker e e2e: `docker-compose.e2e.yml` liga `AGORA_DEMO=1` na stack de e2e. A API do e2e precisa rodar com o modo demo ligado. Mantenha a regra de nunca em produção: use uma variável própria de e2e, sem mudar `NODE_ENV` da imagem, se der.
4. Verificação:
   - API: build e test.
   - Integração só das suítes `agora|cupons|admin-agora|avaliac`.
   - Front: build e lint.
   - E2E: só `agora.spec.ts` e o de cupons.
   - **A memória do PC está apertada:** não rode a suíte inteira.
5. Responda: CONCLUÍDO f8-08.
