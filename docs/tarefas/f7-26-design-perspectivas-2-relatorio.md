# Relatório f7-26-design-perspectivas-2
Branch: tarefa/f7-26-design-perspectivas-2
Status: concluído

## Feito
- **Busca** (`5a5a189`, `86f28fe`):
  - Cabeçalho com o local como contexto, "Mudar local" e alternância Lista/Mapa em segmento.
  - Barra de busca única e chips de categoria com ilustração (sem o painel de filtros e o select).
  - Contagem de resultados e grade de 3 colunas.
  - Cartões mais compactos: "a partir de R$" em destaque, nota com número de avaliações, distância, selos e cancelamentos.
  - "Sem resultado" com sugestões: limpar a busca, todas as categorias, todas as cidades.
- **Loja logada** (`dd37119`):
  - Atalhos de seção e "Sobre" como texto de abertura, com fatos em chips e o mapa recolhível.
  - Serviços em quadros e avaliações com avatar, nota, critérios e resposta.
  - Lateral fixa no computador com "Pedir orçamento" (preço a partir de) e as datas livres; no celular, botão fixo "Pedir orçamento".
- **Orçamento** (`23e4889`, `113871b`):
  - Painel com anel do teto (âmbar a partir de 85%, vermelho ao estourar, tracejado sem teto) e números grandes de teto, gasto e saldo.
  - Barras por categoria e gastos com ícone da categoria e valor em destaque.
  - Lançar gasto e teto lado a lado no computador.
- **Tarefas** (`2cbe323`): quadro em 3 colunas (pendentes, em andamento, concluídas) com contagem, barra de progresso, prazo atrasado em vermelho e responsável; nova tarefa ao lado.
- **Cronograma** (`22ebefa`): linha do tempo agrupada por dia, com a hora em destaque, ponto na linha (contratação em azul) e o formulário ao lado.
- **Conversas** (`aa8b78e`):
  - Bolhas (as minhas em terracota) e separadores "Hoje", "Ontem" e data.
  - Mensagens agrupadas por autor, com avatar só na última do grupo.
  - Hora e tiques de enviada/lida dentro da bolha, com texto para leitor de tela.
  - Campo em pílula com botão redondo e indicador "Ao vivo".
- **Conta** (`9b0235e`, `113871b`):
  - Hub com cartão de identidade (tipo de conta, nome, e-mail e foto).
  - Áreas com ícone e descrição: segurança, notificações, privacidade, pagamentos e atalhos do perfil.
  - Dados editáveis, aparência e indicação organizados; a aba "Perfil" virou "Visão geral".

## Verificação
- front: `lint` 0 avisos; `tsc` ok; `build` ok. API não alterada.
- Playwright com API e banco isolados (`seed:demo`), 14 telas (busca, busca no mapa, busca sem resultado, loja, orçamento, tarefas, cronograma, conversas, conversa, conta e subpáginas), em 1280 claro e 375 escuro: 0 violações do axe (WCAG 2.2 AA) e nenhum transbordo.
- O "antes" saiu de um build do código da base (`6fee484`), restaurado temporariamente.
- `ux-audit` e `accessibility-audit`:
  - ações de perigo nomeiam o item;
  - estados não dependem só da cor (ponto e texto, "Atrasada:", tiques com `sr-only`);
  - barra de progresso com `role="progressbar"`;
  - o anel do orçamento tem rótulo;
  - render do chat puro (lint `react-hooks/purity`).
- Capturas `antes-*` e `depois-*` em `docs/design/capturas/f7-26/`.

## Desvios do pedido
- Anexos no chat: o chat atual não tem anexos (só texto), então não havia o que redesenhar; ficou registrado.
- A lista de conversas manteve a estrutura (avatar, prévia, não lidas, arquivar arrastando), que já estava no padrão; o redesenho foi no chat.
- Não mexi nos controles nativos (Argon, f7-21); a busca deixou de usar o select de categoria e passou a usar chips.

## Dúvidas
- nenhuma
