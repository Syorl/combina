# Relatório f6-04-front-tema-combina
Branch: tarefa/f6-04-front-tema-combina
Status: parcial (tema, estrutura e telas existentes feitos; capturas de tela não puderam ser salvas, ver "Dúvidas")

## Feito (só `front/`)
- **Tema:** tokens do Combina no Tailwind v4 (`@theme` em `front/src/styles/globals.css`: cores `combina-*`, raios 6–28 px, sombras `card/hover/dropdown`); fonte Plus Jakarta Sans variável servida do próprio site via `next/font/local` (`front/src/app/fonts/`, sem rede no build); logo em SVG e ícones de traço inline (`components/ui/icones.tsx`, sem biblioteca); foco visível terracota de 2 px e alvos de toque ≥ 44 px definidos na base; respeita `prefers-reduced-motion`.
- **Migração de cores:** todas as classes antigas (slate/indigo/red/green/amber) foram trocadas pelos tokens do Combina em todo o `front/src`.
- **Estrutura:** cabeçalho de computador (logo, navegação em pílula com item ativo, sino com contador, avatar com iniciais, sair) e **barra inferior no celular** (até 5 itens com ícone), por perfil (organizador, fornecedor, admin) em `components/layout/{pagina,navegacao}.tsx`; contêiner de 1200 px como no design.
- **Componentes base:** botões (primário, escuro, secundário), campos (14 px, borda 1,5 px), cartões, chips de status (`Selo`), diálogos de confirmação, estado **vazio** (ícone + texto + ação), **carregando** (esqueleto), **erro** e **não encontrado** no visual do Combina.
- **Telas refeitas:** boas-vindas pública (`/`, só com informações verdadeiras: sem fornecedores nem números inventados; logado vai para o painel), entrar / criar conta / recuperar e redefinir senha (cartão com a marca), **Início** por perfil (organizador: convites, próximos eventos, equipe; fornecedor: status da loja e pedidos recentes; admin: cartões do resumo), e as demais telas existentes (busca e loja do fornecedor, meus eventos, evento com orçamento/tarefas/cronograma/equipe, solicitação e propostas, contratações, chat, notificações, conta, denúncias, painel do fornecedor, admin: fila, usuários, auditoria) pelos componentes e tokens novos.
- Segurança mantida: BFF, `server-only`, cookie httpOnly, nenhum `NEXT_PUBLIC_`.

## Verificação
- `front/`: `npm run build` e `npm run lint` ok (0 avisos); API compila (sem mudanças).
- Stack local (compose com override local): 25 telas abertas por perfil (organizador 14, fornecedor 6, admin 5), todas com status 200, **sem erro no console** e com a fonte Jakarta aplicada.
- Medições no navegador em celular (390×844) e computador (1280×800): sem rolagem horizontal; barra inferior só no celular e navegação de topo só no computador; botão primário `rgb(217,56,30)` com raio 16 px; alvos interativos ≥ 44 px (corrigi abas do evento, filtros do admin e de notificações e links de ação que estavam com 32–40 px).

## Partes do design que ficaram pendentes (a API ainda não tem; nada foi inventado)
Seletor de local/cidade no cabeçalho e tela Localização; favoritos; sinal/pagamento do sinal e custódia; comparar propostas; ocorrências; alterar data com aceite; fornecedor cancelou com substitutos; agenda do fornecedor e "disponível hoje"; portfólio; financeiro; métricas; selo Verificado; avaliação com 5 critérios e double blind; faixa de orçamento/anexo ao pedir proposta; criar evento em 5 etapas (hoje é um formulário único); exportar/excluir dados da conta; instalar como app (PWA). Rotas continuam as atuais (`/organizador/...`, `/fornecedor/...`), sem renomear para `/app/...`: a troca de URLs fica para quando essas telas existirem.

## Desvios do pedido
- Mantive as rotas existentes e a navegação possível com os dados atuais (o design tem "Propostas" e "Mensagens" como abas; aqui as abas são Meus eventos, Fornecedores e Contratações, e o chat fica dentro da solicitação).
- Cabeçalho sem o seletor de local (pendente, acima).

## Dúvidas
- **Capturas de tela:** o navegador de teste (Playwright MCP) roda em outro contêiner; as imagens ficam lá dentro e não aparecem no disco da máquina, então não consegui salvá-las nem citar caminhos. Ficaram as medições acima. Se quiser as imagens, rodar localmente `npx playwright screenshot` contra `http://localhost:3000` (celular 390×844 e computador 1280×800) nas telas: `/`, `/auth/login`, `/painel`, `/organizador/eventos/:id/orcamento`, `/organizador/marketplace`, `/admin/denuncias`.
- Contraste: o design usa `#DADDE3` na borda dos campos (baixo contraste não textual); mantive como no design. Rever com o design se for exigência de acessibilidade AA estrita.
