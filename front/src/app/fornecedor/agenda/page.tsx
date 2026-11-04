import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { alternarDisponivelHoje, bloquearAgenda, desbloquearAgenda, salvarCapacidade } from '@/features/agenda-fornecedor/actions';
import { AgendaInterativa } from '@/features/agenda-fornecedor/agenda-interativa';
import { FormCapacidade } from '@/features/agenda-fornecedor/formularios';
import { chamarApi } from '@/lib/api';
import { STATUS_CONTRATACAO, formatarData, mesAtual } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { AgendaMes, BloqueioAgendaFornecedor } from '@/types/dominio';

export const metadata = { title: 'Agenda' };

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

function deslocar(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

const COR_STATUS = { PRE_RESERVADA: 'amarelo', ATIVA: 'verde', CANCELADA: 'vermelho', EXPIRADA: 'cinza' } as const;

export default async function Agenda({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes: pedido } = await searchParams;
  const mes = pedido && MES.test(pedido) ? pedido : mesAtual();
  // Status de cada dia vem da agenda do mês; a origem de cada bloqueio (à mão ou por contratação), da rota nova.
  const [agenda, todos] = await Promise.all([
    buscar<AgendaMes>('/fornecedores/agenda', { query: { mes } }),
    chamarApi<BloqueioAgendaFornecedor[]>('/fornecedores/me/agenda'),
  ]);
  const bloqueios = (todos.dados ?? []).filter((b) => b.dataInicio.slice(0, 7) <= mes && b.dataFim.slice(0, 7) >= mes);
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

  return (
    <Pagina titulo="Agenda">
      <Secao titulo="Disponível hoje">
        <p className="text-sm">
          {agenda.disponivelHoje
            ? 'Você aparece como disponível para eventos de hoje. Desligue se não puder atender nada de última hora.'
            : 'Você está marcado como indisponível para hoje: pedidos para a data de hoje são avisados.'}
        </p>
        <AcaoConfirmada
          acao={alternarDisponivelHoje.bind(null, !agenda.disponivelHoje)}
          rotulo={agenda.disponivelHoje ? 'Ficar indisponível hoje' : 'Voltar a ficar disponível hoje'}
          perigo={agenda.disponivelHoje}
        />
      </Secao>

      <section aria-label="Calendário" className="rounded-3xl bg-combina-surface p-4 shadow-card md:p-6">
        <AgendaInterativa
          agenda={agenda}
          bloqueios={bloqueios}
          hoje={hoje}
          anterior={`/fornecedor/agenda?mes=${deslocar(mes, -1)}`}
          proximo={`/fornecedor/agenda?mes=${deslocar(mes, 1)}`}
          bloquear={bloquearAgenda}
          desbloquear={desbloquearAgenda}
        />
      </section>

      <Secao titulo="Eventos do mês">
        {agenda.contratacoes.length === 0 ? (
          <Vazio icone="calendario">Nenhum evento contratado ou pré-reservado neste mês.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {agenda.contratacoes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-background px-4 py-3 text-sm">
                <Link href={`/fornecedor/contratacoes/${c.id}`} className={`${classeLink} inline-flex min-h-11 items-center`}>
                  {c.nomeEvento} · {formatarData(c.dataEvento, false)}
                </Link>
                <Selo cor={COR_STATUS[c.status]}>{STATUS_CONTRATACAO[c.status]}</Selo>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Capacidade por dia">
        <p className="text-sm text-combina-text-muted">Quantos eventos você atende no mesmo dia. Pré-reservas valem por 48 horas até o organizador pagar o sinal.</p>
        <FormCapacidade acao={salvarCapacidade} atual={agenda.capacidadePorDia} />
      </Secao>
    </Pagina>
  );
}
