# Relatório f9-14 — Moodboard do evento e Combina Combo

Executor: OpusDesign · Branch: `tarefa/f9-14-moodboard-combo` (com `origin/main` mesclada duas vezes, Next 16.4.6)

## O que foi feito

### API
- **Migration** `20261106080254_moodboard_combo`: tabelas `itens_moodboard`, `combos`, `participantes_combo`;
  `solicitacoes.combo_id` e `solicitacoes.moodboard_anexado`; novos tipos de notificação `COMBO_CONVITE` e `COMBO_ATUALIZADO`.
  A migration vem depois da `modo_dia_d` da main; no merge mantive os dois lados do schema e dos tipos.
- **Moodboard** (`modules/moodboard`):
  - salvar, listar, anotar (até 140 caracteres), reordenar e remover;
  - `GET /moodboard/salvas` alimenta os corações;
  - `GET /solicitacoes/:id/moodboard` dá ao fornecedor acesso só de leitura.
- **Combos** (`modules/combos`):
  - o fornecedor cria o combo e convida 1 ou 2 parceiros;
  - o parceiro aceita (escolhendo o próprio serviço ou pacote), recusa ou sai;
  - o criador convida ou encerra;
  - rotas públicas `GET /combos` (por município ou fornecedor) e `GET /combos/:id`;
  - `POST /combos/:id/solicitar` cria **uma solicitação por parceiro**, todas com o mesmo `comboId`, numa transação.
  - A proposta indica o desconto do combo.
- **Segurança:**
  - IDOR: evento de outro organizador ou item de outro evento respondem 404.
  - Fornecedor recebe 403 no moodboard do evento.
  - Membro da equipe só lê.
  - Só entram fotos públicas (com descrição) de fornecedores aprovados.
  - O fornecedor só vê o moodboard das solicitações dele com `moodboardAnexado`.
  - Combo: desconto de 5 a 20% validado no servidor; item e capa precisam ser da própria loja ou de um parceiro.
  - Combo: só aparecem combos ATIVOS e participantes que aceitaram.
  - Combo: quando um parceiro sai, o combo é pausado.
  - Combo: um segundo pedido do mesmo evento ao mesmo combo responde 409.

### Front
- **Moodboard:**
  - coração na galeria do portfólio; com vários eventos, abre a escolha do evento;
  - mural em masonry em `/organizador/eventos/[id]/moodboard`, com arrastar e soltar e reordenação pelo teclado;
  - notas por foto e paleta de cores extraída por canvas, exibida em chips;
  - "Anexar moodboard" no pedido de orçamento;
  - seção "Moodboard do cliente", só leitura, na solicitação do fornecedor.
- **Combo:**
  - `/fornecedor/combos`: painel para montar o combo (busca de parceiros, desconto, capa) e para aceitar, recusar, sair ou encerrar;
  - `/organizador/combos/[id]`: página do combo com o total já com desconto e o formulário "Pedir orçamento às N lojas";
  - cartões com o selo "Combo" no Início do organizador, na loja do marketplace e na loja pública (`/fornecedores/loja/[id]`, onde levam ao cadastro).
- **Fechamento** (esta retomada):
  - combos no Início, que a main moveu para `features/inicio/inicio-organizador.tsx`;
  - combos na loja pública;
  - atalho "Combos" no Início do fornecedor, com `/fornecedor/combos` ligado ao item "Serviços" do menu;
  - **total do combo no comparador**, com faixa "Total do combo" e selo "Combo" nas propostas;
  - CSS de `combo-capa`, `combo-hero` e `moodboard-vazio`.

## Verificação
- API:
  - `npm run build` ok;
  - `npm test`: 559/559;
  - `test:integration` no banco `eventos_test_opusdesign`: `moodboard-combos` e `solicitacoes` passam.
- **Falha alheia à tarefa:** `orcamento-tarefas-agenda.spec.ts` (9 testes) falha também sem as minhas mudanças.
  - O teste cria um evento com data fixa `2026-11-20`, que já passou; cancelar esse evento devolve 400.
  - A correção é usar uma data relativa no teste. Fica para quem cuida de eventos.
- Front: `tsc`, `npm run lint` e `npm run build` ok, com Next 16.4.6 e sem `SecurityFatalError`.
- E2E, só o arquivo novo `e2e/testes/moodboard-combo.spec.ts`, na própria stack (`combina-e2e-opusdesign`): **4/4** (desktop e celular).
  - Moodboard: salva 3 fotos (via API), o mural mostra 3, o pedido sai com o moodboard anexado e o fornecedor vê as 3 fotos.
  - Combo: o fornecedor cria (via API), o parceiro aceita pela tela, o cliente pede pela tela e saem 2 solicitações com o mesmo `comboId`.

## Observações para o coordenador
- O painel "Roteiro da Demo", que veio da main com `DEMO_HABILITADA` na stack de e2e, cobre o canto inferior direito e bloqueia cliques. No meu spec ele começa recolhido (`localStorage combina_demo_recolhido=1`).
  - Sugestão: pôr essa chave no `addInitScript` de `e2e/testes/base.ts`, para todas as suítes. Não mexi lá para não conflitar com outros workers.
- Com outra stack de e2e rodando ao mesmo tempo, a máquina ficou sem fôlego: houve `ERR_CONNECTION_RESET` e formulários zerados antes da hidratação. Em série (`--workers=1`), tudo passa.
