import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { alternarDisponivelHoje, bloquearAgenda, desbloquearAgenda, salvarCapacidade } from '@/features/agenda-fornecedor/actions';
import { CalendarioMes } from '@/features/agenda-fornecedor/calendario';
import { FormBloqueio, FormCapacidade } from '@/features/agenda-fornecedor/formularios';
import { STATUS_CONTRATACAO, formatarData, formatarDiaUTC, mesAtual } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { AgendaMes } from '@/types/dominio';

export const metadata = { title: 'Agenda' };

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const NOMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function deslocar(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

const COR_STATUS = { PRE_RESERVADA: 'amarelo', ATIVA: 'verde', CANCELADA: 'vermelho', EXPIRADA: 'cinza' } as const;

export default async function Agenda({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes: pedido } = await searchParams;
  const mes = pedido && MES.test(pedido) ? pedido : mesAtual();
  const agenda = await buscar<AgendaMes>('/fornecedores/agenda', { query: { mes } });
  const [ano, numero] = mes.split('-').map(Number);
  const titulo = `${NOMES[numero - 1]} de ${ano}`;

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

      <Secao titulo={`Calendário: ${titulo}`}>
        <nav aria-label="Mudar de mês" className="flex items-center justify-between gap-2 text-sm">
          <Link href={`/fornecedor/agenda?mes=${deslocar(mes, -1)}`} className={`${classeLink} inline-flex min-h-11 items-center`}>← Mês anterior</Link>
          <Link href="/fornecedor/agenda" className={`${classeLink} inline-flex min-h-11 items-center`}>Hoje</Link>
          <Link href={`/fornecedor/agenda?mes=${deslocar(mes, 1)}`} className={`${classeLink} inline-flex min-h-11 items-center`}>Próximo mês →</Link>
        </nav>
        <CalendarioMes agenda={agenda} />
        <p className="text-xs text-combina-text-muted">
          Capacidade: {agenda.capacidadePorDia} {agenda.capacidadePorDia === 1 ? 'evento' : 'eventos'} por dia. Pré-reservas valem por 48 horas até o organizador pagar o sinal.
        </p>
      </Secao>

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

      <Secao titulo="Bloquear dia ou período">
        <p className="text-sm text-combina-text-muted">Bloqueie datas em que você não atende (folga, viagem, outro compromisso). Elas ficam indisponíveis para novos aceites.</p>
        <FormBloqueio acao={bloquearAgenda} mes={mes} />
        {agenda.bloqueios.length > 0 ? (
          <div className="flex flex-col gap-2 border-t border-combina-border-light pt-3">
            <h3 className="font-bold">Bloqueios em {titulo}</h3>
            <ul className="flex flex-col gap-2">
              {agenda.bloqueios.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {formatarDiaUTC(b.dataInicio)}
                    {formatarDiaUTC(b.dataFim) !== formatarDiaUTC(b.dataInicio) ? ` a ${formatarDiaUTC(b.dataFim)}` : ''}
                    {b.motivo ? ` · ${b.motivo}` : ''}
                  </span>
                  <AcaoConfirmada acao={desbloquearAgenda.bind(null, b.id)} rotulo="Desbloquear" perigo />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Secao>

      <Secao titulo="Capacidade por dia">
        <FormCapacidade acao={salvarCapacidade} atual={agenda.capacidadePorDia} />
      </Secao>
    </Pagina>
  );
}
