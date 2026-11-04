# Tarefa f6-22 — Modo escuro, animações melhores, imagens do fornecedor e foto de perfil em todo lugar

Executor: Sonnet

Branch: `tarefa/f6-22-escuro-animacoes-imagens`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-22-escuro-animacoes-imagens-relatorio.md`.
Pedido do usuário: resolver as pendências, modo escuro, desconectar dispositivos, animações melhores (usar skill),
imagens para os fornecedores e foto de perfil do usuário. O Antigravity faz bairros (f6-21) em paralelo: no
`schema.prisma` só acrescente no fim e o mínimo de relações.

## 1. Modo escuro
- Tokens escuros para toda a paleta do Combina (fundo, superfícies em camadas, texto, bordas, primária ajustada para
  contraste AA, estados de sucesso/aviso/erro/info, sombras), via CSS variables + `dark:` do Tailwind.
- Preferência: Sistema / Claro / Escuro no menu da conta e em `/conta` (cookie simples lido no servidor para não
  piscar na primeira pintura); `color-scheme` e `theme-color` do PWA acompanham.
- Mapas (tiles escurecidos por filtro só no modo escuro), ilustrações, gráficos, imagens e popups revisados.
  Contraste AA conferido nas telas principais.

## 2. Animações (use as skills)
Rode `vectorlab-ux-skills:motion`, `vectorlab-ux-skills:transitions` e `vectorlab-ux-skills:reduced-motion` e aplique:
curvas e durações consistentes (tokens de movimento), entradas/saídas de popups e toasts, transição de abas, listas,
troca de tema sem flash, feedback de toque, carregamentos. Tudo `transform`/`opacity`, reduced-motion respeitado.
Liste no relatório o que mudou e por quê.

## 3. Imagens
- **Fornecedor**: além do portfólio, **logo** e **capa** próprias (API + front, mesmo pipeline seguro do portfólio:
  magic bytes, `sharp`, sem EXIF, nomes UUID; logo quadrada 512 px, capa 1920×640). Usar na busca, loja, propostas,
  chat, contratações e favoritos; sem imagem → ilustração da categoria.
- **Usuário**: a foto de perfil (f6-17) aparece em todo lugar onde há avatar: cabeçalho, menu, chat, avaliações,
  equipe, propostas, admin. Fallback: iniciais coloridas.
- **Imagens de exemplo** para a carga `seed:demo`: gere localmente (sem baixar da internet) logos e capas por
  categoria a partir das ilustrações/cores do Combina com `sharp`, e use-as nos fornecedores de exemplo; a carga
  continua recusando produção.

## 4. Pendências
- **Dispositivos conectados**: já existe em `/conta/seguranca` (f6-17); confira ponta a ponta (entrar em dois
  navegadores, encerrar um, encerrar todos os outros) e dê destaque: item "Dispositivos conectados" no menu da conta,
  ícone do aparelho, "este aparelho", última atividade, confirmação em popup.
- Conferir no navegador o popup **Avaliar** (prepare uma contratação apta ajustando a data no banco) e a **troca de
  e-mail** (link no log da API).
- Silenciar conversa: depois que a f6-19 estiver na `main` (`git merge main`), confirmar que o botão abre no estado real.

## Verificação
API: build, `npm test`, `npm run test:integration` (banco `eventos_test_sonnet`). Front: build e lint. Navegador em
375 e 1280 px, claro e escuro: liste no relatório as telas conferidas.
