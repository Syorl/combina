'use client';

import { useState } from 'react';
import { AbrirFolha } from '@/components/ui/abrir-folha';
import { classeCampo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { TELEFONE_VALIDO, mascararTelefone } from '@/lib/mascaras';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
type Dados = { nome: string; telefone: string; bio: string };
type Campo = keyof Dados;

const TEXTOS: Record<Campo, { rotulo: string; titulo: string }> = {
  nome: { rotulo: 'Nome', titulo: 'Editar o nome' },
  telefone: { rotulo: 'Telefone', titulo: 'Editar o telefone' },
  bio: { rotulo: 'Sobre você', titulo: 'Editar “Sobre você”' },
};

/** Campo do perfil dentro do popup: valida ao sair do campo (o erro some ao voltar a editar) e mantém os outros dados. */
function FormCampo({ campo, dados, acao }: { campo: Campo; dados: Dados; acao: Acao }) {
  const [valor, setValor] = useState(campo === 'telefone' ? mascararTelefone(dados.telefone) : dados[campo]);
  const [erro, setErro] = useState<string>();
  const validar = () => {
    if (campo === 'nome') setErro(valor.trim().length >= 2 ? undefined : 'Escreva o seu nome, com pelo menos 2 letras.');
    if (campo === 'telefone') setErro(!valor || TELEFONE_VALIDO.test(valor) ? undefined : 'Confira o telefone: use DDD e número, como (11) 98765-4321.');
  };
  const outros = (Object.keys(dados) as Campo[]).filter((c) => c !== campo);
  return (
    <FormAcao acao={acao} enviar="Salvar" rascunho={`conta-${campo}`}>
      {() => (
        <>
          {/* O restante do perfil segue junto, sem mudar (a API atualiza o perfil de uma vez). */}
          {outros.map((c) => <input key={c} type="hidden" name={c} value={dados[c]} />)}
          {campo === 'bio' ? (
            <AreaTexto id="bio" rotulo={`${TEXTOS.bio.rotulo} (opcional, ${valor.length}/280)`} maxLength={280} rows={4} value={valor} onChange={(e) => setValor(e.target.value)} autoFocus />
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={campo} className="text-sm font-semibold">{TEXTOS[campo].rotulo}{campo === 'telefone' ? ' (opcional)' : ''}</label>
              <input
                id={campo}
                name={campo}
                autoFocus
                required={campo === 'nome'}
                minLength={campo === 'nome' ? 2 : undefined}
                maxLength={campo === 'nome' ? 120 : 15}
                type={campo === 'telefone' ? 'tel' : 'text'}
                inputMode={campo === 'telefone' ? 'tel' : undefined}
                autoComplete={campo === 'telefone' ? 'tel-national' : 'name'}
                placeholder={campo === 'telefone' ? '(11) 98765-4321' : undefined}
                value={valor}
                onChange={(e) => { setValor(campo === 'telefone' ? mascararTelefone(e.target.value) : e.target.value); setErro(undefined); }}
                onBlur={validar}
                aria-invalid={Boolean(erro)}
                aria-describedby={erro ? 'erro-campo' : undefined}
                className={classeCampo}
              />
              {erro ? <p id="erro-campo" role="alert" className="text-[13px] text-combina-danger-text">{erro}</p> : null}
            </div>
          )}
        </>
      )}
    </FormAcao>
  );
}

/** Linha do perfil (rótulo, valor atual) com botão “Editar” que abre o popup só daquele campo. */
export function EditarCampo({ campo, dados, acao }: { campo: Campo; dados: Dados; acao: Acao }) {
  const atual = dados[campo];
  return (
    <div className="flex items-center justify-between gap-3 border-b border-combina-border-light py-3 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-combina-text-muted">{TEXTOS[campo].rotulo}</p>
        <p className="break-words font-bold">{atual || <span className="font-normal text-combina-text-muted">Não informado</span>}</p>
      </div>
      <AbrirFolha rotulo="Editar" titulo={TEXTOS[campo].titulo} icone="lapis">
        <FormCampo campo={campo} dados={dados} acao={acao} />
      </AbrirFolha>
    </div>
  );
}
