'use client';

import { useActionState, useEffect, useState } from 'react';
import { Alerta, Botao, classeCampo } from '@/components/ui/campos';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import type { ConviteDoConvidado, RespostaConvidado } from '@/types/dominio';
import type { EstadoResposta } from './actions';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

const OPCOES: Array<[Exclude<RespostaConvidado, 'PENDENTE'>, string]> = [
  ['CONFIRMADO', 'Vou'],
  ['TALVEZ', 'Talvez'],
  ['RECUSADO', 'Não vou'],
];

type Acao = (estado: EstadoResposta, dados: FormData) => Promise<EstadoResposta>;

/** Resposta do convidado: vou / talvez / não vou, acompanhantes (até o limite) e restrição alimentar. */
export function FormRsvp({ acao, convidado }: { acao: Acao; convidado: ConviteDoConvidado['convidado'] }) {
  const [estado, executar, pendente] = useActionState(acao, {});
  const [escolha, setEscolha] = useState<RespostaConvidado>(convidado.resposta);
  useEffect(() => {
    if (estado.mensagem) toast(estado.mensagem);
  }, [estado]);
  const max = convidado.acompanhantesPermitidos;

  return (
    <form action={executar} className="flex flex-col gap-5">
      <Alerta erro={estado.erro} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-combina-dark">Você vai?</legend>
        <div className="grid grid-cols-3 gap-2">
          {OPCOES.map(([valor, rotulo]) => (
            <label
              key={valor}
              className={`flex min-h-12 cursor-pointer items-center justify-center rounded-full border-[1.5px] px-3 text-center font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary ${
                escolha === valor ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-white text-combina-dark hover:bg-combina-background'
              }`}
            >
              <input type="radio" name="resposta" value={valor} checked={escolha === valor} onChange={() => setEscolha(valor)} className="sr-only" required />
              {rotulo}
            </label>
          ))}
        </div>
      </fieldset>

      {escolha !== 'RECUSADO' && max > 0 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="acompanhantes" className="text-sm font-semibold text-combina-dark">Quantos acompanhantes você leva? (até {max})</label>
          <input id="acompanhantes" name="acompanhantes" type="number" inputMode="numeric" min={0} max={max} defaultValue={convidado.acompanhantes} className={classeCampo} />
        </div>
      ) : null}

      {escolha !== 'RECUSADO' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="restricaoAlimentar" className="text-sm font-semibold text-combina-dark">Alguma restrição alimentar? (opcional)</label>
          <input
            id="restricaoAlimentar"
            name="restricaoAlimentar"
            maxLength={200}
            placeholder="Ex.: vegetariano, sem glúten, alergia a amendoim"
            defaultValue={convidado.restricaoAlimentar ?? ''}
            className={classeCampo}
          />
        </div>
      ) : null}

      <div>
        <Botao carregando={pendente} icone="check">{convidado.resposta === 'PENDENTE' ? 'Enviar resposta' : 'Atualizar resposta'}</Botao>
      </div>
    </form>
  );
}

/** Texto seguro para o formato iCalendar (vírgula, ponto e vírgula, barra e quebra de linha escapados). */
const textoIcs = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const dataIcs = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Baixa um .ics com o evento (o endereço só vai se o convidado já confirmou). */
export function BotaoCalendario({ convite, link }: { convite: ConviteDoConvidado; link: string }) {
  if (!convite.data) return null;
  const baixar = () => {
    const inicio = new Date(convite.data!);
    let fim = new Date(inicio.getTime() + 4 * 3600_000);
    if (convite.horarioFim && /^\d{2}:\d{2}$/.test(convite.horarioFim)) {
      const dia = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(inicio);
      const candidato = new Date(`${dia}T${convite.horarioFim}:00-03:00`);
      fim = candidato > inicio ? candidato : new Date(candidato.getTime() + 86_400_000);
    }
    const local = convite.endereco ?? [convite.bairro, convite.cidade && `${convite.cidade}${convite.uf ? ` - ${convite.uf}` : ''}`].filter(Boolean).join(', ');
    const linhas = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Combina//Convite//PT-BR',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${convite.codigo}@combina`,
      `DTSTAMP:${dataIcs(new Date())}`,
      `DTSTART:${dataIcs(inicio)}`,
      `DTEND:${dataIcs(fim)}`,
      `SUMMARY:${textoIcs(convite.nome)}`,
      ...(local ? [`LOCATION:${textoIcs(local)}`] : []),
      `DESCRIPTION:${textoIcs(`${convite.mensagem ? `${convite.mensagem}\n\n` : ''}Seu convite: ${link}`)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    const blob = new Blob([linhas.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'convite.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <button type="button" onClick={baixar} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white px-6 font-bold text-combina-dark hover:bg-combina-background ${foco}`}>
      <Icone nome="calendario" tamanho={18} /> Adicionar ao calendário
    </button>
  );
}
