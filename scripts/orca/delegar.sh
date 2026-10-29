#!/usr/bin/env bash
# Despacha uma tarefa para um worker do Orca e devolve só o essencial.
#
# Uso:
#   scripts/orca/delegar.sh <worker> <tarefa-id>          envia docs/tarefas/<id>.md e espera terminar
#   scripts/orca/delegar.sh <worker> --msg "<texto>"      envia uma mensagem livre e espera a resposta
#   scripts/orca/delegar.sh <worker> --ler                lê o fim da tela do worker
#
# <worker> é o nome da pasta da worktree no Orca (ex.: Antigravity, Sonnet).
set -euo pipefail

ORCA="${ORCA_CLI:-C:/Users/Syorl-win/AppData/Local/Programs/orca/resources/bin/orca.cmd}"
ESPERA_MS="${ESPERA_MS:-1800000}"   # 30 min por turno
LINHAS="${LINHAS:-25}"

orca() { cmd //c "$ORCA" "$@"; }

worker="${1:?informe o worker (ex.: Antigravity, Sonnet)}"
acao="${2:?informe a tarefa-id, --msg ou --ler}"

terminal=$(orca terminal list --json | node -e '
  let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
    const j = JSON.parse(s); const lista = j.terminals || (j.result && j.result.terminals) || [];
    const alvo = lista.find(t => t.connected && t.worktreePath.split("/").pop() === process.argv[1]);
    if (!alvo) { console.error(`worker "${process.argv[1]}" não encontrado entre os terminais do Orca`); process.exit(1); }
    console.log(alvo.handle);
  });' "$worker")

ler() { orca terminal read --terminal "$terminal" | tail -n "$LINHAS"; }

if [ "$acao" = "--ler" ]; then
  ler; exit 0
elif [ "$acao" = "--msg" ]; then
  texto="${3:?informe o texto da mensagem}"
else
  [ -f "docs/tarefas/$acao.md" ] || { echo "docs/tarefas/$acao.md não existe" >&2; exit 1; }
  # A worktree do worker pode estar numa branch antiga: primeiro ela vai para a branch da tarefa,
  # criada a partir da main, para enxergar o AGENTS.md e o pedido atualizados.
  base="${acao%-correcoes}"
  texto="Aqui é o Claude (coordenador). Passo 1: rode 'git switch tarefa/$base' se essa branch já existir, senão 'git switch -c tarefa/$base main'. Passo 2: leia o AGENTS.md e execute docs/tarefas/$acao.md. Ao terminar, responda só: CONCLUÍDO $acao (ou BLOQUEADO $acao: motivo)."
fi

[ "${SO_ESPERAR:-0}" = "1" ] || orca terminal send --terminal "$terminal" --text "$texto" --enter --wait-submit 15 >/dev/null

# "tui-idle" dispara em pausas curtas do agente (ex.: lendo arquivos). Para tarefas, só consideramos
# concluído quando o relatório estiver commitado na branch da tarefa e o terminal estiver ocioso.
relatorio_commitado() { git cat-file -e "tarefa/$base:docs/tarefas/$acao-relatorio.md" 2>/dev/null; }
limite=$(( $(date +%s) + ESPERA_MS / 1000 ))
while :; do
  orca terminal wait --terminal "$terminal" --for tui-idle --timeout-ms 300000 >/dev/null 2>&1 || true
  if [ -z "${base:-}" ] || relatorio_commitado; then break; fi
  if [ "$(date +%s)" -ge "$limite" ]; then echo "(aviso: tempo de espera esgotado; worker ainda pode estar rodando)"; break; fi
  sleep 20
done
ler
