# Relatório f7-24-design-perspectivas
Branch: tarefa/f7-24-design-perspectivas
Status: concluído

## Feito
- **Base comum** (`a19bccc`, `5214d63`, `cddeeda`, `f50be48`): os blocos usados por todas as telas logadas ganharam a linguagem da página inicial.
  - `Pagina`: título maior, descrição de contexto e ação principal à direita.
  - `Secao`: quadro de raio grande, com subtítulo e tons padrão, suave e destaque.
  - `Vazio`: ilustração grande em fundo suave, com convite à ação.
  - `Dados`: linhas com fio, valor mais forte e ajuste pela largura do quadro (container query).
  - `Selo`: status com ponto, sem depender só da cor.
  - `CartaoNumero`: o número é o protagonista.
  - `Paginacao`: botões em pílula.
  - Ações de perigo compactas; rótulos sem caixa alta.
  - Nova `ItemLista`: cartão todo clicável com bloco de data, título, detalhe, valor e status. No celular, valor e status descem para baixo do título.
- **Organizador:**
  - Meus eventos (`db8a8a6`).
  - Contratações (`5f9adab`).
  - Página do evento (`ccb792b`): contexto no cabeçalho, "Buscar fornecedores" como ação principal, colunas com pedidos e contratações (com contagem de propostas e valor) e detalhes ao lado.
  - Notificações (`477b566`).
  - Início: eventos com bloco de data; saiu "Sua conta", que repetia Conta.
- **Fornecedor:**
  - Início (`93c6420`, `cbb45f5`): quadro escuro com pedidos à espera, pré-reservas e agenda de hoje, com "Responder pedidos" como ação principal; pedidos logo abaixo; "Seu negócio" em quadros com ícone e descrição.
  - Pedidos recebidos (`a2d9419`): contagem dos que esperam proposta.
  - Detalhe do pedido (`afecaa0`): duas colunas, a mensagem em destaque e a proposta como quadro de destaque.
  - Financeiro (`6645cc5`).
  - Avaliações: `dl` válida.
- As demais telas (busca, loja, orçamento, tarefas, cronograma, equipe, conversas, conta, agenda, pacotes, serviços, portfólio, métricas) herdam a nova base: títulos, quadros, vazios, dados e status.

## Verificação
- front: `lint` 0 avisos; `tsc` ok; `build` ok. API não alterada.
- Script Playwright com API e banco isolados (`seed:demo`) percorrendo 33 telas do organizador e do fornecedor, em 1280 claro e 375 escuro:
  - "antes": 1 violação do axe (avaliações);
  - "depois": 0 violações, nenhum transbordo e nenhuma falha de carga.
- Capturas `antes-*` e `depois-*` por tela em `docs/design/capturas/f7-24/`.
- `ux-audit` e `accessibility-audit`: corrigi a `dl` inválida, as maiúsculas e o alvo do botão de perigo; ações e listas ficaram navegáveis por teclado, com foco visível.

## Desvios do pedido
- Não mexi nos controles nativos (data, hora, checkbox, arquivo, número), que estão com o Argon na f7-21.
- Não criei telas de carregamento em esqueleto novas: o `Carregando` com esqueleto já existia e continua nas listas com `Suspense`.
- Busca, loja, orçamento, tarefas, conversas e conta só receberam a base comum, sem redesenho próprio, por prioridade de tempo. Ficam para uma rodada seguinte, se o usuário quiser.

## Dúvidas
- No banco isolado, as fotos do portfólio aparecem quebradas porque os arquivos da semente não existem fora do volume do Docker; no compose devem aparecer normalmente.
