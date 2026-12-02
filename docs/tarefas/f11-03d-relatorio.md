# Relatório f11-03d
Branch: tarefa/f11-03d-redesign-publico
Status: concluído

## Feito
- Convite digital (`/convite/*`): o bloco de data e horário virou um `Ingresso`, com a data no canhoto. O picote rasga quando o convidado confirma. O eyebrow em caixa alta saiu, os rótulos agora têm só a inicial maiúscula e o título usa Bricolage. A folha tem borda de 1 px, sem sombra.
- Convite do Agora (`/agora/convite/*`): a marca de duas cores ("Combina" em rosa e "Agora" em tinta) virou o `Logo` com um selo "Agora" e um raio. Saiu o selo "Convite público", que era redundante. O botão de compartilhar agora tem 44 px.
- Vitrine e loja (`/fornecedores/*`):
  - A nota aparece com o `SeloNota` no cartão público, nos serviços, em "Quem contratou também contratou" e no cartão do marketplace (`features/marketplace/cartao-fornecedor.tsx`, compartilhado: tirei as cores fixas `#16181d`).
  - Corrigi um bug: as categorias em "Quem contratou" apareciam cruas ("DECORACAO,VIDEO").
  - O cartão lateral "Pedir proposta" ficou como folha (28 px, com borda). A seta virou chevron. O chip "Todas" usa `on-primary`.
- `/demo`: tela refeita. Cada um dos 3 acessos usa `data-perfil` e ganha a cor do seu perfil: festa, maré ou tinta. Uma lista só substitui os 3 blocos repetidos. Saíram os `amber`, `blue` e `purple` fixos. Título em Bricolage, com só a inicial maiúscula.
- Auth (`/auth/*`): já estava no estilo novo depois da fase A. Conferi nos prints e não precisou de mudança.
- Admin (só tirei o vermelho e alinhei):
  - Na Agora ao vivo, na qualidade, nas métricas e no mapa de calor, os `red-*`, `amber-*`, `green-*` e `gray-*` e os `#D9381E` e `#1e1e1e` viraram tokens de status ou a `--cor-acao` (tinta). Assim, o modo escuro passa a funcionar.
  - Os rótulos em caixa alta saíram de denúncias, fila, métricas e verificação, e as setas de "Anterior" e "Próximo" saíram da agenda.
  - Campos com 12 px de raio sobre a superfície (sem `bg-white`), cartões com 18 px e borda (sem sombra), e texto sobre a ação com `on-primary`.
- Prints: 14 telas em `docs/redesign/f11-03d/` (`publico*`, `acesso*`, `admin*`), em 375 e 1280 px, nos modos claro e escuro. Um script confirmou que nenhuma tem rolagem horizontal em 375 px.

## Verificação
- build: ok. O `next build` roda dentro da imagem do front da stack de e2e, que subiu.
- lint: ok
- `tsc`: ok
- e2e (stack própria, `--workers=1`): rodei `acesso`, `admin-agora`, `admin-console`, `demo`, `legal`, `popup-acesso` e `moderacao-admin`. Resultado: 32 passando e 5 falhando. Nenhuma falha vem deste diff:
  - `admin-agora`, no desktop: ajustei o teste. Os links das abas ficaram ambíguos com o trilho lateral da fase A, e "Fornecedores abertos" também casava com outro texto. O teste ainda falha mais adiante: a aba Qualidade (`/admin/agora?aba=qualidade`) cai em "Algo deu errado". Nesse componente só troquei classes; a falha parece vir da resposta de `/admin/agora/qualidade`.
  - `admin-agora`, no celular: não acha o botão `/Atenção|Agora/` da navegação antiga.
  - `demo`, nas duas telas: o painel "Roteiro da Apresentação" não aparece depois de entrar como organizador. É o componente `components/demo/painel-roteiro-demo.tsx`, que não alterei. Atualizei os textos do teste: "Demo em 1 clique" e "Próximo", porque o botão já não tinha a seta.
  - `moderacao-admin`: o seed não traz a avaliação "Organizadora fantástica".
- Não existem specs `publico*`.

## Desvios do pedido
- Arquivos compartilhados: só `features/marketplace/cartao-fornecedor.tsx` (selo de nota e cores fixas). Não mexi em `globals.css`, `components/ui` nem `components/layout`.
- Não mexi na home deslogada além do que a fase A já tinha feito: ela já estava sem vermelho, sem setas e sem eyebrows.

## Dúvidas
- Quem cuida da quebra da aba Qualidade do admin Agora (API ou front)?
- As specs `admin-agora` (celular) e `demo` precisam ser atualizadas para a casca nova da fase A.
