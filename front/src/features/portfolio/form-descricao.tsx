'use client';

import { useActionState } from 'react';
import { Alerta } from '@/components/ui/campos';
import { classeCampo } from '@/components/ui/campos';
import type { EstadoForm } from '@/types/auth';
import { atualizarFoto } from './actions';

const TIPOS_EVENTO = ['Casamento', 'Aniversário', 'Corporativo', 'Formatura', 'Infantil', 'Outro'];

/** Descrição (texto alternativo, obrigatória para publicar) e tipo de evento de uma foto. */
export function FormDescricao({ id, descricaoAlt, tipoEvento }: { id: string; descricaoAlt: string | null; tipoEvento: string | null }) {
  const [estado, executar, pendente] = useActionState((anterior: EstadoForm, dados: FormData) => atualizarFoto(id, anterior, dados), {});
  return (
    <form action={executar} className="flex flex-col gap-3">
      <Alerta erro={estado.erro} mensagem={estado.mensagem} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`alt-${id}`} className="text-sm font-semibold">Descrição da foto (obrigatória para aparecer na loja)</label>
        <textarea
          id={`alt-${id}`}
          name="descricaoAlt"
          rows={2}
          maxLength={200}
          defaultValue={descricaoAlt ?? ''}
          aria-describedby={`alt-ajuda-${id}`}
          className={classeCampo}
        />
        <p id={`alt-ajuda-${id}`} className="text-[13px] leading-[18px] text-combina-text-muted">
          Descreva o que se vê para quem usa leitor de tela. Ex.: “Mesa de casamento com arranjo de flores brancas”.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`tipo-${id}`} className="text-sm font-semibold">Tipo de evento (opcional)</label>
        <select id={`tipo-${id}`} name="tipoEvento" defaultValue={tipoEvento ?? ''} className={classeCampo}>
          <option value="">Não informar</option>
          {TIPOS_EVENTO.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div>
        <button
          type="submit"
          disabled={pendente}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-combina-primary px-5 font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60"
        >
          {pendente ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </form>
  );
}
