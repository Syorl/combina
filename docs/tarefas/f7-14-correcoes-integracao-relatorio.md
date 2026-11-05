# Relatório f7-14-correcoes-integracao
Branch: tarefa/f7-14-correcoes-integracao
Status: concluído

## Feito
- Criação de helper comum `cadastrarUsuario` e ajuste dos cadastros com `aceiteTermosVersao` → `api/tests/integration/helpers.ts`, `api/tests/integration/confianca-contratos-moderacao.spec.ts`, `api/tests/integration/publico-vitrine.spec.ts`
- Unificação da regra de verificação (CNPJ válido + 3 fotos descritas no portfólio) no serviço e testes correspondentes → `api/src/modules/fornecedores/service/verificacao-fornecedor.service.ts`, `api/tests/integration/financeiro-metricas-verificacao-lgpd.spec.ts`, `api/tests/integration/confianca-contratos-moderacao.spec.ts`
- Atualização da especificação funcional com a regra unificada de verificação → `docs/especificacao.md`
- Ajuste do script de demonstração `seed:demo` gravando aceite de termos para todos os usuários e gerando fornecedores verificados de forma coerente (com CNPJ válido, 3 fotos descritas e verificação aprovada) → `api/src/scripts/seed-demo.ts`

## Verificação
- build: ok (`npm run build`)
- testes: 295 passando, 0 falhando (unitários); 341 passando, 0 falhando em 29 suítes (integração)
- extras: `npm run seed:demo` → ok (106 usuários com aceite, 15 fornecedores verificados coerentes)

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
