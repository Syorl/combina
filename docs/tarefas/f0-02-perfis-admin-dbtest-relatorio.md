# Relatório f0-02-perfis-admin-dbtest
Branch: tarefa/f0-02-perfis-admin-dbtest
Status: concluído

## Feito
- `@Perfis` + `PerfisGuard` (403 "Acesso não permitido para este perfil"; sem decorator = liberado) → `api/src/shared/guards/perfis.{decorator,guard}.ts`
- Testes unitários do guard (permitido, negado, sem usuário, sem decorator) → `api/tests/unit/perfis.guard.spec.ts`
- Script do primeiro admin, idempotente, senha ≥ 12, e-mail normalizado (trim/minúsculas) → `api/src/scripts/criar-admin.ts`, script npm `admin:criar`
- Serviço `database-test` (profile `test`, 5433, sem volume) → `docker-compose.yml`
- README: perfis, admin, banco de teste

## Verificação
- build: ok
- testes: 15 passando, 0 falhando
- extras: `database-test` healthy; `database` e `api` healthy; `admin:criar` no container: cria, repete sem alterar, recusa senha curta e variáveis ausentes

## Desvios do pedido
- Porta 4000 estava ocupada por outro container; a API foi testada em 4001 via override temporário (não commitado).

## Dúvidas
- nenhuma
