# Tarefa f8-02 — API: Combina Agora (pedido aberto, link da galera, avaliação e selos)

Executor: Antigravity2

Branch: `tarefa/f8-02-api-agora-grupo` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f8-02-api-agora-grupo-relatorio.md`. **Só `api/`.**
Especificação: `docs/combina-agora.md`.

**Não crie modelos: o schema é da f8-01.**
- Quando o relatório da f8-01 (na branch `tarefa/f8-01-api-agora-nucleo`) tiver "SCHEMA PRONTO", faça `git merge tarefa/f8-01-api-agora-nucleo`.
- Enquanto isso, escreva a lógica pura e os testes unitários.
- Se precisar de campo novo, peça no relatório. Não altere o schema por conta própria.
- Antes de entregar, faça `git merge` da f8-01 de novo.

Implemente em submódulos ou serviços próprios dentro de `agora`, para não conflitar com a f8-01.

**Pedido aberto (chamado):**
- criar para 2 a 8 fornecedores abertos;
- cada fornecedor responde "aceito por R$ X";
- o primeiro aceite dentro do orçamento vence, em transação. Teste a concorrência com duas respostas simultâneas;
- o vencedor vira um `PedidoAgora` ACEITO e os outros são avisados;
- expira em 10 min;
- socket `agora:chamado`.

**Link da galera:**
- grupo, com convite público por código aleatório;
- entrar com apelido, votar, marcar presença e preferência, com prazo;
- divisão da conta (manual ou por igual), marcando quem já acertou;
- happy hour da empresa: limite por pessoa e resumo para reembolso;
- rotas públicas com throttle rígido e sem dados pessoais;
- token de participante guardado como hash;
- socket `agora:grupo`.

**Avaliação de 10 segundos:**
- duplo-cego, com etiquetas fixas;
- entra na nota média do fornecedor e na reputação do organizador, onde elas já são calculadas (avaliações de contratação + Agora).

**Selos:**
- `RESPONDE_RAPIDO`, `SUPER_FORNECEDOR`, `ORGANIZADOR_CONFIAVEL` e o contador de cancelamentos em cima da hora;
- aparecem onde a reputação já aparece (loja, comparador, solicitação do fornecedor) e em `/agora/abertos`.

**Testes:**
- unitários: divisão, selos, regras do voto e do prazo;
- integração:
  - chamado com dois fornecedores;
  - convite público de ponta a ponta;
  - o token de outro grupo não funciona;
  - a avaliação é revelada.

Banco `.../eventos_test_f702`. `build`, `test` e `test:integration` precisam passar.
