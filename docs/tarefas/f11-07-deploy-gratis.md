# Tarefa f11-07: deploy grátis 24/7, sem cartão

**Regra absoluta do usuário: custo zero.** Nenhum serviço pode pedir cartão. Se um passo exigir cartão, ele está errado: troque de serviço ou pare e registre no relatório.

O roteiro do Firebase (`docs/deploy-firebase.md`) fica só como referência, porque o plano Blaze exige cartão. O caminho novo usa estes serviços:

| Parte | Serviço (plano grátis) |
|---|---|
| Front (Next.js 16) | Vercel Hobby |
| API (NestJS + Socket.IO, `api/Dockerfile`) | Render Free (Web Service Docker) |
| Banco | Neon Free (Postgres) |
| Uploads (portfólio, chat, foto, marca, Agora) | Supabase Storage Free, pela API compatível com S3, num bucket **privado** |
| Manter a API acordada e monitorar | UptimeRobot Free, chamando `GET /saude` a cada 5 min |

Siga o `AGENTS.md` e responda em PT-BR. Branch `tarefa/f11-07-deploy-gratis`, a partir da `origin/main`. O relatório vai em `docs/tarefas/f11-07-relatorio.md`.

## Código
1. **Adaptador `ARMAZENAMENTO=s3`** em `api/src/shared/armazenamento/`, no mesmo contrato dos adaptadores `local` e `gcs`.
   - Use `@aws-sdk/client-s3`, com streaming na leitura e sem URL pública: o download continua passando pela API, que confere a permissão.
   - Variáveis: `S3_ENDPOINT`, `S3_REGIAO`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` e `S3_FORCE_PATH_STYLE=true`.
   - Valide as variáveis em `env.validation.ts` quando o modo for `s3`.
   - Normalize o caminho para bloquear path traversal, como no `gcs`.
   - Testes unitários com o cliente S3 mockado.
   - Pode manter o `gcs`.
2. **Proxy do Render:** acrescente a opção `TRUST_PROXY=render`, que confia em 1 salto, para o IP do rate limit ser o real e não poder ser forjado. Faça um teste unitário.
3. **Migrations no boot:** o Render grátis não tem *pre-deploy command*. Faça o comando de start do contêiner rodar `prisma migrate deploy` antes de subir a API, só quando `MIGRAR_NO_BOOT=1`, e com `DIRECT_URL` para o Neon.
   - A imagem precisa continuar cabendo nos 512 MB de RAM do plano grátis. Confira `NODE_OPTIONS=--max-old-space-size`.
4. **`render.yaml`** (Blueprint) na raiz:
   - `plan: free`, `runtime: docker`, `dockerfilePath: ./api/Dockerfile`, `healthCheckPath: /saude`;
   - todas as variáveis da API listadas, com os segredos marcados `sync: false`.
5. **Front na Vercel:**
   - Conferir que o build roda na Vercel com Root Directory `front`; o `output: 'standalone'` não pode atrapalhar.
   - A CSP deve aceitar `https://` e `wss://` do domínio da API no Render.
   - Cookie de sessão `Secure`/`HttpOnly`/`SameSite=Lax` no domínio da Vercel.
   - Verifique como o Socket.IO do navegador se autentica na API, que fica em outro domínio. Se depender de cookie de terceiro, não vai funcionar: ajuste para token, de forma segura.
   - Documente as variáveis `NEXT_PUBLIC_*` e as de servidor.
6. **Rodar localmente, simulando produção:** um `docker compose` ou script que suba a API com `ARMAZENAMENTO=s3` apontando para um MinIO local. Prove o upload e o download de ponta a ponta.

## Roteiro `docs/deploy-gratis.md`
É o passo a passo que o **Antigravity do usuário** vai executar, do zero. Use o mesmo formato de `docs/deploy-firebase.md`, com o protocolo do agente e os passos `[AÇÃO DO USUÁRIO]` / `[Agente]`.

- **Passo 0:** a regra do custo zero.
  - Em cada cadastro, conferir que não foi pedido cartão.
  - Conferir na hora os limites de cada plano grátis, porque eles mudam.
- **Contas:** GitHub, depois Neon, Supabase, Render, Vercel e UptimeRobot, todas com login pelo GitHub quando der.
- **Segredos:**
  - gerar com `openssl rand`;
  - gravar só nos painéis (Render e Vercel);
  - nunca commitar.
- **Ordem do deploy:**
  1. banco (Neon);
  2. bucket privado e chaves S3 (Supabase);
  3. API (Render, via Blueprint);
  4. front (Vercel);
  5. ajustar `FRONT_URL` e o CORS na API;
  6. seed da apresentação e política do `DEMO_HABILITADA`;
  7. UptimeRobot.
- **Fechamento:** smoke test dos 5 fluxos; como ver os logs; rollback; como apagar tudo; e o que acontece se um limite grátis estourar (o serviço para, mas não cobra).

## Verificação
- API: build, `npm test` e a integração das suítes de upload, com o modo `local` continuando verde.
- Front: build e lint.
- Upload e download S3 ponta a ponta no MinIO local.
- `docker build` da API.
