# Relatório f7-19-design-polimento-video
Branch: tarefa/f7-19-design-polimento-video
Status: concluído

## Feito (por cena do roteiro)
- **1. Abertura** (`e167dea`, `7143227`):
  - Herói "na palma da mão" refeito: o aparelho apoia na palma, os 4 dedos aparecem só por trás da borda direita (ondulações com vincos, sem bolinhas por cima da tela), o polegar fica na lateral esquerda sem cobrir o cartão, e o pulso sai do disco do logo num recorte limpo, sem degradê.
  - As telas do celular são montadas a 240 px e escaladas, então o texto do cartão não encavala mais (375 e 1280).
  - Indicador de passos virou barra segmentada que se enche no tempo da troca (só `transform`), com pausa só de ícone e foco apenas no teclado.
  - Página em **quadros**: cada seção tem a altura da tela, cantos arredondados e tom próprio, com encaixe `y proximity` (sem encaixe com movimento reduzido).
  - Números vivos maiores, com o botão "Encontrar fornecedores".
- **2. Encontrar fornecedores** (`c53ae52`):
  - A loja em 375 não rola mais para o lado. A causa era um `sr-only` absoluto no 2º pacote do carrossel; o cartão ficou `relative`. Também pus `min-w-0` em `Secao` e `minmax(0,1fr)` na grade da loja pública.
  - Capa sem foto: a ilustração foi para o canto, longe do nome.
  - "Próximo passo" com texto branco pleno (contraste AA no escuro).
  - Boas-vindas: o passo é lido como texto, e os pontos animam por `transform`.
- **3. Contrato:** as cláusulas de valores agora usam `dl` válida (axe).
- **5. Fornecedor:** a marca de "hoje" na agenda ficava oval, porque a regra global de pílula pegava o botão; resolvido com `sem-pilula`.
- **6. Conta:** o campo de foto ganhou rótulo e saiu da ordem de tabulação.
- **7. Admin:** a barra do celular tinha 8 abas espremidas. Agora são 5 (Início, Fila, Fornecedores, Usuários, Conta); Denúncias, Ocorrências e Auditoria foram para os atalhos de Conta.

## Verificação
- front: `lint` 0 avisos; `tsc` ok; `build` ok. API não alterada.
- Percorri 18 cenas do roteiro por script (Playwright do `e2e`, API e banco isolados com `seed:demo`), em 1280/375 × claro/escuro:
  - "antes": 5 tipos de violação do axe (WCAG 2.2 AA) e transbordo de 46 px na loja em 375;
  - "depois": 0 violações e nenhum transbordo;
  - CLS ≤ 0,021 em todas as cenas.
- `ux-audit` e `accessibility-audit`: corrigi os itens obrigatórios que falharam (contraste, rótulo, `aria-label` proibido, lista de definições, alvo de toque, animação de `width`).
- Capturas em `docs/design/capturas/f7-19/`: `antes-*` e `depois-*` por cena e variante, mais `depois-heroi-*` e `depois-heroi-mao-*` (as 4 telas). O "antes" do herói está em `antes-1-inicio-*` e nos prints de `docs/design/feedback/`.

## Desvios do pedido
- Não criei View Transitions novas: as que já existem entre busca e loja continuam; medi o CLS em vez de animar mais.
- Nos "antes" dos painéis, o popup de boas-vindas (primeiro acesso) cobre a tela. Nos "depois", o script o fecha com "Pular".

## Dúvidas
- O roteiro (cena 1) ainda cita "os círculos do logo ('Combinou.')" como abertura. Agora eles estão atrás da mão, e o "Combinou." é a 4ª tela do celular. Vale ajustar a fala no roteiro.
- O `seed:demo` continua sem fornecedor verificado; para os selos aparecerem no vídeo, verifique alguns pelo admin antes de gravar.
