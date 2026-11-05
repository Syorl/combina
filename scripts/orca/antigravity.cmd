@echo off
rem Abre o Antigravity sempre no modo que aprova tudo (decisão do usuário em 04/11/2026).
rem Uso: scripts\orca\antigravity.cmd            -> conversa nova
rem      scripts\orca\antigravity.cmd -c         -> continua a última conversa
rem      scripts\orca\antigravity.cmd --model gemini-4-argon-high
"%LOCALAPPDATA%\agy\bin\agy.exe" --dangerously-skip-permissions %*
