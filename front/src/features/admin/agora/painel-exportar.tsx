import { Secao, classeBotao } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';

export function PainelExportar() {
  return (
    <div className="flex flex-col gap-6">
      <Secao
        titulo="Exportação de relatórios CSV"
        descricao="Gere planilhas em formato CSV com todos os dados protegidos contra CSV Injection. Todas as exportações são registradas em auditoria."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-combina-border bg-combina-surface p-5">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 font-bold text-combina-dark">
                <Icone nome="download" tamanho={18} />
                <span>Relatório detalhado de pedidos</span>
              </div>
              <p className="text-xs leading-relaxed text-combina-text-subtle">
                Inclui todos os pedidos imediatos, clientes, fornecedores, bairros, status, valores totais e timestamps de criação/aceite.
              </p>
            </div>
            <a
              href="/api/admin/agora/exportar?tipo=pedidos"
              download
              className={classeBotao}
            >
              <Icone nome="download" tamanho={18} />
              Baixar CSV de Pedidos
            </a>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-combina-border bg-combina-surface p-5">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 font-bold text-combina-dark">
                <Icone nome="grafico" tamanho={18} />
                <span>Relatório de métricas e bairros</span>
              </div>
              <p className="text-xs leading-relaxed text-combina-text-subtle">
                Exporta métricas consolidadas de demanda por bairro, volume total de pedidos atendidos e faturamento acumulado por região.
              </p>
            </div>
            <a
              href="/api/admin/agora/exportar?tipo=metricas"
              download
              className={classeBotao}
            >
              <Icone nome="download" tamanho={18} />
              Baixar CSV de Métricas
            </a>
          </div>
        </div>
      </Secao>
    </div>
  );
}
