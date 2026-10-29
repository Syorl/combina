# Relatório f0-01-testes-integracao
Branch: tarefa/f0-01-testes-integracao
Status: concluído

## Feito
- Instalação de supertest e @types/supertest → api/package.json
- Configuração do Jest para integração (`jest.integration.json`) e ajuste de regex nos unitários → api/jest.integration.json, api/package.json
- Setup global com validação de `DATABASE_URL_TEST`, migração antes dos testes e limpeza de tabelas entre testes → api/tests/integration/setup.ts
- Testes de integração HTTP cobrindo cadastro, login, /auth/me, fluxo completo de recuperação de senha com mock de MailService e bypass de throttler → api/tests/integration/auth.spec.ts
- Criação de documento de especificação funcional com lista de decisões pendentes → docs/especificacao.md

## Verificação
- build: ok (`npm run build`)
- testes: 11 unitários passando, 0 falhando (`npm test`); 14 de integração passando, 0 falhando (`npm run test:integration`)
- extras: `npm run test:integration` sem `DATABASE_URL_TEST` → falha imediata com mensagem clara exigindo a variável

## Desvios do pedido
- nenhum

## Dúvidas
- nenhuma
