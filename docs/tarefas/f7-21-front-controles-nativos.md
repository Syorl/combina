# Tarefa f7-21 — Nenhum controle nativo quebrando o design (data, hora, checkbox, arquivo…)

Executor: Argon

Branch: `tarefa/f7-21-front-controles-nativos` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-21-front-controles-nativos-relatorio.md`. **Só `front/`.**

O usuário disse, com estas palavras, que não quer que **nada** quebre o design. Depois das caixas de seleção (f7-18),
mostrou o calendário nativo do `<input type="date">` (fundo cinza do sistema, "Limpar"/"Hoje" em azul, quadradinhos)
no formulário de evento. Faça a mesma limpeza para **todos** os controles nativos.

1. **`CampoData`** (e intervalo, se houver uso) em `components/ui/`: campo em pílula com máscara `dd/mm/aaaa` digitável
   + calendário próprio em vidro (mês/ano navegáveis, semana começando no domingo, hoje marcado, dias fora do limite
   `min`/`max` desabilitados, botões "Hoje" e "Limpar" no estilo do Combina), claro/escuro, Motion com reduced-motion.
   No celular abre como folha inferior (`Folha`). Teclado completo no padrão ARIA *dialog + grid* (setas, PageUp/Down
   muda mês, Home/End, Enter, Esc). Envia em formulário o mesmo valor ISO `AAAA-MM-DD` de hoje (input oculto com `name`),
   compatível com Server Actions, rascunhos e validações existentes. Reaproveite o visual do calendário da agenda
   (f7-12) quando fizer sentido.
2. **Hora** (`type="time"`/`datetime-local`): seletor próprio (horas e minutos em passos de 15 min, digitável).
3. **Checkbox, radio e interruptores**: estilo do Combina em todos (o "Ainda não sei a data" do print usa o nativo).
4. **Arquivo** (`type="file"`): área de soltar/escolher no estilo do app (upload de logo, capa, portfólio, foto).
5. **Número** (`type="number"`): sem as setinhas nativas; botões −/+ quando fizer sentido (convidados).
6. Barras de rolagem, `autofill` amarelo/azul do Chrome e foco azul padrão: ajuste ao tema (claro e escuro).

Procure com `grep -rnE 'type="(date|time|datetime-local|checkbox|radio|file|number)"' front/src` e troque **todos**.
Não mexa no comportamento (validações, nomes dos campos). Ajuste os testes e2e que usam `fill` em data/hora.

Verificação: build e lint; `npm run e2e` verde; navegador em 375 e 1280 px, claro e escuro, com lista das telas
conferidas e capturas em `docs/design/capturas/f7-21/`. Zero ocorrências restantes no grep acima (salvo inputs
ocultos usados pelos componentes novos).
