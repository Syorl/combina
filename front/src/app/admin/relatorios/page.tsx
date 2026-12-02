import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';

export const metadata = { title: 'Relatórios' };

const RELATORIOS = {
  contratacoes: 'Contratações',
  financeiro: 'Financeiro',
  usuarios: 'Usuários',
  fornecedores: 'Fornecedores',
} as const;

export default function PaginaRelatorios() {
  return (
    <Pagina titulo="Relatórios" descricao="Baixe os dados em CSV (abre no Excel). Cada exportação fica registrada na auditoria.">
      <Secao titulo="Exportar CSV">
        {/* POST same-origin: o BFF chama a API com o token do cookie e devolve o arquivo; o token não chega à página. */}
        <form method="post" action="/bff/relatorio-admin" className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="r-tipo" className="text-sm font-semibold">Relatório</label>
            <select id="r-tipo" name="tipo" className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3 text-base">
              {Object.entries(RELATORIOS).map(([v, rotulo]) => <option key={v} value={v}>{rotulo}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="r-periodo" className="text-sm font-semibold">Período</label>
            <select id="r-periodo" name="periodo" defaultValue="30d" className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3 text-base">
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="12m">Últimos 12 meses</option>
              <option value="todos">Tudo</option>
            </select>
          </div>
          <button type="submit" className="inline-flex min-h-12 items-center gap-2 rounded-[12px] bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
            <Icone nome="download" tamanho={18} />
            Baixar CSV
          </button>
        </form>
      </Secao>
    </Pagina>
  );
}
