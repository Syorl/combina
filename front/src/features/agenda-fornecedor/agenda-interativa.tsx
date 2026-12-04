'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { CampoData } from '@/components/ui/campo-data';
import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import type { EstadoForm } from '@/types/auth';
import type { AgendaMes, BloqueioAgendaFornecedor, StatusDiaAgenda } from '@/types/dominio';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const SEMANA_LONGA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Cada estado tem rótulo em texto e uma marca própria (ponto, meio-ponto, textura): a cor nunca anda sozinha. */
const ESTADO: Record<StatusDiaAgenda, { rotulo: string; celula: string; marca: string }> = {
  LIVRE: { rotulo: 'Livre', celula: 'bg-combina-surface hover:bg-combina-background', marca: '' },
  PRE_RESERVADO: { rotulo: 'Pré-reservado', celula: 'bg-combina-warning-bg text-combina-warning-text', marca: 'agenda-marca-meia' },
  CONTRATADO: { rotulo: 'Contratado', celula: 'bg-combina-primary-light text-combina-primary-dark', marca: 'agenda-marca-cheia' },
  BLOQUEADO_MANUAL: { rotulo: 'Bloqueado', celula: 'agenda-hachura text-combina-text-subtle', marca: '' },
};

const cobre = (b: BloqueioAgendaFornecedor, dia: string) => b.dataInicio.slice(0, 10) <= dia && b.dataFim.slice(0, 10) >= dia;

/**
 * Calendário do mês do fornecedor. Grade ARIA com foco itinerante: setas andam 1 dia / 1 semana, Home/End vão ao
 * começo/fim da semana, PageUp/PageDown trocam de mês. Enter ou clique abre o dia num popup: bloquear (dia ou até uma
 * data, com motivo), desbloquear o que foi bloqueado à mão, ou ver a contratação que ocupa a data (essa não se apaga aqui).
 */
export function AgendaInterativa({ agenda, bloqueios, hoje, anterior, proximo, bloquear, desbloquear }: {
  agenda: AgendaMes;
  bloqueios: BloqueioAgendaFornecedor[];
  hoje: string;
  anterior: string;
  proximo: string;
  bloquear: Acao;
  desbloquear: (id: string, estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
}) {
  const router = useRouter();
  const [ano, mes] = agenda.mes.split('-').map(Number);
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const chave = (d: number) => `${agenda.mes}-${String(d).padStart(2, '0')}`;
  const inicial = hoje.startsWith(agenda.mes) ? Number(hoje.slice(8, 10)) : 1;
  const [foco, setFoco] = useState(inicial);
  const [aberto, setAberto] = useState<number | null>(null);
  const botoes = useRef<Array<HTMLButtonElement | null>>([]);

  // A revalidação chega junto com o resultado e troca o conteúdo do popup (o dia vira "Bloqueado"), desmontando o
  // formulário antes de ele avisar e fechar. Por isso o aviso e o fechamento ficam aqui, em volta das ações.
  const fecharCom = (r: EstadoForm): EstadoForm => {
    if (!r.mensagem) return r;
    toast(r.mensagem);
    setAberto(null);
    return {};
  };
  const bloquearEFechar: Acao = async (e, d) => fecharCom(await bloquear(e, d));
  const desbloquearEFechar = (id: string): Acao => async (e, d) => fecharCom(await desbloquear(id, e, d));

  const semanas: Array<Array<number | null>> = [];
  const celulas: Array<number | null> = [...Array<null>(primeiro).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (celulas.length % 7) celulas.push(null);
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));

  function mover(novo: number) {
    const d = Math.min(total, Math.max(1, novo));
    setFoco(d);
    botoes.current[d]?.focus();
  }

  function teclado(e: React.KeyboardEvent, dia: number) {
    const semana = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
    const mapa: Record<string, () => void> = {
      ArrowLeft: () => mover(dia - 1),
      ArrowRight: () => mover(dia + 1),
      ArrowUp: () => mover(dia - 7),
      ArrowDown: () => mover(dia + 7),
      Home: () => mover(dia - semana),
      End: () => mover(dia + (6 - semana)),
      PageUp: () => router.push(anterior),
      PageDown: () => router.push(proximo),
    };
    const f = mapa[e.key];
    if (!f) return;
    e.preventDefault();
    f();
  }

  const diaAberto = aberto === null ? null : chave(aberto);
  const info = diaAberto ? agenda.dias[diaAberto] : undefined;
  const manuais = diaAberto ? bloqueios.filter((b) => b.origem === 'MANUAL' && cobre(b, diaAberto)) : [];
  const contratacoes = diaAberto ? agenda.contratacoes.filter((c) => c.dataEvento.slice(0, 10) === diaAberto) : [];
  const automaticos = diaAberto ? bloqueios.filter((b) => b.origem === 'CONTRATACAO' && cobre(b, diaAberto)) : [];
  const dataLonga = (d: number) => `${SEMANA_LONGA[new Date(Date.UTC(ano, mes - 1, d)).getUTCDay()]}, ${d} de ${MESES[mes - 1]}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="whitespace-nowrap text-xl font-display font-bold capitalize tracking-[-0.02em] md:text-2xl" id="agenda-mes">{MESES[mes - 1]} <span className="font-semibold text-combina-text-muted">{ano}</span></h2>
        <div className="flex items-center gap-1">
          <Link href={anterior} aria-label="Mês anterior" className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background"><Icone nome="seta" tamanho={18} className="rotate-180" /></Link>
          <Link href="/fornecedor/agenda" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold hover:bg-combina-background">Hoje</Link>
          <Link href={proximo} aria-label="Próximo mês" className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background"><Icone nome="seta" tamanho={18} /></Link>
        </div>
      </div>

      <table role="grid" aria-labelledby="agenda-mes" className="w-full table-fixed border-separate border-spacing-1">
        <thead>
          <tr>
            {SEMANA.map((d, i) => <th key={d} scope="col" abbr={SEMANA_LONGA[i]} className="pb-1 text-center text-xs font-bold text-combina-text-muted">{d}</th>)}
          </tr>
        </thead>
        <tbody>
          {semanas.map((semana, s) => (
            <tr key={s}>
              {semana.map((dia, i) => {
                if (dia === null) return <td key={`v${s}-${i}`} aria-hidden="true" />;
                const k = chave(dia);
                const d = agenda.dias[k];
                const est = ESTADO[d?.status ?? 'LIVRE'];
                const ehHoje = k === hoje;
                const passado = k < hoje;
                const detalhe = d?.status === 'BLOQUEADO_MANUAL' && d.motivoBloqueio ? `: ${d.motivoBloqueio}` : d && d.ocupacao > 0 && d.status !== 'CONTRATADO' ? `, ${d.ocupacao} de ${d.capacidade}` : '';
                return (
                  <td key={k} role="gridcell" aria-selected={aberto === dia}>
                    <button
                      ref={(el) => { botoes.current[dia] = el; }}
                      type="button"
                      tabIndex={dia === foco ? 0 : -1}
                      onClick={() => { setFoco(dia); setAberto(dia); }}
                      onKeyDown={(e) => teclado(e, dia)}
                      className={`sem-pilula relative flex aspect-square w-full flex-col items-start justify-between rounded-xl p-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary sm:aspect-[5/4] sm:p-2.5 ${est.celula} ${passado ? 'opacity-60' : ''} ${ehHoje ? 'ring-2 ring-combina-dark ring-inset' : ''}`}
                    >
                      <span className="sr-only">{SEMANA_LONGA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()]}, </span>
                      <span className="text-sm font-extrabold tabular-nums sm:text-base">{dia}</span>
                      <span className="sr-only"> de {MESES[mes - 1]}{ehHoje ? ', hoje' : ''}: </span>
                      {d && d.status !== 'LIVRE' ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold leading-3 sm:text-xs">
                          {est.marca ? <span aria-hidden="true" className={`agenda-marca ${est.marca}`} /> : null}
                          <span className="sr-only sm:not-sr-only">{est.rotulo}</span>
                        </span>
                      ) : (
                        <span className="sr-only">{est.rotulo}</span>
                      )}
                      {detalhe ? <span className="sr-only">{detalhe}</span> : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-combina-text-subtle">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-4 rounded-md border border-combina-border-base bg-combina-surface" />Livre</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="flex size-4 items-center justify-center rounded-md bg-combina-primary-light"><span className="agenda-marca agenda-marca-cheia text-combina-primary-dark" /></span>Contratado</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="flex size-4 items-center justify-center rounded-md bg-combina-warning-bg"><span className="agenda-marca agenda-marca-meia text-combina-warning-text" /></span>Pré-reservado</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="agenda-hachura size-4 rounded-md" />Bloqueado por você</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-4 rounded-md ring-2 ring-combina-dark ring-inset" />Hoje</li>
      </ul>
      <p className="text-xs text-combina-text-muted">Toque num dia para bloquear ou ver o que está marcado.<span className="[@media(pointer:coarse)]:hidden"> No teclado: setas para andar, Enter para abrir, Page Up/Down para trocar de mês.</span></p>

      <Folha aberta={aberto !== null} aoFechar={() => { setAberto(null); botoes.current[foco]?.focus(); }} titulo={aberto ? dataLonga(aberto) : ''}>
        {aberto !== null && diaAberto ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-combina-text-subtle">
              {ESTADO[info?.status ?? 'LIVRE'].rotulo}
              {info && info.capacidade > 1 ? ` · ${info.ocupacao} de ${info.capacidade} eventos neste dia` : ''}
            </p>

            {contratacoes.length > 0 || automaticos.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-2xl bg-combina-primary-light p-4">
                {contratacoes.map((c) => (
                  <Link key={c.id} href={`/fornecedor/contratacoes/${c.id}`} className="inline-flex min-h-11 items-center gap-2 font-bold text-combina-primary-dark underline underline-offset-2">
                    <Icone nome="calendario" tamanho={16} /> {c.nomeEvento}
                  </Link>
                ))}
                <p className="text-[13px] leading-[18px] text-combina-text-subtle">Marcado automaticamente pela contratação. Para liberar a data, é preciso cancelar a contratação.</p>
              </div>
            ) : null}

            {manuais.map((b) => (
              <div key={b.id} className="flex flex-col gap-2 rounded-2xl border border-combina-border-base p-4">
                <p className="text-sm">
                  <strong>Bloqueado por você</strong>
                  {b.dataInicio.slice(0, 10) !== b.dataFim.slice(0, 10) ? ` de ${Number(b.dataInicio.slice(8, 10))}/${b.dataInicio.slice(5, 7)} a ${Number(b.dataFim.slice(8, 10))}/${b.dataFim.slice(5, 7)}` : ''}
                </p>
                {b.motivo ? <p className="text-sm text-combina-text-subtle">{b.motivo}</p> : null}
                {/* Sem confirmação extra (seria um popup sobre o popup): desbloquear é reversível, e o aviso diz o que mudou. */}
                <FormAcao acao={desbloquearEFechar(b.id)} enviar={b.dataInicio.slice(0, 10) !== b.dataFim.slice(0, 10) ? 'Desbloquear o período' : 'Desbloquear o dia'} rascunho={false}>
                  {() => null}
                </FormAcao>
              </div>
            ))}

            {manuais.length === 0 ? (
              <FormAcao acao={bloquearEFechar} enviar="Bloquear" rascunho={false}>
                {(estado) => (
                  <>
                    <input type="hidden" name="dataInicio" value={diaAberto} />
                    <CampoData rotulo="Até (opcional)" id="dataFim" min={diaAberto} defaultValue={estado.campos?.dataFim} ajuda="Deixe em branco para bloquear só este dia." />
                    <Campo rotulo="Motivo (opcional)" id="motivo" maxLength={255} defaultValue={estado.campos?.motivo} ajuda="Só você vê o motivo." placeholder="Folga, viagem, outro evento..." />
                  </>
                )}
              </FormAcao>
            ) : null}
          </div>
        ) : null}
      </Folha>
    </div>
  );
}
