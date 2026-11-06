# Tarefa f8-05 — Front: painel "Combina Agora" do fornecedor

Executor: Sonnet

Branch: `tarefa/f8-05-front-agora-fornecedor` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f8-05-front-agora-fornecedor-relatorio.md`. **Só `front/`.**
Especificação e contrato: `docs/combina-agora.md`.

A API está em paralelo (f8-01, f8-02, f8-03):
- comece pelo contrato;
- quando as branches da API tiverem relatório, faça `git merge` delas e teste de ponta a ponta.

**Tipos:** a f8-04 está criando os tipos do Agora em `types/dominio.ts`. Para não conflitar, coloque os seus em `types/agora.ts`. O coordenador une depois.

Crie a **subcategoria "Combina Agora"** no menu do fornecedor (`/fornecedor/agora`), no estilo do painel de loja do iFood.

**Abertura da loja:**
- botão grande **"Estou aberto agora"**, que liga e desliga com animação;
- "aberto até", raio e capacidade de pedidos simultâneos;
- entrega/retirada, taxa e pedido mínimo.

**Cardápio de pronta entrega:**
- criar, editar e pausar itens: foto (`CampoArquivo`), preço (`CampoMoeda`), unidade, categoria, tempo de preparo, estoque do dia;
- **reservas** de mesa, com horários e vagas.

**Fila de pedidos em tempo real** (socket + push):
- o pedido chega com **som** curto (com opção de silenciar) e **contagem regressiva** de 10 min;
- aceitar ou recusar (com motivo) num toque;
- avançar o status;
- cancelar, avisando que conta na reputação.

**Chamados (pedido aberto):**
- responder "aceito por R$ X" dentro do prazo;
- aviso quando outro fornecedor levou.

**Ofertas relâmpago:** criar (até 3), com validade, e ver as ativas.

**Resumo do dia:**
- pedidos, faturamento simulado e tempo médio de aceite;
- selos, e como conquistar cada um.

**Visual:** o do Combina (vidro, tokens, claro/escuro), acessível, em celular e computador, sem controles nativos.

**Verificação:** build e lint. Teste e2e em 375 e 1280 px: o fornecedor abre a loja, cadastra um item com foto, recebe o pedido de um cliente, aceita e avança até concluído.
