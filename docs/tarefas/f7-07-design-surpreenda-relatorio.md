# Relatório f7-07-design-surpreenda
Branch: tarefa/f7-07-design-surpreenda (criada da `main` em 041311f)
Status: concluído (página inicial pública + loja; jornada e onboarding ficaram para outra rodada, ver Desvios)

## Feito
- **Página inicial pública** (commit `edd7a53`) → `app/page.tsx`, `features/inicio/{encontro,cenas,historia}.tsx`, `features/inicio/inicio.css`.
  - Abertura "o encontro": os dois círculos do logo em escala de palco deslizam um até o outro na carga e o selo "Combinou." aparece. É o único movimento sem ação do usuário. Título de 64 px (40 px no celular), cabeçalho de vidro fixo.
  - "Que festa é a sua?": três cenas SVG próprias (festa, casamento com as alianças entrelaçadas = círculos do logo, corporativo), com realce no computador (só ponteiro fino).
  - "Do pedido à festa": rolagem guiada só em CSS. Um celular preso ao lado troca de tela (pedido → propostas → conversa → contratado) conforme o passo lido, por `view-timeline`. No celular, sem suporte ou com movimento reduzido, cada passo mostra a própria tela, parada.
  - Garantias com ícones, categorias ilustradas, chamada para fornecedor com os círculos ao fundo.
- **Loja** (commit `a925bff`) → `features/marketplace/capa-loja.tsx`, `styles/globals.css`: paralaxe leve da capa guiada pela rolagem (CSS). O contêiner passou a usar `overflow: clip` (com `hidden` a timeline não anda).
- **Sistema visual documentado** (commit `a9da19d`) → `docs/design/combina/README.md` §1.9 (assinatura dos círculos, regras de scroll-driven, a armadilha do `overflow`, escala de títulos de marketing).

## Verificação
- front: `lint` 0 avisos; `build` ok. API não alterada.
- **JS da primeira carga** (`/`, gz): 191,1 kB antes → 191,1 kB depois (+0; tudo é servidor + CSS).
- Lighthouse 12.6 em `/`: celular 94 desempenho / 100 acessibilidade / 100 boas práticas / 100 SEO (LCP 3,0 s simulado, CLS 0); computador 99/100/100/100. Referência numa página não alterada (`/auth/login`): 95 e LCP 2,9 s, ou seja, o LCP é do app todo, não desta página.
- Navegador (Playwright): 375 e 1280, claro e escuro, sem rolagem horizontal nem erros. História: em cada passo só a tela dele fica visível (opacidades 1/0/0/0 → 0/0/0/1); com `prefers-reduced-motion` o palco some e valem as telas soltas. Paralaxe: a capa desce 15 px a cada 250 px rolados; com movimento reduzido, `transform: none`. Teclado: ordem lógica (logo → acesso → CTAs → cenas → fornecedor), foco de 2 px sempre visível e não coberto pelo cabeçalho fixo.
- Capturas em `docs/design/capturas/f7-07/`: `antes-inicio-*` e `depois-inicio-*` (375/1280 × claro/escuro), `depois-abertura-*`, `depois-historia-passo2-1280-{claro,escuro}[-reduzido]`, `depois-loja-paralaxe-375-claro`.

## Desvios do pedido
- Escolhi profundidade em duas telas em vez de mexer em todas. A jornada do evento já tem anel, contagem e confete (f6-26), e o onboarding em 3 passos ficaria para uma próxima rodada.
- **Sem "números vivos" nem depoimentos**: não há rota pública de estatísticas e não quis inventar números ou falas de clientes. No lugar, a história mostra o produto funcionando, com telas ilustrativas.
- Tentei entrelaçar o disco cheio com o anel na abertura, mas com disco cheio parecia anel quebrado. Ficou a sobreposição do logo; o entrelaçado de verdade está nas alianças.
- Nenhuma dependência nova. Não toquei em `e2e/` nem CI (Sonnet); nomes "Entrar" e "Criar conta" mantidos.

## Dúvidas
- Para "números vivos" na página inicial: uma rota pública agregada (ex.: total de fornecedores aprovados e de cidades atendidas) com cache.
- Ajustar a paralaxe na loja pública da f7-06, que também usa `CapaLoja` e herda o efeito quando as duas branches entrarem na `main`.
