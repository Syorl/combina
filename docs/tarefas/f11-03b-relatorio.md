# Relatório f11-03b
Branch: tarefa/f11-03b-redesign-cliente
Status: concluído

## Feito
- Pedidos do organizador: um `Ingresso` por pedido (data do evento no canhoto, status, ações Acompanhar/Avaliar/Pedir de novo no corpo) → `app/organizador/pedidos/page.tsx`
- Meus pedidos Agora: lista em `Ingresso`; uma ação principal por tela (com a lista vazia, só o estado vazio chama) e erro que diz o que fazer → `app/agora/(cliente)/pedidos/page.tsx`
- Eventos e contratações já usavam o `Ingresso` via `ItemLista`
- `SeloNota` no lugar das estrelas em texto: detalhe do evento, comparar propostas, favoritos, convite ao vivo, criar grupo e o `Nota` do Agora (`features/agora/pecas.tsx` agora delega ao `SeloNota`)
- Sem o visual antigo em toda a área (`app/organizador`, `app/agora/(cliente)`, `app/conta`, `app/conversas`, `app/notificacoes` e `features/` usadas por elas):
  - âmbar/esmeralda/rosa/zinco fixos trocados por tokens (aviso, sucesso, perigo, serpentina);
  - `font-black/extrabold` → 700; branco sobre `bg-combina-primary` → `text-combina-on-primary` (o pink escuro do tema escuro pedia texto escuro);
  - sombras fora de overlays removidas; títulos h1–h3 em Bricolage;
  - eyebrows em CAIXA ALTA (detalhe do evento, Agora, grupo ao vivo, Dia D) e setas "→" em botões removidos;
  - anel da jornada em `var(--cor-acao)` no lugar de `#D9381E`; `animate-ping/pulse` só com `motion-safe`
- Celular em 375 px sem rolagem horizontal: grids com `grid-cols-[minmax(0,1fr)]` (pedidos, Agora, conta e outros); status do acompanhamento do Agora passou para baixo do nome (cortava o texto)

## Verificação
- front: lint ok, `tsc --noEmit` ok, `npm run build` ok (sem SecurityFatalError)
- prints 375/1280 claro/escuro: início, eventos, detalhe do evento, pedidos (andamento e histórico), busca, contratações, Agora, pedidos Agora, conversas, notificações, conta → `docs/redesign/f11-03b/` (48 arquivos); rolagem horizontal checada por script em todas: zero
- e2e (1 worker): `fluxo`, `navegacao`, `navegacao-inferior` passando, exceto o carrossel; `convidados*` não existe em `e2e/testes/`
- falham também na `origin/main` (conferido na mesma stack, sem as minhas mudanças): `agora.spec` (espera o fornecedor aceitar), `agora-galera.spec` (abre o popup de login) e `navegacao.spec` › carrossel (setas e teclado)

## Desvios do pedido
- `components/ui/ingresso.tsx` (base): valor e status saem uma vez só, à direita do corpo. Antes havia uma cópia escondida por breakpoint, que duplicava o texto para leitor de tela e para `getByText().first()`
- `e2e/testes/fluxo.spec.ts`: botão "Enviar solicitação" → "Enviar pedido de orçamento"; o texto mudou na main (54c2c1b) sem ajuste do teste

## Dúvidas
- As 3 falhas de e2e que já existiam na main (Agora, galera, carrossel) ficam para quem cuida do Agora/demo
