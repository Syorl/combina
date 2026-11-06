# Tarefa f8-04 — Front: Combina Agora para o cliente (estilo iFood, de surpreender)

Executor: OpusDesign

Branch: `tarefa/f8-04-front-agora-cliente` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f8-04-front-agora-cliente-relatorio.md`. **Só `front/`.**
Especificação e contrato da API: `docs/combina-agora.md`.

A API está sendo feita em paralelo (f8-01, f8-02, f8-03):
- comece pelos tipos em `types/dominio.ts` e pelas telas, seguindo o contrato;
- quando as branches `tarefa/f8-01-api-agora-nucleo` e `tarefa/f8-03-api-agora-extras` tiverem relatório, faça `git merge` delas;
- teste de ponta a ponta e ajuste ao que a API realmente devolve.

Esta é a vitrine da apresentação: **quero me surpreender**. Use as skills de design.
- Visual do Combina: vidro, tokens, claro/escuro.
- Animações com Motion/LazyMotion, respeitando `prefers-reduced-motion`.
- Celular primeiro.
- Sem controles nativos: use `Selecao`, `CampoData`, `CampoHora` etc.
- Tudo pelo BFF: o token nunca vai ao navegador.

**Entrada:** botão **"Pra agora"** na home logada do organizador e na navegação. Rota `/agora`.

**Topo da tela:**
- campo **"O que você quer agora?"**: a frase vai para `interpretar` e volta como rascunho editável;
- microfone pela Web Speech API, quando o navegador tiver;
- **combos prontos** em cartões;
- **calculadora** de quantidades (pessoas × horas).

**Ofertas relâmpago:** numa faixa, com contagem regressiva.

**Abertos perto:**
- alterna entre lista e um mapa simples com pontinhos por distância (pode ser SVG/CSS, sem serviço de mapa externo);
- filtros por categoria e modo;
- em cada fornecedor: selos, estrelas, "fecha às 23h", tempo de preparo e taxa.

**Cardápio estilo iFood:**
- cabeçalho com capa e logo do fornecedor;
- seções por categoria; cada item com foto e + / −;
- reservas de mesa por horário, com as vagas;
- **carrinho** fixo embaixo no celular, com resumo, taxa e total.

**Acompanhamento ao vivo (socket), depois de pedir:**
- primeiro, "aguardando o fornecedor" com cronômetro de 10 min;
- depois, a linha do tempo Aceito → Preparando → A caminho/Pronto → Concluído, com animações;
- recusado ou expirado: estado próprio, com "tentar outro fornecedor".

**Pedido aberto:**
- escolher de 2 a 8 fornecedores abertos e mandar;
- tela com "3 viram · 1 respondeu · faltam 6 min" e, no fim, o vencedor.

**Outros:**
- **Repetir o último**, na entrada;
- **Meus pedidos Agora**, em lista;
- **Avaliação de 10 segundos** ao concluir: estrelas + etiquetas em chips.

**Verificação:** build e lint. Teste e2e em 375 e 1280 px cobrindo frase → combo → cardápio → carrinho → pedido → aceite pelo modo demo → acompanhamento até concluído → avaliação.
