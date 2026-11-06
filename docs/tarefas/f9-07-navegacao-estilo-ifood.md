# Tarefa f9-07 — Navegação e posição dos botões no estilo iFood

Executor: Opus3

Branch: `tarefa/f9-07-navegacao-ifood` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-07-navegacao-ifood-relatorio.md`. **Só `front/`.**
Contexto: `docs/ideias-brainstorm.md` (U2, U3, U5, U7, U10) e `docs/combina-agora.md`.

O usuário quer que a usabilidade e o **lugar dos botões** lembrem o iFood: o app fica familiar logo de cara. Use os padrões de interação dele **sem copiar a marca**: nada de logo, cores, ícones próprios ou textos do iFood. A identidade continua a do Combina.

## Celular (prioridade)

**Barra inferior fixa**, com 5 itens e ícone + rótulo:
- **Organizador:** Início · Agora · Busca · Pedidos · Perfil.
- **Fornecedor:** Início · Pedidos (com o contador da fila do Agora) · Cardápio/Serviços · Conversas · Perfil.
- **Admin:** Painel · Fila · Agora · Usuários · Mais.

Regras da barra:
- área segura do iPhone (`env(safe-area-inset-bottom)`);
- esconde ao rolar para baixo e volta ao rolar para cima;
- contador de conversas e pedidos não lidos.

**Topo do Início (organizador):**
- endereço/bairro atual com seta: abre uma folha para trocar o bairro;
- sino de notificações à direita;
- barra de busca grande logo abaixo, que abre a busca global da f9-03 (ou, até ela chegar, uma rota de busca);
- carrossel de **categorias em ícones redondos** (Agora, Buffet, Bebidas, Decoração, Música, Espaço…);
- faixa de banners: ofertas relâmpago e destaques da home;
- seções horizontais: "Abertos agora perto de você", "Mais bem avaliados", "Seus favoritos" e "Peça de novo";
- lista vertical de fornecedores em cartões: logo, nome, nota, categoria, distância, tempo e taxa.

**Loja/cardápio:**
- capa, logo sobreposta, nota, tempo e taxa no topo;
- abas de seção que ficam presas no topo ao rolar e rolam a página até a seção (scroll-spy);
- item abre em folha inferior: foto, descrição, quantidade com − / + e observação;
- botão principal **fixo embaixo**: "Adicionar • R$ 49,90".

**Barra do carrinho/sacola:**
- flutua acima da barra inferior sempre que houver itens: "Ver sacola • 3 itens • R$ 120,00";
- fica no mesmo lugar em todas as telas.

**Botão de ação principal** de cada tela (enviar, aceitar, pagar sinal, salvar):
- sempre **embaixo, de largura cheia**, no alcance do polegar;
- ações secundárias ficam no topo ou num menu ⋯.

**Pedidos:**
- abas "Em andamento" e "Histórico";
- cartão com status colorido;
- botões "Acompanhar", "Avaliar" e "Pedir de novo" no próprio cartão.

**Perfil:** lista com ícones (Meus dados, Endereços/bairros, Favoritos, Cupons, Notificações, Ajuda, Sair).

## Computador

- Topo com logo, bairro, busca no centro, sino, sacola e avatar.
- Mesma ordem de seções do Início, em grade.
- A sacola abre como painel lateral à direita.
- A barra inferior não aparece.

## Regras gerais

- **Folhas inferiores** (`Folha`) para escolhas rápidas no celular e modal no computador.
- Esc e o gesto de voltar sempre fecham.
- **Desfazer** em vez de confirmar nas ações reversíveis (toast de 5 s).
- Alvos de toque de pelo menos 44 px.
- Animações com Motion, respeitando `prefers-reduced-motion`.
- Visual do Combina: vidro, tokens, claro/escuro.

## Conflitos

Outros workers estão mexendo em telas do Agora (f8-04, f8-05, f8-06) e em convidados/busca (f9-01, f9-03). Por isso:
- concentre a mudança em **layout, navegação e componentes compartilhados**: barra inferior, topo, `BarraSacola`, `AcaoPrincipalFixa`, cartões e carrosséis;
- reorganize o Início e o Perfil;
- deixe as telas do Agora usarem esses componentes depois. O coordenador faz a integração ao juntar as branches;
- deixe as rotas do Agora (`/agora`, `/fornecedor/agora`) já apontadas na barra.

## Verificação

- Build e lint.
- E2E da navegação: barra inferior em 375 px, topo em 1280 px, a sacola aparece com item e some vazia.
- Os e2e existentes continuam verdes. Atualize os seletores quando a navegação mudar.
