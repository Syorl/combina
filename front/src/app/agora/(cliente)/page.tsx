import type { Metadata } from 'next';
import Link from 'next/link';
import { Icone } from '@/components/ui/icones';
import { RepetirUltimo } from '@/features/agora/repetir';
import { normalizarAbertos, normalizarOfertas, normalizarUltimo } from '@/features/agora/normalizar';
import { COMBOS_PADRAO, ehCategoria, ehModo, normalizarCombo } from '@/features/agora/rotulos';
import { TopoAgora, type FiltrosAgora } from '@/features/agora/topo';
import { AbertosPerto, FaixaOfertas } from '@/features/agora/vitrine';
import { chamarApi } from '@/lib/api';
import { lerLocal } from '@/lib/local';
import type { ComboAgora } from '@/types/agora-cliente';

export const metadata: Metadata = {
  title: 'Pra agora',
  description: 'Comida, bebida, gelo, som ou uma mesa no bar, de quem está aberto perto de você e entrega hoje.',
};

type Busca = { categoria?: string; modo?: string; combo?: string; pessoas?: string; horario?: string; vista?: string };

/** Algumas rotas podem devolver `{ itens: [...] }` em vez da lista pura. */
const lista = <T,>(d: unknown): T[] => (Array.isArray(d) ? (d as T[]) : Array.isArray((d as { itens?: unknown })?.itens) ? ((d as { itens: T[] }).itens) : []);

export default async function Agora({ searchParams }: { searchParams: Promise<Busca> }) {
  const b = await searchParams;
  const filtros: FiltrosAgora = {
    categoria: ehCategoria(b.categoria) ? b.categoria : undefined,
    modo: ehModo(b.modo) ? b.modo : undefined,
    combo: b.combo && /^[a-z0-9-]{1,40}$/.test(b.combo) ? b.combo : undefined,
    pessoas: b.pessoas && /^\d{1,3}$/.test(b.pessoas) && Number(b.pessoas) > 0 ? Number(b.pessoas) : undefined,
    horario: b.horario && /^\d{2}:\d{2}$/.test(b.horario) ? b.horario : undefined,
    vista: b.vista === 'radar' ? 'radar' : undefined,
  };
  const local = await lerLocal();
  const onde = { municipioId: local?.codigo, bairroId: local?.bairro?.id };

  const [abertosR, ofertasR, combosR, ultimoR] = await Promise.all([
    chamarApi<unknown>('/agora/abertos', { query: { ...onde, categoria: filtros.categoria, modo: filtros.modo } }),
    chamarApi<unknown>('/agora/ofertas', { query: onde }),
    chamarApi<unknown>('/agora/combos'),
    chamarApi<unknown>('/agora/pedidos/ultimo-repetivel'),
  ]);
  const abertos = normalizarAbertos(abertosR.dados);
  const ofertas = normalizarOfertas(ofertasR.dados);
  const combosApi = lista<ComboAgora>(combosR.dados).map(normalizarCombo).filter((c): c is ComboAgora => c !== null);
  const combos = combosApi.length > 0 ? combosApi : COMBOS_PADRAO;
  const ultimo = ultimoR.ok ? normalizarUltimo(ultimoR.dados) : null;
  const falhou = !abertosR.ok && abertosR.status !== 404;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 pb-32 pt-4 md:gap-10 md:px-8 md:pb-14 md:pt-8">
      <section className="agora-ceu relative -mx-4 flex flex-col gap-5 overflow-hidden px-4 pb-2 pt-4 md:mx-0 md:rounded-[32px] md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="inline-flex w-fit items-center gap-2 rounded-full bg-combina-surface/80 px-3 py-1 text-xs font-bold text-combina-success-text shadow-card">
              <span aria-hidden="true" className="relative inline-flex size-2">
                <span className="agora-pulso absolute inset-0 rounded-full bg-combina-success-text" />
                <span className="relative size-2 rounded-full bg-combina-success-text" />
              </span>
              {abertos.length > 0 ? `${abertos.length} ${abertos.length === 1 ? 'fornecedor aberto' : 'fornecedores abertos'} agora` : 'Combina Agora'}
            </p>
            <h1 className="font-display text-[40px] font-bold leading-[42px] tracking-[-1.6px] md:text-[64px] md:leading-[64px] md:tracking-[-2.6px]">Pra agora.</h1>
            <p className="max-w-[46ch] text-[15px] text-combina-text-subtle md:text-base">Comida, bebida, gelo, som ou uma mesa no bar, de quem está aberto perto de você e entrega hoje.</p>
          </div>
          <Link href="/agora/pedidos" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-combina-surface px-4 text-sm font-bold shadow-card hover:text-combina-primary-dark">
            <Icone nome="lista" tamanho={16} /> Meus pedidos
          </Link>
        </div>
        <TopoAgora combos={combos} filtros={filtros} />
      </section>

      {ultimo ? <RepetirUltimo ultimo={ultimo} /> : null}

      <FaixaOfertas ofertas={ofertas} filtros={filtros} />

      {falhou ? (
        <p role="alert" className="rounded-[22px] bg-combina-danger-bg p-4 text-sm font-semibold text-combina-danger-text">
          {abertosR.erro ?? 'Não foi possível carregar quem está aberto.'} <Link href="/agora" className="underline">Tentar de novo</Link>
        </p>
      ) : (
        <AbertosPerto abertos={abertos} filtros={filtros} local={local?.bairro?.nome ?? local?.rotulo ?? null} />
      )}

      <section className="flex flex-col items-start gap-3 rounded-[28px] bg-combina-dark p-6 text-white md:flex-row md:items-center md:justify-between md:p-8">
        <div>
          <h2 className="font-display text-xl font-bold !text-white">Sem tempo de escolher?</h2>
          <p className="text-sm text-white/85">Mande um pedido aberto para até 8 fornecedores. O primeiro que aceitar leva.</p>
        </div>
        <Link href={`/agora/chamado${filtros.categoria ? `?categorias=${filtros.categoria}` : ''}`} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
          <Icone nome="usuarios" tamanho={18} /> Mandar pedido aberto
        </Link>
      </section>
    </main>
  );
}
