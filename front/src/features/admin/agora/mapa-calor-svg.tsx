'use client';

import { useState } from 'react';
import type { BairroCalor } from './tipos';

interface Props {
  bairros: BairroCalor[];
}

export function MapaCalorSvg({ bairros }: Props) {
  const [selecionado, setSelecionado] = useState<BairroCalor | null>(null);

  if (bairros.length === 0) {
    return (
      <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-combina-border-focus p-8 text-center text-sm text-combina-text-subtle">
        Nenhum dado de pedido por bairro disponível para o mapa de calor no momento.
      </div>
    );
  }

  // Ordena por intensidade decrescente
  const itens = [...bairros].sort((a, b) => b.intensidade - a.intensidade);

  // Calcula tamanho da grade
  const total = itens.length;
  const colunas = total <= 4 ? 2 : total <= 9 ? 3 : total <= 16 ? 4 : 5;
  const linhas = Math.ceil(total / colunas);

  const celulaLargura = 120;
  const celulaAltura = 80;
  const espaco = 8;
  const larguraSvg = colunas * celulaLargura + (colunas - 1) * espaco;
  const alturaSvg = linhas * celulaAltura + (linhas - 1) * espaco;

  const obterCor = (intensidade: number) => {
    // Escala na cor de ação do perfil (tinta no admin), nos dois modos de cor
    const opacidade = Math.max(0.12, Math.min(0.95, 0.12 + intensidade * 0.83));
    return `color-mix(in srgb, var(--cor-acao) ${Math.round(opacidade * 100)}%, transparent)`;
  };

  const obterCorTexto = (intensidade: number) => {
    return intensidade > 0.45 ? 'var(--color-combina-surface)' : 'var(--color-combina-dark)';
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-combina-text-subtle">
        <span className="font-semibold">Intensidade de demanda por bairro</span>
        <div className="flex items-center gap-1.5">
          <span>Menor</span>
          <div className="flex h-3 w-28 overflow-hidden rounded-full border border-combina-border-focus">
            <div className="flex-1 bg-combina-primary/15" />
            <div className="flex-1 bg-combina-primary/40" />
            <div className="flex-1 bg-combina-primary/70" />
            <div className="flex-1 bg-combina-primary/95" />
          </div>
          <span>Maior</span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-combina-border bg-combina-surface p-4">
        <svg
          viewBox={`0 0 ${larguraSvg} ${alturaSvg}`}
          className="mx-auto block max-w-full"
          style={{ width: '100%', maxHeight: '420px', minWidth: '320px' }}
          role="img"
          aria-label="Grade do mapa de calor de pedidos do Combina Agora por bairro"
        >
          {itens.map((b, idx) => {
            const col = idx % colunas;
            const lin = Math.floor(idx / colunas);
            const x = col * (celulaLargura + espaco);
            const y = lin * (celulaAltura + espaco);
            const corFundo = obterCor(b.intensidade);
            const corTexto = obterCorTexto(b.intensidade);
            const ativo = selecionado?.bairroId === b.bairroId;

            return (
              <g
                key={b.bairroId}
                tabIndex={0}
                role="button"
                aria-label={`Bairro ${b.bairroNome}: ${b.totalPedidos} pedidos, total ${b.faturamentoTotal}`}
                onMouseEnter={() => setSelecionado(b)}
                onMouseLeave={() => setSelecionado(null)}
                onFocus={() => setSelecionado(b)}
                onBlur={() => setSelecionado(null)}
                className="cursor-pointer transition-opacity focus:outline-none"
              >
                <rect
                  x={x}
                  y={y}
                  width={celulaLargura}
                  height={celulaAltura}
                  rx={8}
                  style={{ fill: corFundo, stroke: ativo ? 'var(--color-combina-dark)' : 'var(--color-combina-border-base)' }}
                  strokeWidth={ativo ? 2.5 : 1}
                />
                <text
                  x={x + 10}
                  y={y + 24}
                  style={{ fill: corTexto }}
                  fontSize="12"
                  fontWeight="bold"
                  className="select-none"
                >
                  {b.bairroNome.length > 13 ? `${b.bairroNome.slice(0, 11)}…` : b.bairroNome}
                </text>
                <text
                  x={x + 10}
                  y={y + 45}
                  style={{ fill: corTexto }}
                  fontSize="15"
                  fontWeight="800"
                  className="select-none"
                >
                  {b.totalPedidos} {b.totalPedidos === 1 ? 'pedido' : 'pedidos'}
                </text>
                <text
                  x={x + 10}
                  y={y + 64}
                  style={{ fill: corTexto }}
                  fontSize="11"
                  opacity={0.9}
                  className="select-none"
                >
                  {b.faturamentoTotal}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {selecionado ? (
        <div className="rounded-xl bg-combina-background p-3 text-sm">
          <p className="font-bold text-combina-dark">
            {selecionado.bairroNome}:{' '}
            <span className="font-normal text-combina-text-subtle">
              {selecionado.totalPedidos} pedidos atendidos ({selecionado.faturamentoTotal} faturados) · Intensidade {Math.round(selecionado.intensidade * 100)}%
            </span>
          </p>
        </div>
      ) : (
        <p className="text-center text-xs text-combina-text-muted">
          Passe o mouse ou toque num bairro da grade para ver detalhes.
        </p>
      )}
    </div>
  );
}
