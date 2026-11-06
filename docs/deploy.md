# Deploy em VPS Linux com Docker

Guia do zero até a plataforma no ar com HTTPS, backup diário e atualização. Serve para qualquer VPS Linux (Ubuntu/Debian
como exemplo). Arquivos envolvidos: `docker-compose.prod.yml`, `.env.prod.example`, `infra/nginx/`, `infra/backup/`,
`scripts/prod/primeira-emissao.sh`.

## Como fica

```
Internet ──443/80──▶ nginx ──▶ front (Next.js, BFF)  ──▶ api (NestJS) ──▶ database (Postgres)
                       └─ /socket.io/ ────────────────▶ api
certbot (renova o certificado)        backup (pg_dump diário em ./backups)
```

- **Só o nginx publica portas** (80 e 443). `api`, `front` e `database` não têm porta no host.
- Um único domínio: `/` vai para o front e `/socket.io/` (chat) para a API. Fotos do portfólio: o upload passa por `/bff/portfolio` (único ponto com corpo de até 6 MB no nginx) e ficam no volume `uploads`, que entra no seu plano de backup do servidor (o backup do banco não inclui os arquivos). A API não é acessada direto pelo navegador.
- O nginx **sobrescreve** `X-Forwarded-For` com o IP real (`$remote_addr`), então o cliente não consegue forjar o IP
  (rate limit e auditoria usam esse IP). A API só confia em nginx e front (`TRUST_PROXY`, IPs fixos da rede interna).
- Mapas (Leaflet) usam tiles do OpenStreetMap: a CSP do nginx libera `img-src https://tile.openstreetmap.org` (e nada mais de fora). Para volume alto de acessos, o OSM recomenda um provedor de tiles próprio ou pago; troque a URL em `front/src/features/localizacao/mapa.tsx` e a CSP juntos.
- Cookie de sessão `httpOnly`, `Secure`, `SameSite=Lax`; o JWT nunca fica no JavaScript do navegador.

## 1. Servidor

1. Crie a VPS (2 vCPU / 2 GB de RAM servem para começar) com Ubuntu LTS e **acesso por chave SSH**.
2. Usuário sem privilégio de root para operar:
   ```bash
   adduser deploy && usermod -aG sudo deploy
   rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy      # copia sua chave
   ```
   Em `/etc/ssh/sshd_config`: `PermitRootLogin no` e `PasswordAuthentication no`; depois `systemctl restart ssh`.
3. Atualizações e firewall (**só 22, 80 e 443**):
   ```bash
   sudo apt update && sudo apt -y upgrade
   sudo apt -y install ufw fail2ban
   sudo ufw default deny incoming && sudo ufw default allow outgoing
   sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
   sudo ufw enable
   ```
   > O Docker publica portas direto no iptables e ignora o `ufw`. Por isso o compose só publica 80/443 (nginx);
   > não adicione `ports:` a outros serviços.
4. Docker e Compose: siga https://docs.docker.com/engine/install/ubuntu/ e depois `sudo usermod -aG docker deploy`
   (saia e entre de novo). Confira com `docker compose version`.

## 2. DNS

Crie um registro **A** (e **AAAA**, se a VPS tiver IPv6) do domínio (ex.: `eventos.exemplo.com.br`) apontando para o IP
da VPS. Espere propagar: `dig +short eventos.exemplo.com.br` deve devolver o IP. Sem isso a emissão do certificado falha.

## 3. Código e configuração

```bash
git clone <url-do-repositorio> plataforma-eventos && cd plataforma-eventos
cp .env.prod.example .env.prod
chmod 600 .env.prod
```

Edite `.env.prod` (nunca vai para o git) e preencha:

| Variável | O que colocar |
|---|---|
| `DOMINIO` / `URL_PUBLICA` | domínio e `https://domínio` (sem barra no fim) |
| `EMAIL_LETSENCRYPT` | seu e-mail (avisos de vencimento) |
| `POSTGRES_PASSWORD` | `openssl rand -base64 24` |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `EMAIL_MODO=smtp` + `SMTP_*` | dados do seu provedor de e-mail (veja o passo 7) |
| `BACKUP_HORA`, `BACKUP_DIR` | horário (fuso de São Paulo) e pasta dos backups |

Gere os segredos no servidor e **não use `'` (aspas simples) em senhas**. Guarde uma cópia do `.env.prod` em lugar seguro
(gerenciador de senhas): sem o `JWT_SECRET` e a senha do banco não há como religar o sistema.

## 4. Subir e emitir o certificado HTTPS

```bash
# Ensaio primeiro (ambiente de testes da Let's Encrypt, sem limite de tentativas):
STAGING=1 ./scripts/prod/primeira-emissao.sh
# Se terminou sem erro, apague o certificado de teste e emita o real:
docker compose --env-file .env.prod -f docker-compose.prod.yml run --rm --entrypoint certbot certbot delete --cert-name SEU_DOMINIO
./scripts/prod/primeira-emissao.sh

# Com o certificado emitido, suba todo o resto:
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.prod -f docker-compose.prod.yml ps        # tudo "healthy"/"Up"
```

O que acontece: o nginx sobe com um certificado provisório autoassinado só para responder ao desafio HTTP-01; o certbot
emite o certificado real e o nginx passa a usá-lo. **A renovação é automática**: o container `certbot` tenta renovar duas vezes
por dia e o nginx recarrega o certificado a cada 6 h. Verifique com `curl -sI https://SEU_DOMINIO | head -1` (200) e
`curl -sI http://SEU_DOMINIO | head -1` (301 para https).

## 5. Primeiro administrador

O cadastro público não cria ADMIN. Crie o primeiro (senha com 12+ caracteres):

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml exec \
  -e ADMIN_NOME='Seu Nome' -e ADMIN_EMAIL='voce@exemplo.com.br' -e ADMIN_SENHA='uma-senha-longa-e-unica' \
  api npm run admin:criar
```

Entre em `https://SEU_DOMINIO/auth/login` e troque a senha em **Alterar senha** (o comando acima deixa a senha no histórico
do shell; apague com `history -c`).

## 6. Conferências depois de subir

- `curl -sI https://SEU_DOMINIO/auth/login` mostra `Strict-Transport-Security`, `Content-Security-Policy`,
  `X-Content-Type-Options`, `Referrer-Policy`.
- `curl -s -o /dev/null -w '%{http_code}\n' https://SEU_DOMINIO/nao-existe` → `404`.
- `nmap SEU_IP` (de fora) mostra só 22, 80 e 443.
- Faça um cadastro, um evento e abra o chat em dois navegadores.

## 7. E-mail (SMTP)

Com `EMAIL_MODO=smtp` a recuperação de senha envia e-mail de verdade. Qualquer provedor SMTP serve (Amazon SES, Brevo,
Mailgun, o servidor da sua hospedagem...). Porta 587 com `SMTP_SEGURO=false` (STARTTLS) ou 465 com `SMTP_SEGURO=true`.
`SMTP_REMETENTE` deve ser um endereço do seu domínio, com SPF/DKIM configurados no provedor (senão cai no spam). Se o envio
falhar, o usuário continua vendo a resposta normal e o erro aparece em `docker compose ... logs api`. Teste pedindo
"Esqueci minha senha" com seu próprio e-mail.

## 8. Backup e restauração

**Backup:** o container `backup` roda `pg_dump` todo dia no horário de `BACKUP_HORA`, grava em `BACKUP_DIR` (padrão
`./backups`) um `.sql.gz` conferido com `gzip -t`, e aos domingos guarda uma cópia semanal. Retenção: **7 diários e 4
semanais**. Para rodar um backup agora:

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml exec backup /usr/local/bin/backup.sh
ls -lh backups/diario
```

> Backup na mesma máquina não protege contra perda do servidor. Copie `backups/` para fora com frequência
> (ex.: `rsync -a deploy@servidor:plataforma-eventos/backups/ ./copia/` no seu computador, ou um bucket S3-compatível).

**Restauração** (o script só restaura em banco **vazio** e recusa arquivo corrompido):

```bash
# Teste de rotina, sem tocar nos dados reais (cria o banco "eventos_teste_restauracao"):
docker compose --env-file .env.prod -f docker-compose.prod.yml exec backup \
  /usr/local/bin/restaurar.sh /backups/diario/eventos-AAAAMMDD-HHMMSS.sql.gz eventos_teste_restauracao
docker compose --env-file .env.prod -f docker-compose.prod.yml exec database \
  psql -U eventos -d eventos_teste_restauracao -c 'select count(*) from usuarios'
docker compose --env-file .env.prod -f docker-compose.prod.yml exec database \
  psql -U eventos -d postgres -c 'drop database eventos_teste_restauracao'

# Desastre (servidor novo, volume do banco vazio): suba só o banco e restaure no banco padrão.
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d database
docker compose --env-file .env.prod -f docker-compose.prod.yml run --rm backup \
  /usr/local/bin/restaurar.sh /backups/diario/eventos-AAAAMMDD-HHMMSS.sql.gz
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d      # sobe o resto
```

(O `run` de `backup` precisa que a pasta `backups/` com o arquivo exista no servidor novo: copie-a antes.)
Restaure periodicamente num banco de teste: backup que nunca foi restaurado não é backup.

## 9. Atualizar a plataforma

```bash
cd plataforma-eventos
git fetch && git log --oneline HEAD..origin/main          # veja o que vem
docker compose --env-file .env.prod -f docker-compose.prod.yml exec backup /usr/local/bin/backup.sh   # backup antes
git pull
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
docker compose --env-file .env.prod -f docker-compose.prod.yml logs --tail 50 api
```

A API aplica as migrations sozinha ao iniciar (`prisma migrate deploy`). Há um breve corte enquanto os containers
reiniciam (uma instância só).

## 10. Rollback

1. Anote o commit atual (`git rev-parse HEAD`) antes de atualizar.
2. Se a versão nova falhar: `git checkout <commit-anterior>` e `docker compose ... up -d --build`.
3. Se a versão nova **aplicou migrations** que o código antigo não entende, volte também o banco: pare a API
   (`docker compose ... stop api front`), restaure o backup feito antes da atualização num banco novo e aponte para ele
   (ou apague o volume `pgdata`, suba só o `database` e restaure com o `restaurar.sh` como na seção 8), depois suba o código
   antigo. Por isso o backup antes de cada atualização é obrigatório.

## 11. Operação do dia a dia

- Logs: `docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f --tail 100 api` (rotação automática: 3 × 10 MB por serviço).
- Estado: `docker compose ... ps` (healthchecks de nginx, front, api e banco).
- Auditoria de ações sensíveis e usuários: telas do administrador (`/admin/auditoria`, `/admin/usuarios`).
- Atualizações de segurança do sistema: `sudo apt update && sudo apt -y upgrade` (e `docker compose pull` + `up -d --build` para imagens base).
- Sub-rede: o compose fixa `172.30.0.0/24` (IPs dos containers usados no `TRUST_PROXY`). Se colidir com outra rede do servidor,
  troque a sub-rede e os IPs em `docker-compose.prod.yml` e o `TRUST_PROXY` juntos.

## Limites conhecidos e como evoluir

- **Uma instância de API.** A presença no chat e o limite de envio de mensagens são em memória. Para várias instâncias:
  adaptador Redis do socket.io, contadores compartilhados e sticky sessions no nginx.
- **Pagamento simulado** (`PAGAMENTO_MODO=simulado`): nenhuma cobrança real.
- **Banco no mesmo servidor.** Para mais robustez, use um Postgres gerenciado e troque `DATABASE_URL`.
- Sem CI/CD: a atualização é manual (seção 9).

## Modo apresentação (turma inteira no mesmo Wi-Fi)

Todos os alunos saem pelo **mesmo IP público**, então os limites por IP precisam ser relaxados. Antes de apresentar, no `.env.prod`:

```
INTERNO_SEGREDO=<openssl rand -hex 24>   # o mesmo valor vai para o front e a API (o compose já repassa)
THROTTLE_GLOBAL_LIMITE=2000
THROTTLE_AUTH_IP_LIMITE=600
NGINX_LIMITE_GERAL=300r/s
NGINX_BURST_GERAL=600
NGINX_LIMITE_AUTH=300r/m
NGINX_BURST_AUTH=300
NGINX_CONEXOES=400
```

Depois `docker compose --env-file .env.prod -f docker-compose.prod.yml up -d` (o nginx relê o template ao recriar). Depois da
apresentação, apague essas linhas para voltar aos padrões (100/min global, 60/min de auth por IP, nginx 30 r/s e 10 r/m).

- **Login/cadastro/recuperar senha:** o limite de 5/min vale por IP **+ e-mail**: colegas não se afetam, quem erra a senha de uma conta continua limitado. O teto por IP (`THROTTLE_AUTH_IP_LIMITE`) contém varredura de e-mails.
- **Servidor do front:** as páginas públicas são renderizadas no servidor e saem do IP do container do front. Com `INTERNO_SEGREDO` a API reconhece o front e multiplica o limite de cada rota por `THROTTLE_INTERNO_FATOR` (50). O segredo só existe na rede do compose; o nginx **não** repassa esse cabeçalho vindo da internet (ele só encaminha `X-Forwarded-For`/`Host`), então um cliente de fora não consegue usá-lo.
- O teste de carga (`e2e/carga/`) e as recomendações de RAM/CPU estão em `docs/tarefas/f7-17-turma-100-relatorio.md`.

## Combina Agora — Modo Demo (`AGORA_DEMO`)

O modo de demonstração do Combina Agora simula fornecedores dinâmicos para apresentações interativas:
- Liga com `AGORA_DEMO=1` **apenas** quando `NODE_ENV !== 'production'`.
- Fornecedores marcados com `demo=true` aceitam pedidos automaticamente entre 3 a 8 segundos, avançam status a cada ~10 segundos até `CONCLUIDO` e respondem a chamados com preço.
- **Segurança:** O modo demo é impossível de ativar em produção. Caso `AGORA_DEMO=1` seja informado com `NODE_ENV=production`, o boot emite aviso no log e mantém o recurso permanentemente desativado.
