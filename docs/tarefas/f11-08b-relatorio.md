# Relatório f11-08b
Branch: tarefa/f11-08b-roteiro-video
Status: concluído (spec escrito e conferido, mas não executado: pouca memória)

## Feito
- Roteiro reescrito (~6 min, 9 cenas) com o app de agora → `docs/apresentacao/roteiro-video.md`
  - telas e botões reais (tirados das telas e dos specs e2e): "Pra agora.", Montar, Resenha em casa, Radar/Lista,
    Revisar e pedir, Fazer pedido, Criar Link da Galera, Entrar e votar, Vou!, Divisão da Conta, Minha reputação…
  - selo de nota dos dois lados (avatar do topo e selo do cliente nas solicitações do fornecedor);
  - "Avalie [loja]" no Agora e na contratação; "Avalie este cliente em 10 segundos." no fornecedor;
  - trilho lateral (computador) e barra inferior (celular) com o botão Agora; combos; deploy grátis nos bastidores.
- Spec de capturas separado → `e2e/capturas/roteiro-video.spec.ts` + `e2e/capturas/playwright.config.ts`
  - um teste por cena, `video: 'on'`, headless, projetos 1280×720 e 390×844, `workers: 1`;
  - salva `docs/apresentacao/capturas/<cena>-<projeto>.webm` (e `-convidado`/`-admin` para a 2ª pessoa);
  - passos de enfeite com `talvez()` (não derrubam a gravação); essenciais com `expect`.
- `.gitignore`: `docs/apresentacao/capturas/*.webm`.

## Verificação
- memória livre: 1,28 GB (< 3 GB) → stack não subiu e o spec não foi executado.
- `npx playwright test -c capturas/playwright.config.ts --list` → 18 testes (9 cenas × 2 tamanhos).
- `npx playwright test --list` (config do e2e) → nenhum teste de `capturas/` incluído.
- `tsc --noEmit --strict` no spec e na config → sem erros.
- build/testes da API: não rodados (nenhum arquivo de `api/` nem de `front/` mudou).

## Desvios do pedido
- Config própria em `e2e/capturas/` (a do e2e só olha `testes/`, com viewport 1280×900/375).
- `.webm` ignorados sempre, não só acima de 5 MB: sem executar não dá para medir, e gravações de 30 s+ em
  1280×720 costumam passar disso.
- Cenas 03 e 05 mostram as telas sem enviar orçamento/aceitar proposta (o fluxo completo exige conta e evento
  novos); a interação ao vivo fica para a gravação narrada, como no roteiro.

## Dúvidas
- Rodar as capturas numa máquina com ≥ 3 GB livres (comandos no fim do roteiro). Seletores das cenas 03, 05 e 09
  (`/organizador/marketplace`, lista de conversas, `/admin/metricas`) não têm e2e equivalente e podem precisar de ajuste.
