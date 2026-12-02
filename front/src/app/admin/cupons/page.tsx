import { Pagina } from '@/components/layout/pagina';
import { CartaoNumero, Paginacao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import type { Cupom } from '@/features/cupons/actions';
import { DesativarCupomAdmin } from '@/features/cupons/desativar-admin';
import { formatarBRL } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Cupons · Admin' };

type CupomAdmin = Cupom & { fornecedor: string };

export default async function CuponsAdmin({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const r = await buscar<PaginaApi<CupomAdmin>>('/admin/cupons', { query: { pagina, porPagina: 20 } });
  const usos = r.dados.reduce((s, c) => s + c.usos, 0);
  const desconto = r.dados.reduce((s, c) => s + Number(c.descontoDado), 0);
  return (
    <Pagina titulo="Cupons" descricao="Visão geral dos cupons da plataforma. Desative os abusivos.">
      <div className="grid grid-cols-3 gap-3">
        <CartaoNumero rotulo="Cupons" valor={r.total} />
        <CartaoNumero rotulo="Usos (nesta página)" valor={usos} />
        <CartaoNumero rotulo="Desconto dado (página)" valor={formatarBRL(desconto.toFixed(2))} />
      </div>
      {r.dados.length === 0 ? (
        <Vazio icone="inbox">Nenhum cupom criado ainda.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {r.dados.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="break-all font-extrabold tracking-wider tabular-nums">{c.codigo}</span>
                <span className="text-sm text-combina-text-muted">
                  {c.fornecedor} · {c.tipo === 'PERCENTUAL' ? `${Number(c.valor)}%` : formatarBRL(c.valor)} · {c.usos}{c.limiteTotal ? `/${c.limiteTotal}` : ''} usos · {formatarBRL(c.descontoDado)} em descontos
                </span>
              </div>
              <div className="flex items-center gap-3">
                {c.desativadoPeloAdmin ? <Selo cor="vermelho">Desativado</Selo> : c.ativo ? <Selo cor="verde">Ativo</Selo> : <Selo cor="amarelo">Pausado</Selo>}
                {c.desativadoPeloAdmin ? null : <DesativarCupomAdmin id={c.id} codigo={c.codigo} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/admin/cupons" pagina={r.pagina} totalPaginas={r.totalPaginas} />
    </Pagina>
  );
}
