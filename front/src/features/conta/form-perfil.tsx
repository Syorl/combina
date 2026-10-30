'use client';

import { useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { classeCampo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

/** Máscara de telefone brasileiro: (11) 98765-4321 ou (11) 3456-7890, enquanto digita. */
export function mascararTelefone(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const TELEFONE_VALIDO = /^\(\d{2}\) \d{4,5}-\d{4}$/;

interface Props {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  inicial: { nome: string; email: string; telefone: string; bio: string; fotoUrl: string | null };
}

/** Validação ao sair do campo (e some ao voltar a editar), com mensagem que diz como resolver. */
export function FormPerfilConta({ acao, inicial }: Props) {
  const [nome, setNome] = useState(inicial.nome);
  const [telefone, setTelefone] = useState(mascararTelefone(inicial.telefone));
  const [bio, setBio] = useState(inicial.bio);
  const [erros, setErros] = useState<{ nome?: string; telefone?: string }>({});

  const validarNome = () => setErros((e) => ({ ...e, nome: nome.trim().length >= 2 ? undefined : 'Escreva o seu nome, com pelo menos 2 letras.' }));
  const validarTelefone = () => setErros((e) => ({ ...e, telefone: !telefone || TELEFONE_VALIDO.test(telefone) ? undefined : 'Confira o telefone: use DDD e número, como (11) 98765-4321.' }));

  return (
    <FormAcao acao={acao} enviar="Salvar perfil">
      {() => (
        <>
          <div className="flex items-center gap-4">
            <Avatar nome={nome || inicial.email} fotoUrl={inicial.fotoUrl} tamanho="size-20" />
            <p className="text-sm text-combina-text-muted">As suas iniciais aparecem no lugar da foto. A troca de foto chega junto com o upload seguro de imagens de perfil.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nome" className="text-sm font-semibold">Nome</label>
            <input id="nome" name="nome" required minLength={2} maxLength={120} value={nome} onChange={(e) => { setNome(e.target.value); setErros((x) => ({ ...x, nome: undefined })); }} onBlur={validarNome} aria-invalid={Boolean(erros.nome)} aria-describedby={erros.nome ? 'erro-nome' : undefined} className={classeCampo} autoComplete="name" />
            {erros.nome ? <p id="erro-nome" role="alert" className="text-[13px] text-combina-danger-text">{erros.nome}</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-semibold">E-mail</label>
            <input id="email" value={inicial.email} readOnly aria-describedby="ajuda-email" className={`${classeCampo} bg-combina-background`} />
            <p id="ajuda-email" className="text-[13px] text-combina-text-muted">É o seu acesso e onde chegam os avisos importantes. A troca com confirmação por link será liberada em breve.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="telefone" className="text-sm font-semibold">Telefone (opcional)</label>
            <input id="telefone" name="telefone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(11) 98765-4321" value={telefone} onChange={(e) => { setTelefone(mascararTelefone(e.target.value)); setErros((x) => ({ ...x, telefone: undefined })); }} onBlur={validarTelefone} aria-invalid={Boolean(erros.telefone)} aria-describedby={erros.telefone ? 'erro-telefone' : undefined} className={classeCampo} />
            {erros.telefone ? <p id="erro-telefone" role="alert" className="text-[13px] text-combina-danger-text">{erros.telefone}</p> : null}
          </div>

          <AreaTexto id="bio" rotulo={`Sobre você (opcional, ${bio.length}/280)`} maxLength={280} rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
        </>
      )}
    </FormAcao>
  );
}
