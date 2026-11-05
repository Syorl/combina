# Relatório f7-12-design-fornecedor
Branch: tarefa/f7-12-design-fornecedor
Status: concluído

## Feito
- **Métricas do fornecedor** (`f781645`) → `app/fornecedor/metricas/page.tsx`, `features/metricas/{grafico-area,cursor-grafico,serie}`: destaques com variação contra o período anterior (▲/▼ + texto, não só cor), gráficos de área em SVG próprio com cursor por teclado/ponteiro, legíveis em claro e escuro, e metas do selo com dicas acionáveis.
- **Agenda** (`b687e25`, ajuste `37e61f7`) → `features/agenda-fornecedor/agenda-interativa.tsx`, `app/fornecedor/agenda/page.tsx`: calendário mensal no topo, setas/Home/End no teclado, bloqueio de dia ou intervalo com motivo em popup, contratações marcadas e sem botão de apagar. O popup fecha e avisa por toast mesmo quando a revalidação troca o conteúdo.
- **Pacotes** (`014b963`, `1d2a8d0`) → `features/pacotes/*`, `app/fornecedor/pacotes`: criar, editar, pausar, excluir e reordenar arrastando ou por botões (máx. 10). Na loja e na vitrine pública, cartões "a partir de R$ X", e "Pedir orçamento deste pacote" envia `pacoteId`. Calendário de datas livres (`features/disponibilidade/calendario-disponibilidade.tsx`).
- **Onboarding** (`76153ef`, `fdadb4d`) → `features/onboarding/{primeiro-evento,loja-pronta,actions}`, `app/organizador/comecar`, `app/painel`: organizador em 3 passos visuais (tipo, data, cidade/bairro) que já cria o evento; a jornada aceita evento sem data. Fornecedor: logo/capa, primeiro pacote e agenda, com o progresso nos círculos do Combina.

## Verificação
- front: `lint` 0 avisos; `build` ok. API não alterada (só `front/` e `docs/`).
- JS cliente total (`.next/static/chunks`, gz): 491,7 kB na `main` → 511,8 kB na branch (+20,1 kB para quatro telas interativas novas: arrastar pacotes, agenda, cursor dos gráficos e onboarding). Nenhuma dependência nova.
- Navegador: 375 e 1280, claro e escuro, sem rolagem horizontal. Movimento reduzido respeitado (sem animações de entrada nem do progresso).
- Capturas em `docs/design/capturas/f7-12/`: `antes-*` e `depois-*` de painel, métricas, agenda e pacotes/serviços (375/1280 × claro/escuro), além de `depois-agenda-popup`, `depois-agenda-bloqueado` e `depois-pacotes-form`.

## Desvios do pedido
- A gestão de pacotes ficou numa aba própria (`/fornecedor/pacotes`, ligada a Serviços) e não direto em `/fornecedor`, para não pesar o Início. O Início traz o onboarding com o atalho.
- Desbloquear um dia não pede confirmação (seria um popup sobre o popup). A ação pode ser desfeita, e o aviso diz o que mudou.
- Não toquei em `app/auth` nem `@modal/(.)auth` (Sonnet).
- A sessão anterior caiu no meio da tarefa. Nesta, só fechei o último ajuste da agenda e das métricas, as capturas e este relatório. A auditoria final de UX (`ux-audit`) não ficou registrada separadamente.

## Dúvidas
- Na agenda, o texto sobre pré-reservas de 48 h saiu do bloco de capacidade (repetia a ajuda do campo). Se a regra precisar ficar à vista do fornecedor, dá para pôr de volta na legenda do calendário.
