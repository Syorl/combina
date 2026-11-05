# Relatório f7-10 — Entrar e criar conta em popup

## O que foi feito
- Rotas interceptadas `@modal/(.)auth/login`, `(.)auth/cadastro` e `(.)auth/esqueci-senha`; acesso direto pela URL mostra o mesmo popup sobre o cenário desfocado (`pagina-acesso.tsx`).
- Uma folha só (`popup-acesso.tsx`) com abas **Entrar | Criar conta** (indicador deslizante), "Esqueci minha senha" como terceiro passo; folha inferior com arraste no celular.
- `voltar` validado no servidor (`ehCaminhoRelativoSeguro`, nunca `/auth*`, nunca URL externa); `rastreador-rota` guarda a última página; `concluir-acao.tsx` conclui o favorito depois de entrar.
- `campo-senha.tsx` (mostrar/ocultar), `autocomplete` correto, foco no primeiro campo (`data-foco-inicial` + `Folha` foca o campo depois do `showModal`, que antes parava no botão Fechar).
- Após merge da main (f7-11): o cadastro agora envia `aceiteTermosVersao` = `VERSAO_LEGAL` (`front/src/lib/legal.ts`), em `features/auth/actions.ts`.

## Verificação
- `npm run lint` e `npm run build` (front): ok.
- e2e `testes/popup-acesso.spec.ts`: 6 passam (abas, Esc, foco, mostrar senha, `voltar` externo/`//host`/`/auth/login` ignorado) em 375 e 1280 px.
- **Pendente de ambiente:** "visitante favorita → popup → volta favoritado" está **pulado** (`test.skip`): na main, `GET /fornecedores` ainda exige login na API e o front ainda não usa a vitrine pública da f7-08, então o visitante não vê nenhuma loja (a página mostra "Entre no Combina…"). Quando o front for ligado à vitrine pública, o teste roda sozinho.
- Suíte completa (antes do ajuste de foco): 33 ok; falhas fora da f7-10, nenhuma toca arquivos meus: `fluxo.spec` ("Etapa N de 5" não existe mais no front) e `navegacao.spec` (carrossel "Perto de você", depende da vitrine restrita). Os que dependem deles ("did not run") seguem junto.
- Navegador manual em 375/1280 claro/escuro: não feito nesta sessão.
- Dica de ambiente: `npx playwright install` fora de `e2e/` baixa outra versão; use `e2e/node_modules/.bin/playwright install chromium`.
