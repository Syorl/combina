# Relatório f7-15-design-contrato-vitrine
Branch: tarefa/f7-15-design-contrato-vitrine
Status: concluído

## Feito
- **Contrato** (`ab80303`) → `features/contratacoes/{contrato,form-aceite}.tsx`, `app/{organizador,fornecedor}/contratacoes/[id]/contrato`, `app/bff/contrato/[id]/route.ts`: uma "folha" com as cláusulas resumidas (partes, evento e serviço, valores com barra sinal/saldo, cancelamento em 4 linhas, hash em grupos) e o texto integral em `<details>`. As assinaturas aparecem como os dois círculos do logo: tracejados e afastados até cada aceite, sobrepostos quando os dois aceitam, com celebração discreta logo após o segundo aceite. O aceite exige caixa de concordância. O PDF passa pelo BFF (token só no servidor). A página da contratação ganhou um cartão com a situação do contrato.
- **Selos** (`a540b43`) → `components/ui/selos-confianca.tsx`: desenhos próprios (carimbo de 8 pontas para Verificado; mostrador com a fatia das 2 h para Responde rápido) e explicação em `popover` nativo, ancorado ao selo onde há suporte. Aplicados na busca, na capa da loja, na vitrine pública, no comparador e nas propostas (tempo de resposta de cada uma).
- **Verificação** (`a3c20ba`) → `app/fornecedor/verificacao`, `features/verificacao/form-pedido.tsx`, `lib/mascaras.ts`: CNPJ com máscara e dígitos verificadores (no cliente e na action), aviso das 3 fotos descritas e caminho em 4 etapas até o selo.
- **Vitrine pública** (`9e9cf13`) → `features/publico/{dados,componentes,comentarios}`, `app/sitemap.ts`, loja pública: rotas `/publico/fornecedores`, `/:id`, `/:id/avaliacoes` e `/publico/vitrines`. A loja pública mostra comentários (autor abreviado, resposta do fornecedor, paginação).
- **Números vivos** e **herói "na palma da mão"** (`2d12ecb`, `adf62e3`) → `features/inicio/{mao-celular,telas-celular,numeros-vivos}.tsx`, `inicio.css`, `app/page.tsx`:
  - Herói: os círculos do logo se encontram atrás de uma mão em SVG que segura o celular. A tela é o app em HTML/CSS (busca com mapa → proposta → conversa → "Combinou."), em loop de 3,4 s, e a cada tela muda a pessoa (tom de pele e manga). A mão inclina com o ponteiro e a rolagem e flutua de leve. Tem pausa e pontos para escolher a tela, e o loop para fora da tela. Com movimento reduzido, fica uma tela parada. A prop `foto` permite trocar a ilustração por um `<Image>`.
  - Números: uma frase ("Hoje são 95 fornecedores aprovados em 22 cidades…") cujos números contam quando entram na tela.

## Verificação
- front: `lint` 0 avisos; `tsc` ok; `build` ok. API não alterada.
- Navegador com API e banco próprios (Postgres isolado + `seed:demo`), em 375 e 1280, claro e escuro, sem rolagem horizontal. Testei de ponta a ponta:
  - aceite da organizadora e depois do fornecedor, com celebração;
  - PDF: 200 `application/pdf`; com um id que não é dela, 404;
  - CNPJ: o válido passa e o inválido é recusado;
  - popup do selo abre e se posiciona;
  - loja pública: comentários aparecem e a página é indexável.
- `ux-audit` (sem `.ux-profile.md`, padrões do catálogo): corrigi dois itens. A validação do CNPJ agora roda ao sair do campo e limpa ao editar. Os pontos do herói passaram a animar só por `transform`.
- JS cliente total (`.next/static/chunks`, gz): 558,9 kB. Não medi a `main` atual, que também cresceu com a f7-13. Nenhuma dependência nova.
- Capturas em `docs/design/capturas/f7-15/`.

## Desvios do pedido
- A vitrine pública mantém `noindex` só em recorte sem nenhum fornecedor (conteúdo vazio). Com dados reais, as páginas são indexáveis.
- O selo "Responde rápido" não aparece na vitrine pública: `/publico/fornecedores` não devolve `respondeRapido` (as rotas logadas devolvem).
- O herói antigo dos círculos (`encontro.tsx`) saiu. O mesmo movimento agora acontece atrás da mão.

## Dúvidas
- **Para o vídeo:** o `seed:demo` não marca nenhum fornecedor como verificado. Verifique alguns pelo admin antes de gravar (ou ajuste o seed; Antigravity).
- Antigravity: incluir `respondeRapido` na resposta pública.
- O throttle de 30/min por IP das rotas `/publico` conta o IP do servidor do front, porque a renderização é no servidor. O cache de 10 min ameniza, mas com muitas páginas novas ao mesmo tempo (ex.: Google varrendo) pode dar 429. Avaliar no Docker (TRUST_PROXY ou limite próprio para o front).
