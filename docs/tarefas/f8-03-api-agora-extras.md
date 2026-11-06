# Tarefa f8-03 — API: Combina Agora (frase, calculadora, combos, ofertas relâmpago, modo demo e seed)

Executor: Antigravity3

Branch: `tarefa/f8-03-api-agora-extras` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f8-03-api-agora-extras-relatorio.md`. **Só `api/`.**
Especificação: `docs/combina-agora.md`.

**Não crie modelos: o schema é da f8-01.**
- Quando o relatório da f8-01 tiver "SCHEMA PRONTO", faça `git merge tarefa/f8-01-api-agora-nucleo`.
- Até lá, faça as partes puras (frase, calculadora, combos), com testes.
- Antes de entregar, faça `git merge` da f8-01 de novo.

**Combos e calculadora:** `GET /agora/combos` e `POST /agora/calcular`, com as regras da especificação. Lógica pura e testada.

**`POST /agora/interpretar`:** recebe uma frase em PT-BR e devolve um rascunho.
- **Pessoas:** número ou por extenso até 50 ("pra 8", "umas 10 pessoas").
- **Categorias**, por sinônimos: pizza, esfiha, hambúrguer, cerveja, chopp, refri, gelo, carvão, carne, bolo, docinho, som, caixa de som, bar, mesa, reserva…
- **Horário:** "agora", "em 1 hora", "às 19h", "19:30", "hoje à noite".
- **Modo:**
  - "aqui em casa" ou "entregar" → ENTREGA;
  - "buscar" ou "retirar" → RETIRADA;
  - "bar", "mesa" ou "reserva" → RESERVA.
- Pelo menos 30 casos de teste com frases reais.

**Ofertas relâmpago:**
- CRUD do fornecedor: até 3 ativas, validade de 15 min a 4 h;
- `GET /agora/ofertas`, só as ofertas no raio.

**Modo demo:**
- liga com `AGORA_DEMO=1` e nunca em produção (checagem no boot);
- fornecedores com `demo=true` aceitam pedidos em 3 a 8 s, avançam o status a cada ~10 s até CONCLUIDO e respondem chamados com preço;
- implemente como um serviço que reage a eventos ou cron. Fica desligado nos testes, exceto no teste dele.

**Seed** (no seed existente, idempotente):
- 6 a 8 fornecedores do Agora em bairros reais do seed: pizzaria, adega/bebidas com gelo, hamburgueria, bar com reserva de mesa, confeitaria, açougue/churrasco e locação de som;
- cardápios bonitos e realistas: 5 a 12 itens cada, com preço em reais e tempo de preparo;
- alguns fornecedores com `demo=true`;
- disponibilidade aberta até 23h59;
- 2 ofertas relâmpago;
- histórico de pedidos concluídos e avaliados, para os selos aparecerem.

Não atualize `CONTAS-DE-TESTE.local.md`: só o seed. O coordenador atualiza o arquivo local.

Documente `AGORA_DEMO` em `docs/deploy.md` e no `api/.env.example`.

**Testes:**
- unitários: frase, calculadora, ofertas;
- integração: ofertas no raio e o modo demo aceitando sozinho, com relógio falso.

Banco `.../eventos_test_f703`. `build`, `test` e `test:integration` precisam passar.
