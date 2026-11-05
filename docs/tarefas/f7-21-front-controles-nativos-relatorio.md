# Relatório f7-21-front-controles-nativos
Branch: tarefa/f7-21-front-controles-nativos
Status: concluído

## Feito
- Criado `CampoData` (campo em pílula com máscara `dd/mm/aaaa` digitável, calendário próprio em vidro com navegação de mês/ano, domingo a sábado, hoje marcado, limites `min`/`max`, botões "Hoje" e "Limpar", teclado ARIA `dialog + grid`, folha inferior no celular e valor oculto ISO `AAAA-MM-DD` com suporte a rascunho) → `front/src/components/ui/campo-data.tsx`
- Criados `CampoHora` e `CampoDataHora` (máscara `hh:mm` digitável, seletor em vidro/folha com atalhos e passos de 15 min, valor combinado `AAAA-MM-DDTHH:mm` para substituir `datetime-local`) → `front/src/components/ui/campo-hora.tsx`
- Criados controles de escolha (`CaixaMarcar`, `BotaoRadio`, `EscolhaOculta`, `Interruptor`) no estilo visual do Combina mantendo acessibilidade e validação nativa → `front/src/components/ui/controles.tsx`
- Criados controles de upload (`BotaoArquivo` e `ZonaArquivo`) com suporte a clique e arrastar/soltar → `front/src/components/ui/campo-arquivo.tsx`
- Criado `CampoNumero` sem setinhas nativas e com botões `−`/`+` e suporte a `min`/`max`/`step` e setas do teclado → `front/src/components/ui/campo-numero.tsx`
- Ajustados `autofill` do Chrome/Safari, barras de rolagem, seleção e foco visível nos temas claro e escuro → `front/src/styles/globals.css`
- Substituídos todos os controles nativos (`date`, `time`, `datetime-local`, `checkbox`, `radio`, `file`, `number`) nas telas e formulários do app → `front/src/app/**`, `front/src/features/**`
- Ajustado teste E2E para o formato `dd/mm/aaaa` do `CampoData` e salvas capturas em 375 px e 1280 px (claro e escuro) → `e2e/testes/fluxo.spec.ts`, `docs/design/capturas/f7-21/`

## Verificação
- build: ok (`npm run build` em `front/`)
- lint: ok (`npm run lint` em `front/`)
- extras:
  - `git grep -nE 'type="(date|time|datetime-local|checkbox|radio|file|number)"' front/src` → zero ocorrências nas páginas/features (apenas os inputs ocultos de acessibilidade dentro de `front/src/components/ui/controles.tsx` e `campo-arquivo.tsx`)
  - Verificação no navegador via Playwright em 375 px e 1280 px (claro e escuro) → 16 capturas salvas em `docs/design/capturas/f7-21/`

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
