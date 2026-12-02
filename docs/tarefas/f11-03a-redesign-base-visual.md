# Tarefa f11-03a: redesign, fase A — nova base visual "Convite de festa"

Executor: Antigravity2 (Gemini 4 Neon)
Branch: `tarefa/f11-03a-redesign-base` (a partir da `main`)
Siga o `AGENTS.md`. O relatório vai em `docs/tarefas/f11-03a-redesign-base-relatorio.md`. **Só front.**

## Por que mudar

Hoje o Combina tem o visual padrão de app de entrega e logística:
- vermelho iFood (`#d9381e`) sobre fundo cinza;
- a fonte Plus Jakarta;
- cartões brancos iguais, todos com o mesmo arredondado e a mesma sombra cinza.

O usuário viu um app de logística quase igual. O Combina é sobre **festa e evento**. O visual novo precisa parecer um convite, e não um painel de entregas.

Esta fase troca **só a base**: tokens, fontes, a casca de navegação e os componentes de `components/ui`. Assim, todas as telas mudam juntas.

- **Não reescreva páginas.** A fase B faz isso por área.
- Mantenha os nomes das variáveis CSS que as telas usam (`--color-combina-*`) e troque só os valores. Os nomes novos ficam como aliases.

## Tokens (claro / escuro)

| Papel | Claro | Escuro | Uso |
|---|---|---|---|
| papel (fundo) | `#F6F3FA` lilás-papel | `#14101C` | fundo da página, **sem cinza neutro** |
| superfície | `#FFFFFF` | `#1E1828` | folhas e cartões |
| tinta (texto/escuro) | `#22163A` ameixa | `#F1ECF8` | texto, botão secundário, barra |
| festa (primária do CLIENTE) | `#D6246E` pink | `#FF6FA8` | ações principais do organizador/cliente |
| maré (primária do FORNECEDOR) | `#0E8C82` verde-água | `#4FD1C5` | ações principais na área do fornecedor |
| serpentina (destaque) | `#FFC23D` amarelo | `#FFC23D` | estrelas da nota, selos, "novo"; **nunca** como texto sobre branco |

Regras:
- **A cor diz o perfil.** Defina `--cor-acao` por área: a área do organizador e a do Agora cliente usam "festa"; `/fornecedor/*` usa "maré"; `/admin` usa "tinta".
  - Implemente pelo atributo `data-perfil` no layout de cada área.
  - Isso é informação: quem alterna entre perfis sabe na hora onde está.
- **Muted e bordas:** derive tons da tinta, nunca cinza puro. Muted: `#6B5F80` / `#B3A8C6`. Borda: `#E6DFF0` / `#2E2540`.
- **Contraste:** todo texto precisa de AA. Confira pink e verde-água sobre branco; se não passar, escureça.
- **Status** (sucesso, aviso, erro, info): mantenha, ajustando o matiz para harmonizar.

## Tipografia

- **Títulos:** Bricolage Grotesque (variável, peso 600–800, opsz). É a personalidade da marca.
  - Títulos grandes com tracking levemente negativo (−0,02em).
- **Texto e interface:** Instrument Sans (400/500/600).
- **Fontes locais:** baixe as duas como woff2 do Google Fonts para `src/app/fonts/` e use `next/font/local`, como já é feito hoje. Remova a Jakarta.
- **Escala:** 12 / 14 / 16 / 18 / 22 / 28 / 36 / 48. O texto corrido fica em 16 px, com linha de 1,55.
- **Proibido:**
  - rótulos em CAIXA ALTA espaçada acima de títulos;
  - destacar só uma palavra do título com outra cor;
  - setas "→" no texto dos botões.

## Formas, profundidade e o elemento-assinatura

- **Arredondado por hierarquia**, não um valor só:
  - folhas grandes e modais: 28 px;
  - cartões: 18 px;
  - campos e botões: 12 px;
  - chips e selos: em pílula.
- **Sem sombra cinza difusa nos cartões.**
  - Cartão em repouso: superfície com borda de 1 px na cor da borda.
  - Cartão clicável, no hover ou foco: borda na `--cor-acao` e leve translate −2 px.
  - Modais e menus: sombra tingida de ameixa (`rgba(34,22,58,.18)`).
- **Elemento-assinatura: o "ingresso".** Um componente `Ingresso`, para cartões de evento, pedido e contratação.
  - **Dois corpos separados por um picote:** linha tracejada vertical com dois recortes semicirculares, feitos com mask/radial-gradient.
  - **O canhoto à esquerda** traz a data grande, com o dia em Bricolage 36 e o mês por extenso abreviado, em minúsculas.
  - **No celular,** o picote vira horizontal.
  - **Gaste a ousadia só aqui.** O resto fica calmo.
- **Selo de nota (`SeloNota`, se a f11-01 ainda não tiver criado):** estrela serpentina, nota em Bricolage 600 e o total em muted.

## Casca de navegação (`components/layout/navegacao.tsx` e cia.)

- **Celular:** barra inferior fixa com 4 destinos e o botão central elevado **"Agora"**, um círculo na `--cor-acao` com ícone de raio.
  - Respeite o safe-area e os alvos de 44 px (f10-01).
- **Desktop:** um trilho lateral esquerdo, recolhível, com ícone e rótulo, no lugar da barra superior larga.
  - A busca Ctrl+K e o menu da conta ficam no topo do conteúdo.
  - O menu da conta mostra a nota do usuário (f11-01).
- **Topo das páginas (`pagina.tsx`):** título em Bricolage 28/36, alinhado à esquerda, com a ação principal à direita. Sem eyebrow.
- **Migalhas e voltar:** mantenha o que a f10-04 fez (pode estar em merge paralelo; não remova).

## Componentes de `components/ui` a restilizar

Botão (primário, secundário, fantasma, perigo), campo e select, chip, aba, toast, folha inferior, modal, vazio, carregando (skeleton tingido de lilás) e badge.

Os vidros (`--vidro-*`) continuam, mas tingidos de lilás.

## Movimento

- **Um momento orquestrado só:** o picote do ingresso "rasga" levemente, em 120 ms, quando o pedido é confirmado. Fora isso, só transições que respondem ao toque.
- Respeite `prefers-reduced-motion`.

## Verificação

- Front: build e lint.
- Rode o app e tire prints em 375 px e 1280 px, claro e escuro, de:
  - home;
  - lista de eventos do organizador;
  - painel do fornecedor;
  - Agora cliente;
  - um modal.
- Salve os prints em `docs/redesign/fase-a/` e confira contraste e foco visível.
- E2E: rode a suíte existente de navegação (`navegacao*.spec.ts`) na sua stack. Seletores por texto e papel não podem quebrar.
