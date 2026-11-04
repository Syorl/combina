# Tarefa f7-12 — "Me surpreenda", parte 2: o lado do fornecedor e o onboarding

Executor: OpusDesign

Branch: `tarefa/f7-12-design-fornecedor` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-12-design-fornecedor-relatorio.md`. **Só `front/`.**
A f7-07 ficou ótima. Continue com a mesma carta branca e as mesmas regras (desempenho, AA, reduced-motion, sem copiar
outros produtos). O Sonnet está no popup de Entrar/Criar conta (`app/auth`, `@modal/(.)auth`): não mexa nisso.

## Use as APIs novas (já na `main`; leia os relatórios f7-01 e f7-03)
1. **Painel do fornecedor com métricas** (`GET /fornecedores/me/metricas?periodo=`): visitas, pedidos, taxa e tempo de
   resposta, propostas aceitas, faturamento, nota — gráficos bonitos e legíveis (claro e escuro), comparação com o
   período anterior, dicas acionáveis ("responda em menos de 2 h para ganhar o selo"). Use a skill `dataviz`.
   Sem biblioteca de gráficos pesada: SVG próprio ou algo muito leve.
2. **Agenda do fornecedor** (`/fornecedores/me/agenda`): calendário mensal elegante, bloquear dias/intervalos com
   motivo (popup), contratações marcadas automaticamente (sem poder apagar), navegação por teclado.
3. **Pacotes**: gestão em `/fornecedor` (criar, editar, ativar, ordenar arrastando — máx. 10) e exibição na loja e na
   vitrine pública em cartões elegantes com "a partir de R$ X"; "Pedir orçamento deste pacote" leva `pacoteId`.
   Calendário de disponibilidade na loja (`GET /fornecedores/:id/disponibilidade?mes=`).
4. **Onboarding** em 3 passos com escolhas visuais (tipo de evento, data, cidade/bairro) que já cria o evento — para o
   organizador recém-cadastrado; e um onboarding curto do fornecedor (logo/capa, primeiro pacote, agenda).

Skills: `frontend-design:frontend-design`, `dataviz`, `design-superpowers:creative`, as de motion e, no fim,
`vectorlab-ux-skills:ux-audit`. Commits pequenos por tela. Verificação: build e lint; navegador em 375 e 1280 px,
claro e escuro; capturas em `docs/design/capturas/f7-12/`; JS antes/depois.
