# Tarefa f11-01 — Reputação nos dois sentidos, sempre visível (estilo Uber/iFood)

Executor: Antigravity (Gemini 4 Neon)
Branch: `tarefa/f11-01-reputacao-dois-lados` (a partir da `main`)
Siga o `AGENTS.md`. O relatório vai em `docs/tarefas/f11-01-reputacao-dois-lados-relatorio.md`. Mexe na API e no front.

## O que já existe

Não refaça o que já existe; reaproveite.
- `Avaliacao`, das contratações: tem `autor ORGANIZADOR|FORNECEDOR`, é dupla-cega e o lado revelado aparece depois.
  - Fica em `api/src/modules/avaliacoes/`.
- `AvaliacaoAgora`, dos pedidos do Agora: tem `autorPapel`, nota de 1 a 5 e etiquetas.
- O fornecedor já tem média na vitrine.

## O que falta: a nota do CLIENTE e a nota "fixa" na tela

1. **Reputação do cliente (organizador).**
   - Calcular a média e o total das avaliações que fornecedores deram a ele, somando contratações e pedidos do Agora.
   - Contar só as avaliações reveladas.
   - Com menos de 3 avaliações, mostrar "Novo no Combina" em vez da nota.
   - Endpoint: `GET /usuarios/:id/reputacao`, com regras de autorização:
     - **o fornecedor** só vê a reputação de um cliente que tem solicitação ou pedido com ele;
     - **o próprio usuário** vê a dele;
     - **o admin** vê a de todos.
   - Devolve só a média, o total, as 3 etiquetas mais frequentes e o "membro desde". Nada de comentários com dados pessoais.
2. **Reputação do fornecedor.** Mesmo formato, somando contratações e Agora. É pública, como já é na vitrine.
3. **Selo de nota no front.** Componente `SeloNota`: ★ 4,9 · 128 avaliações, ou "Novo".
   - **Avatar/menu do topo:** cada usuário vê a própria nota ali, como no Uber.
   - **Fornecedor:** ao lado do nome do cliente em solicitações recebidas, pedidos do Agora (fila e detalhe), conversas e contratações.
   - **Cliente:** ao lado do fornecedor em cards, loja, propostas, comparador e conversas.
   - **"Minha reputação":** em Conta, uma página para cada perfil, com distribuição de estrelas, etiquetas e dicas de como melhorar.
4. **Fluxo de avaliar fácil.** Depois que a contratação ou o pedido termina, os dois lados recebem um cartão "Avalie X" com estrelas grandes e etiquetas de 1 toque. Confira se o fornecedor consegue avaliar o cliente no front; se faltar a tela, crie.
5. **Seed/demo.** Os usuários de teste e o modo demo precisam ter notas variadas para a apresentação.

## Segurança

- IDOR: não deixe o fornecedor consultar a reputação de qualquer usuário.
- A nota não pode ser enviada pelo cliente; é sempre calculada no servidor.
- Não vazar avaliações ainda ocultas.

## Verificação

- **API:** build, `npm test` e `npm run test:integration`. Use o banco `.../eventos_test_neon1` e crie-o se precisar. Escreva testes de integração da autorização do endpoint.
- **Front:** build e lint.
- **E2E:** teste novo na sua própria stack (f9-12), rodando só ele. O fornecedor vê o selo do cliente na solicitação, e o cliente vê a própria nota no menu.
