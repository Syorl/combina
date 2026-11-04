import Link from 'next/link';
import { Icone, type NomeIcone } from '@/components/ui/icones';

interface Passo {
  feito: boolean;
  titulo: string;
  detalhe: string;
  href: string;
  acao: string;
  icone: NomeIcone;
}

/**
 * Onboarding curto do fornecedor, no Início: três coisas que fazem a loja vender (marca, primeiro pacote, agenda em dia).
 * O progresso usa os dois círculos do Combina: o disco cresce conforme os passos ficam prontos. Some com os 3 feitos.
 */
export function LojaPronta({ temMarca, temPacote, temAgenda }: { temMarca: boolean; temPacote: boolean; temAgenda: boolean }) {
  const passos: Passo[] = [
    { feito: temMarca, titulo: 'Coloque logo e capa', detalhe: 'Lojas com foto própria são as primeiras que o organizador abre.', href: '/fornecedor/perfil', acao: 'Enviar imagens', icone: 'camera' },
    { feito: temPacote, titulo: 'Crie o primeiro pacote', detalhe: 'Um preço "a partir de" claro traz pedidos mais certeiros.', href: '/fornecedor/pacotes', acao: 'Criar pacote', icone: 'caixa' },
    { feito: temAgenda, titulo: 'Marque os dias em que não atende', detalhe: 'Assim ninguém pede uma data que você teria de recusar.', href: '/fornecedor/agenda', acao: 'Abrir agenda', icone: 'calendario' },
  ];
  const feitos = passos.filter((p) => p.feito).length;
  if (feitos === passos.length) return null;
  const proximo = passos.find((p) => !p.feito)!;

  return (
    <section aria-labelledby="loja-pronta" className="grid gap-5 rounded-3xl bg-combina-surface p-5 shadow-card md:grid-cols-[auto_1fr] md:items-center md:p-6">
      <div className="flex items-center gap-4 md:flex-col md:items-start">
        <svg viewBox="0 0 64 48" className="h-12 w-16 shrink-0" aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="var(--color-combina-primary-light)" />
          <circle cx="24" cy="24" r={6 + (14 * feitos) / passos.length} fill="var(--color-combina-primary)" className="transition-[r] duration-300" />
          <circle cx="40" cy="24" r="18" fill="none" stroke="var(--color-combina-dark)" strokeWidth="3.5" />
        </svg>
        <div>
          <h2 id="loja-pronta" className="text-xl font-extrabold tracking-[-0.3px]">Deixe sua loja pronta</h2>
          <p className="text-sm text-combina-text-muted">{feitos} de {passos.length} feitos</p>
        </div>
      </div>
      <ol className="flex flex-col gap-2">
        {passos.map((p) => {
          const atual = p === proximo;
          return (
            <li key={p.titulo} className={`flex items-center gap-3 rounded-2xl p-3 ${atual ? 'bg-combina-primary-light' : ''}`}>
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${p.feito ? 'bg-combina-success-bg text-combina-success-text' : 'bg-combina-background text-combina-dark'}`}>
                <Icone nome={p.feito ? 'check' : p.icone} tamanho={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-[15px] font-bold ${p.feito ? 'text-combina-text-muted line-through' : ''}`}>
                  {p.titulo}
                  {p.feito ? <span className="sr-only"> (feito)</span> : null}
                </p>
                {!p.feito ? <p className="text-[13px] leading-[18px] text-combina-text-subtle">{p.detalhe}</p> : null}
              </div>
              {!p.feito ? (
                <Link href={p.href} className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-bold ${atual ? 'bg-combina-primary text-white hover:bg-combina-primary-hover' : 'border-[1.5px] border-combina-border-focus hover:bg-combina-background'}`}>
                  {p.acao}
                </Link>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
