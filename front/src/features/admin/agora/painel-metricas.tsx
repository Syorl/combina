'use client';

import { CartaoNumero, Secao, Vazio } from '@/components/ui/blocos';
import { MapaCalorSvg } from './mapa-calor-svg';
import type { PainelMetricasDados } from './tipos';

interface Props {
  dados: PainelMetricasDados;
}

export function PainelMetricas({ dados }: Props) {
  // Gráfico de barras SVG de Pedidos por Hora
  const maxPedidosHora = Math.max(1, ...dados.pedidosPorHora.map((h) => h.total));
  const alturaGrafico = 160;
  const larguraSvg = 720;
  const larguraBarra = 22;
  const espaco = (larguraSvg - 24 * larguraBarra) / 25;

  return (
    <div className="flex flex-col gap-6">
      {/* Cards de KPIs Principais */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CartaoNumero
          rotulo="Tempo médio de aceite"
          valor={`${dados.tempoMedioAceiteMin.toFixed(1)} min`}
          detalhe="Da criação ao aceite pelo fornecedor"
          cor={dados.tempoMedioAceiteMin > 5 ? 'vermelho' : 'verde'}
        />
        <CartaoNumero
          rotulo="Taxa de recusa"
          valor={`${dados.taxaRecusaPct.toFixed(1)}%`}
          detalhe="Pedidos recusados pelo fornecedor"
          cor={dados.taxaRecusaPct > 15 ? 'vermelho' : 'cinza'}
        />
        <CartaoNumero
          rotulo="Taxa de expiração"
          valor={`${dados.taxaExpiracaoPct.toFixed(1)}%`}
          detalhe="Sem resposta dentro da janela"
          cor={dados.taxaExpiracaoPct > 10 ? 'vermelho' : 'cinza'}
        />
        <CartaoNumero
          rotulo="Cancelamento súbito"
          valor={`${dados.taxaCancelamentoEmCimaDaHoraPct.toFixed(1)}%`}
          detalhe="Cancelado em cima da hora"
          cor={dados.taxaCancelamentoEmCimaDaHoraPct > 5 ? 'vermelho' : 'cinza'}
        />
      </div>

      {/* Gráfico: Pedidos por hora do dia */}
      <Secao
        titulo="Pedidos por hora do dia"
        descricao="Distribuição histórica do volume de pedidos ao longo das 24 horas."
      >
        <div tabIndex={0} role="region" aria-label="Gráfico de pedidos por hora do dia" className="overflow-x-auto rounded-2xl border border-combina-border bg-combina-surface p-4 focus-visible:outline-2 focus-visible:outline-combina-primary">
          <svg
            viewBox={`0 0 ${larguraSvg} ${alturaGrafico + 40}`}
            className="mx-auto block max-w-full"
            style={{ width: '100%', maxHeight: '280px', minWidth: '480px' }}
            role="img"
            aria-label="Gráfico de pedidos por hora do dia"
          >
            {/* Linhas de grade de fundo */}
            <line
              x1="0"
              y1={alturaGrafico}
              x2={larguraSvg}
              y2={alturaGrafico}
              style={{ stroke: 'var(--color-combina-border-base)' }}
              strokeWidth="1"
            />
            <line
              x1="0"
              y1={alturaGrafico / 2}
              x2={larguraSvg}
              y2={alturaGrafico / 2}
              style={{ stroke: 'var(--color-combina-border-light)' }}
              strokeDasharray="4 4"
            />

            {dados.pedidosPorHora.map((h, i) => {
              const x = espaco + i * (larguraBarra + espaco);
              const alturaBarra = (h.total / maxPedidosHora) * (alturaGrafico - 20);
              const y = alturaGrafico - alturaBarra;

              return (
                <g key={h.hora} className="transition-opacity hover:opacity-80">
                  <title>{`${h.hora}h: ${h.total} pedidos`}</title>
                  <rect
                    x={x}
                    y={y}
                    width={larguraBarra}
                    height={Math.max(2, alturaBarra)}
                    rx="4"
                    style={{ fill: h.total > 0 ? 'var(--cor-acao)' : 'var(--color-combina-border-light)' }}
                  />
                  {h.total > 0 ? (
                    <text
                      x={x + larguraBarra / 2}
                      y={y - 4}
                      style={{ fill: 'var(--color-combina-dark)' }}
                      fontSize="10"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {h.total}
                    </text>
                  ) : null}
                  <text
                    x={x + larguraBarra / 2}
                    y={alturaGrafico + 16}
                    style={{ fill: 'var(--color-combina-text-muted)' }}
                    fontSize="9"
                    fontWeight="semibold"
                    textAnchor="middle"
                  >
                    {h.hora}h
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </Secao>

      {/* Categorias mais pedidas */}
      <Secao
        titulo="Categorias mais pedidas"
        descricao="Participação de cada categoria no volume total de pedidos atendidos."
      >
        {dados.categoriasMaisPedidas.length === 0 ? (
          <Vazio icone="caixa">Nenhum pedido registrado para categorização.</Vazio>
        ) : (
          <div className="flex flex-col gap-3">
            {dados.categoriasMaisPedidas.map((c) => (
              <div key={c.categoria} className="flex flex-col gap-1 text-sm">
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-combina-dark">{c.categoria}</span>
                  <span className="text-combina-text-subtle tabular-nums">
                    {c.total} {c.total === 1 ? 'pedido' : 'pedidos'} ({c.porcentagem.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-combina-background">
                  <div
                    className="h-full rounded-full bg-combina-primary transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(2, c.porcentagem))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Secao>

      {/* Mapa de Calor por Bairro em SVG Puro */}
      <Secao
        titulo="Mapa de calor por bairro"
        descricao="Distribuição geográfica de demanda imediata por bairro da cidade (SVG puro sem serviços externos)."
      >
        <MapaCalorSvg bairros={dados.mapaCalorBairros} />
      </Secao>
    </div>
  );
}
