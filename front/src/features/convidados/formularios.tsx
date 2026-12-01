'use client';

import { useState, useTransition } from 'react';
import { classeBotaoSecundario } from '@/components/ui/blocos';
import { Campo, classeCampo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import type { EstadoForm } from '@/types/auth';
import type { Convidado } from '@/types/dominio';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const GRUPOS = ['família', 'amigos', 'trabalho'];

/** Cadastro/edição de um convidado. `inicial` preenche a edição. */
export function FormConvidado({ acao, enviar, inicial, sufixo = 'novo' }: { acao: Acao; enviar: string; inicial?: Convidado; sufixo?: string }) {
  const id = (campo: string) => (sufixo === 'novo' ? campo : `${campo}-${sufixo}`);
  return (
    <FormAcao acao={acao} enviar={enviar} rascunho={inicial ? false : true}>
      {(estado) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome" id={id('nome')} name="nome" required maxLength={120} autoComplete="off" defaultValue={estado.campos?.nome ?? inicial?.nome} />
          <Campo
            rotulo="Contato (opcional)"
            id={id('contato')}
            name="contato"
            maxLength={254}
            autoComplete="off"
            ajuda="E-mail ou telefone. Só você e a equipe veem."
            defaultValue={estado.campos?.contato ?? inicial?.contato ?? ''}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id('grupo')} className="text-sm font-semibold text-combina-dark">Grupo (opcional)</label>
            <input id={id('grupo')} name="grupo" list="grupos-convidados" maxLength={40} className={classeCampo} defaultValue={estado.campos?.grupo ?? inicial?.grupo ?? ''} />
            <datalist id="grupos-convidados">
              {GRUPOS.map((g) => <option key={g} value={g} />)}
            </datalist>
          </div>
          <Campo
            rotulo="Acompanhantes permitidos"
            id={id('acompanhantesPermitidos')}
            name="acompanhantesPermitidos"
            type="number"
            inputMode="numeric"
            min={0}
            max={20}
            defaultValue={estado.campos?.acompanhantesPermitidos ?? String(inicial?.acompanhantesPermitidos ?? 0)}
          />
          <div className="sm:col-span-2">
            <Campo
              rotulo="Restrição alimentar (opcional)"
              id={id('restricaoAlimentar')}
              name="restricaoAlimentar"
              maxLength={200}
              defaultValue={estado.campos?.restricaoAlimentar ?? inicial?.restricaoAlimentar ?? ''}
            />
          </div>
        </div>
      )}
    </FormAcao>
  );
}

/** Colar a lista (um por linha) ou carregar um CSV simples; o arquivo é lido como texto e cai na caixa. */
export function FormImportar({ acao }: { acao: Acao }) {
  const aoEscolher = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!arquivo) return;
    if (arquivo.size > 200_000) {
      toast('Arquivo grande demais (máximo 200 KB, 1000 linhas).', { tipo: 'erro' });
      return;
    }
    const conteudo = await arquivo.text();
    const alvo = document.getElementById('texto') as HTMLTextAreaElement | null;
    if (alvo) {
      alvo.value = conteudo;
      alvo.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  return (
    <FormAcao acao={acao} enviar="Importar lista" rascunho={false}>
      {(estado) => (
        <>
          <AreaTexto
            id="texto"
            rotulo="Um convidado por linha"
            rows={6}
            placeholder={'Ana Paula\nBruno Lima;bruno@email.com;amigos;1;vegetariano'}
            defaultValue={estado.campos?.texto}
          />
          <p className="text-[13px] leading-[18px] text-combina-text-muted">
            No CSV, use as colunas <span className="font-semibold">nome; contato; grupo; acompanhantes; restrição</span> (vírgula ou ponto e vírgula). Até 1000 linhas por vez.
          </p>
          <label className={`${classeBotaoSecundario} w-fit cursor-pointer`}>
            <Icone nome="clipe" tamanho={16} /> Escolher arquivo CSV
            <input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={aoEscolher} />
          </label>
        </>
      )}
    </FormAcao>
  );
}

export function FormMensagemConvite({ acao, inicial }: { acao: Acao; inicial: string | null }) {
  return (
    <FormAcao acao={acao} enviar="Salvar mensagem" rascunho={false}>
      {(estado) => (
        <AreaTexto
          id="mensagem"
          rotulo="Mensagem do convite (aparece na página e no WhatsApp)"
          rows={3}
          maxLength={500}
          defaultValue={estado.campos?.mensagem ?? inicial ?? ''}
        />
      )}
    </FormAcao>
  );
}

/** Gera o link individual na hora (o token não fica guardado no Combina) e oferece copiar ou mandar no WhatsApp. */
export function LinkConvidado({ nome, gerar }: { nome: string; gerar: () => Promise<{ link?: string; erro?: string }> }) {
  const [link, setLink] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const copiar = async (valor: string) => {
    try {
      await navigator.clipboard.writeText(valor);
      toast('Link copiado.');
    } catch {
      toast('Não deu para copiar; segure o link para copiar.', { tipo: 'info' });
    }
  };
  if (!link) {
    return (
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await gerar();
            if (r.link) setLink(r.link);
            else toast(r.erro ?? 'Não foi possível gerar o link.', { tipo: 'erro' });
          })
        }
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white px-4 text-sm font-bold text-combina-dark hover:bg-combina-background ${foco}`}
      >
        <Icone nome="chave" tamanho={16} /> {pendente ? 'Gerando…' : 'Link do convite'}
      </button>
    );
  }
  const texto = `Olá, ${nome}! Este é o seu convite: ${link}`;
  return (
    <div className="flex w-full flex-col gap-2 rounded-2xl bg-combina-background p-3">
      <label className="text-xs font-semibold text-combina-text-muted" htmlFor={`link-${nome}`}>Link individual de {nome}</label>
      <input id={`link-${nome}`} readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={`${classeCampo} text-sm`} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => copiar(link)} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-combina-dark px-4 text-sm font-bold text-white ${foco}`}>
          <Icone nome="documento" tamanho={16} /> Copiar
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1f7a4d] px-4 text-sm font-bold text-white ${foco}`}
        >
          <Icone nome="mensagem" tamanho={16} /> Enviar no WhatsApp
        </a>
      </div>
      <p className="text-xs text-combina-text-muted">Links gerados antes continuam valendo.</p>
    </div>
  );
}
