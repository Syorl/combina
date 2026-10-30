# Tarefa f6-04 — Visual Combina: tema, estrutura e telas que já existem

Executor: Sonnet

Branch: `tarefa/f6-04-front-tema-combina`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-04-front-tema-combina-relatorio.md`.
Design: `docs/design/combina/` (`README.md` tem tokens e o mapa de telas; cada `*.dc.html` é uma tela — as sem `Web`
são celular, as `Web*` computador). **Só `front/`**; não mexa na API (o Antigravity está trabalhando nela).

## Escopo
1. Tema: tokens do Combina no Tailwind (cores, raios, sombras), fonte Plus Jakarta Sans via `next/font`, logo em SVG,
   ícones de traço inline (sem biblioteca pesada), foco visível como no design.
2. Estrutura: cabeçalho de computador (logo, navegação, local, notificações, avatar) e barra inferior no celular,
   por perfil (organizador, fornecedor, admin), igual ao design; componentes base (botões, campos, cartões, chips,
   folhas/diálogos, estados de carregando/vazio/erro de `Estados*.dc.html`).
3. Refazer no visual do design **as telas que já existem**: boas-vindas (pública), entrar/criar conta/recuperar
   senha, início, busca e loja do fornecedor (com o que a API já tem), meus eventos, evento (orçamento, tarefas,
   cronograma, equipe), solicitação/propostas, contratações, mensagens/chat, notificações, conta, denunciar,
   painel do fornecedor (perfil, serviços, pedidos), admin (resumo, fila, usuários, auditoria).
   Onde o design mostra algo que a API ainda não tem (sinal, favoritos, ocorrências, métricas...), **não invente
   dados**: deixe o espaço com estado vazio ou oculto, anotando no relatório quais partes ficaram pendentes.
4. Celular e computador responsivos; acessibilidade como no design (alvos ≥ 44 px, rótulos, contraste).
5. Mantenha o padrão de segurança atual (BFF, `server-only`, cookie httpOnly, sem `NEXT_PUBLIC_` com segredo).

## Verificação
`front/`: build e lint. Stack local: as telas abrem por perfil, sem erro no console; capturas de tela (celular e
computador) de 4–6 telas principais salvas fora do repositório e citadas no relatório.
