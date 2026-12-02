# Relatório f11-03a
Branch: tarefa/f11-03a-redesign-base
Status: concluído (iniciado pelo Antigravity, terminado pelo Claude após a cota dele acabar)

## Feito
- Tokens "Convite de festa" claro/escuro (papel, superfície, tinta, festa, maré, serpentina, muted/borda tingidos), nomes `--color-combina-*` mantidos e novos como alias → `front/src/styles/globals.css`
- Cor por perfil via `data-perfil` (`--cor-acao`): organizador/Agora cliente = festa, fornecedor = maré (escurecida para #0B7A71 por AA), admin = tinta → layouts de `app/*` e `painel/page.tsx`
- Fontes locais Bricolage Grotesque (títulos) + Instrument Sans (texto), Jakarta removida → `app/layout.tsx`, `app/fonts/`
- Casca: trilho lateral recolhível no desktop; barra inferior com botão central elevado "Agora"; título da página em Bricolage 28/36 sem eyebrow; Trilha (f10-04) mantida → `components/layout/{navegacao,pagina,menu-conta}.tsx`
- `Ingresso` (picote com recortes, canhoto com data, horizontal no celular, "rasgo" de 120 ms com reduced-motion) e `SeloNota` (nota no menu da conta) → `components/ui/ingresso.tsx`, `selo-nota.tsx`
- Restilo de `components/ui` (botões, campos, chips, abas, toasts, folhas, vazio, skeleton lilás, badges), sem sombra cinza nos cartões; setas "→" removidas dos botões
- Merge da `origin/main`: conflitos em globals.css (Agora + combo/moodboard repaletados), pagina.tsx (rota `/fornecedor/combos` mantida, `data-titulo-pagina`, `cabecalho-global`) e menu-conta.tsx (`limparCacheOffline` no sair)

## Verificação
- front: `npm run lint` ok, `tsc --noEmit` ok, `npm run build` ok
- e2e (stack combina-e2e-antigravity2): `navegacao.spec.ts` + `navegacao-inferior.spec.ts` → 12 passando, 2 pulados (próprios do projeto)
- prints 375/1280, claro/escuro: home, eventos do organizador, Agora cliente, modal (menu da conta), painel do fornecedor → `docs/redesign/fase-a/` (20 arquivos); foco visível e contraste conferidos nos prints

## Desvios do pedido
- Painel "Roteiro Demo" (vindo da main) cobria a barra inferior e a sacola no celular e quebrava o e2e: no celular agora fica no topo, recolhido mostra só o ícone; o e2e começa com ele recolhido (`e2e/testes/base.ts`)
- Fornecedor: o item "Pedidos" da navegação virou "Agora" (raio) para ter o botão central; aponta para a mesma rota `/fornecedor/agora`
- Telas em `features/` ainda com o vermelho antigo hardcoded (mapa de calor do admin, jornada, mapa) ficam para a fase B

## Dúvidas
- Confirmar o rótulo "Agora" no lugar de "Pedidos" na navegação do fornecedor
