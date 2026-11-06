# Relatório f8-06-front-agora-galera
Branch: tarefa/f8-06-front-agora-galera
Status: concluído

## Feito
- Tipos de grupo, convite, divisão e reembolso → `front/src/types/agora-grupo.ts`
- Calculadora de quantidades e divisão com ajuste de centavos → `front/src/features/agora/{calculadora,divisao}.ts`
- Ações no servidor e rotas BFF com cookies httpOnly → `front/src/features/agora/actions.ts`, `front/src/app/bff/agora/convite/`
- Criação de grupo (pedido, chamado ou 2–4 opções, happy hour) → `front/src/app/organizador/agora/grupos/novo/`, `front/src/features/agora/form-criar-grupo.tsx`
- Página pública do convite (sem login, apelido, votação, contagem regressiva e Open Graph) → `front/src/app/agora/convite/[codigo]/page.tsx`, `front/src/features/agora/convite-ao-vivo.tsx`
- Painel do organizador (votos, confirmados, calculadora, divisão por igual/manual e resumo de reembolso imprimível) → `front/src/app/organizador/agora/grupos/[id]/`, `front/src/features/agora/painel-grupo-ao-vivo.tsx`
- Compartilhamento via Web Share API com fallback e link direto do WhatsApp → `front/src/features/agora/painel-grupo-ao-vivo.tsx`
- Adendo f8-07: avaliação de serviços/pacotes na contratação e estrelas/selos/comentários na loja → `front/src/features/{avaliacoes,contratacoes,pacotes}/`, `front/src/app/fornecedores/loja/[id]/page.tsx`
- Teste e2e em 375 e 1280 px com organizador e 2 convidados isolados → `e2e/testes/agora-galera.spec.ts`

## Verificação
- lint: ok (`npm run lint` em `front/`)
- build: ok (`npm run build` gerando todas as rotas sem erros)
- typescript: ok (tipagem estrita sem erros)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
