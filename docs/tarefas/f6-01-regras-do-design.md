# Tarefa f6-01 — Levantar as regras das telas novas do design Combina

Executor: Antigravity

Branch: `tarefa/f6-01-regras-do-design`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-01-regras-do-design-relatorio.md`.
**Só documentação; não altere código.**

O produto passa a se chamar **Combina**. O design aprovado está em `docs/design/combina/` (`canvas.json` = índice
com o título de cada tela; cada `*.dc.html` é uma tela: as sem `Web` são de celular, as `Web*` de computador).
Leia o HTML e o `<script>` de cada tela (os dados de exemplo e as regras de validação estão no script). Leia também
os relatórios `docs/tarefas/*-relatorio.md` e `docs/especificacao.md` para saber o que já existe na API.

## 1. `docs/design/combina/README.md` (curto)
- Identidade visual: cores (hex e uso: primária, texto, fundo, sucesso, aviso, erro, info), fonte e pesos, raios,
  sombras, logo (SVG), padrão de ícones, espaçamentos — pronto para virar tema do Tailwind.
- Mapa de telas: tabela tela → rota proposta no Next → perfil → endpoint(s) da API que já existem ou "NOVO".

## 2. `docs/design/combina/funcionalidades-novas.md`
Para cada funcionalidade do design que **não existe** na API: favoritos; comparar propostas; pedir proposta (campos
novos); criar evento em 5 etapas (campos novos); dashboard do evento; **pagamento de sinal** (o usuário decidiu trocar
pagamento total por sinal: percentual, quando/como paga o restante, reembolso no cancelamento); contratação confirmada;
mudar a data (fornecedores confirmam disponibilidade e custo extra); fornecedor cancelou; ocorrências (abrir,
acompanhar, valor congelado, moderação decide); avaliação por 5 critérios e oculta até as duas partes avaliarem;
selo verificado; financeiro do fornecedor; métricas; portfólio (imagens); agenda do fornecedor; mudanças em
notificações, conta e admin; localização (GPS/cidade); estados da interface; PWA. Inclua outras que encontrar.

Para cada uma, em tópicos curtos: telas onde aparece; dados/campos; regras deduzidas do design (cite os números
que aparecem, ex.: prazos, limites, percentuais); o que muda no que já existe; **perguntas em aberto** numeradas
com uma recomendação cada; riscos de segurança (dono do recurso, dados pessoais, upload, valores).

No fim: ordem de implementação em tarefas pequenas, cada uma com executor (Antigravity = API e regras;
Sonnet = upload, PWA, autenticação, front) e dependências.

## Pronto quando
Os dois arquivos commitados na branch; relatório com o número de funcionalidades e de perguntas em aberto.
