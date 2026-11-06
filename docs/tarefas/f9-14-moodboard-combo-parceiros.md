# Tarefa f9-14 — Moodboard do evento e "Combina Combo" (pacotes de parceiros)

Executor: OpusDesign

Branch: `tarefa/f9-14-moodboard-combo` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-14-moodboard-combo-relatorio.md`. API e front.
Ideias N3 e N4 de `docs/ideias-brainstorm.md`. **Quero me surpreender no visual:** use as skills de design.

## Moodboard do evento

- **Montar:** o organizador salva fotos do portfólio dos fornecedores, com um coração na galeria, num moodboard do evento.
  - Grade em estilo mural (masonry), arrastar para reordenar, com teclado acessível.
  - Notas curtas por foto, até 140 caracteres.
  - Paleta de cores extraída das fotos no navegador (canvas), com cores dominantes mostradas como chips.
- **Usar:** ao pedir orçamento, "Anexar moodboard" envia o link do moodboard. O fornecedor da solicitação vê o moodboard, só para leitura.
- **Compartilhar:** link só para leitura com a equipe do evento (membros).
- **Segurança:**
  - IDOR;
  - só fotos públicas de portfólio de fornecedores aprovados;
  - o fornecedor só vê o moodboard anexado às solicitações dele.

## Combina Combo (pacotes de parceiros)

- **Montar o combo:** um fornecedor convida 1 ou 2 parceiros, por exemplo buffet + bebidas + som. Os parceiros aceitam pelo app e o combo fica com:
  - nome;
  - descrição;
  - o serviço ou pacote de cada parceiro;
  - desconto do combo (5–20%);
  - capa.
- **Para o cliente:** o combo aparece na home e nas lojas dos parceiros, com o selo "Combo". Ao pedir orçamento do combo, sai **uma solicitação para cada parceiro**, ligadas pelo mesmo `comboId`. Cada parceiro manda a própria proposta com o desconto do combo indicado.
- **Comparador:** o comparador mostra o total do combo.
- **Sem pagamento real:** só o registro.
- **Segurança:**
  - só os parceiros que aceitaram aparecem;
  - qualquer parceiro pode sair, e aí o combo é pausado;
  - o desconto é validado no servidor.

## Verificação

- API: build, test e test:integration (banco `.../eventos_test_opusdesign`; crie se precisar).
- Front: build e lint.
- E2E:
  - moodboard: salvar 3 fotos → anexar no pedido → fornecedor vê;
  - combo: criar → parceiro aceita → cliente pede orçamento → duas solicitações.
- Use a própria stack de e2e (f9-12) e rode só os testes novos.
