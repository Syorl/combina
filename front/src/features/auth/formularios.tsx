'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Alerta, Botao, Campo } from '@/components/ui/campos';
import { CampoSenha } from '@/components/ui/campo-senha';
import { CaixaMarcar } from '@/components/ui/controles';
import { Selecao } from '@/components/ui/selecao';
import type { EstadoForm } from '@/types/auth';
import { cadastrar, entrar, recuperarSenha, redefinirSenha } from './actions';

const vazio: EstadoForm = {};
const ancora = 'text-combina-primary-dark underline focus-visible:outline-2 focus-visible:outline-combina-primary';

/** Link que, dentro do popup, troca de aba sem navegar; fora dele, navega normalmente. */
function Alternar({ href, aoClicar, children }: { href: string; aoClicar?: () => void; children: React.ReactNode }) {
  if (aoClicar) return <button type="button" onClick={aoClicar} className={`${ancora} sem-pilula inline-flex min-h-11 min-w-11 items-center justify-center px-1.5`}>{children}</button>;
  return <Link href={href} className={`${ancora} inline-flex min-h-11 min-w-11 items-center justify-center px-1.5`}>{children}</Link>;
}

export function FormCadastro({ voltar = '', indicacao = '', irParaEntrar }: { voltar?: string; indicacao?: string; irParaEntrar?: () => void } = {}) {
  const [estado, acao, pendente] = useActionState(cadastrar, vazio);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="voltar" value={voltar} />
      <input type="hidden" name="indicacao" value={indicacao} />
      <Alerta erro={estado.erro} />
      <Campo rotulo="Nome" id="nome" required minLength={2} maxLength={120} autoComplete="name" autoFocus data-foco-inicial defaultValue={estado.campos?.nome} />
      <Campo rotulo="E-mail" id="email" type="email" required autoComplete="email" defaultValue={estado.campos?.email} />
      <CampoSenha rotulo="Senha (8 a 72 caracteres)" id="senha" required minLength={8} maxLength={72} autoComplete="new-password" />
      <Selecao
        id="perfil"
        name="perfil"
        rotulo="Perfil"
        required
        segmentado
        defaultValue={estado.campos?.perfil ?? 'ORGANIZADOR'}
        opcoes={[
          ['ORGANIZADOR', 'Organizador', 'calendario'],
          ['FORNECEDOR', 'Fornecedor', 'loja'],
        ]}
      />
      <div className="flex items-start gap-3">
        <CaixaMarcar id="aceite" name="aceite" required defaultChecked={estado.campos?.aceite === 'on'} className="mt-1" />
        <label htmlFor="aceite" className="cursor-pointer text-sm leading-6">
          Li e aceito os <Link href="/termos" target="_blank" className={`${ancora} inline-block py-1`}>Termos de uso</Link> e a <Link href="/privacidade" target="_blank" className={`${ancora} inline-block py-1`}>Política de privacidade</Link>.
        </label>
      </div>
      <Botao carregando={pendente}>Criar conta</Botao>
      <p className="text-sm">Já tem conta? <Alternar href="/auth/login" aoClicar={irParaEntrar}>Entrar</Alternar></p>
    </form>
  );
}

export function FormLogin({ aviso, voltar = '', irParaCadastro, irParaEsqueci }: { aviso?: string; voltar?: string; irParaCadastro?: () => void; irParaEsqueci?: () => void }) {
  const [estado, acao, pendente] = useActionState(entrar, vazio);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="voltar" value={voltar} />
      <Alerta mensagem={aviso} />
      <Alerta erro={estado.erro} />
      <Campo rotulo="E-mail" id="email" type="email" required autoComplete="email" autoFocus data-foco-inicial defaultValue={estado.campos?.email} />
      <CampoSenha rotulo="Senha" id="senha" required maxLength={72} autoComplete="current-password" />
      <div className="flex items-start gap-3">
        <CaixaMarcar id="lembrar" name="lembrar" defaultChecked={estado.campos?.lembrar === 'on'} className="mt-1" aria-describedby="lembrar-ajuda" />
        <label htmlFor="lembrar" className="cursor-pointer text-sm leading-6">
          Manter conectado
          <span id="lembrar-ajuda" className="block text-combina-text-subtle">Por 30 dias neste aparelho. Não marque em computador compartilhado.</span>
        </label>
      </div>
      <Botao carregando={pendente}>Entrar</Botao>
      <p className="text-sm"><Alternar href="/auth/esqueci-senha" aoClicar={irParaEsqueci}>Esqueci minha senha</Alternar></p>
      <p className="text-sm">Novo por aqui? <Alternar href="/auth/cadastro" aoClicar={irParaCadastro}>Criar conta</Alternar></p>
    </form>
  );
}

export function FormEsqueciSenha({ voltarAoLogin }: { voltarAoLogin?: () => void } = {}) {
  const [estado, acao, pendente] = useActionState(recuperarSenha, vazio);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <Alerta erro={estado.erro} mensagem={estado.mensagem} />
      <Campo rotulo="E-mail" id="email" type="email" required autoComplete="email" autoFocus data-foco-inicial defaultValue={estado.campos?.email} />
      <Botao carregando={pendente}>Enviar link</Botao>
      <p className="text-sm"><Alternar href="/auth/login" aoClicar={voltarAoLogin}>Voltar ao login</Alternar></p>
    </form>
  );
}

export function FormRedefinirSenha({ token }: { token: string }) {
  const [estado, acao, pendente] = useActionState(redefinirSenha, vazio);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <Alerta erro={estado.erro} />
      <input type="hidden" name="token" value={token} />
      <CampoSenha rotulo="Nova senha (8 a 72 caracteres)" id="novaSenha" required minLength={8} maxLength={72} autoComplete="new-password" />
      <CampoSenha rotulo="Confirmar nova senha" id="confirmacao" required minLength={8} maxLength={72} autoComplete="new-password" />
      <Botao carregando={pendente}>Redefinir senha</Botao>
    </form>
  );
}
