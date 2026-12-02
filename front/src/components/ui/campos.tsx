import Link from 'next/link';
import type { InputHTMLAttributes } from 'react';
import { Icone, Logo, type NomeIcone } from './icones';

/** Ícone padrão de um botão de envio, escolhido pelo verbo do rótulo ("Salvar…", "Excluir…", "Enviar…"). */
export function iconeDoRotulo(rotulo: string): NomeIcone | null {
  const r = rotulo.trim().toLowerCase();
  if (/^(excluir|remover|apagar|encerrar|cancelar|recusar|rejeitar|bloquear|suspender)/.test(r)) return 'fechar';
  if (/^(criar|novo|nova|adicionar|convidar|lançar|lancar|abrir)/.test(r)) return 'mais';
  if (/^(enviar|publicar|pedir|responder|registrar|pagar|solicitar)/.test(r)) return 'seta';
  if (/^(salvar|confirmar|aceitar|aprovar|alterar|atualizar|trocar|liberar)/.test(r)) return 'check';
  return null;
}

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

export const classeCampo = `w-full rounded-[12px] border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base text-combina-dark placeholder:text-combina-text-muted hover:border-combina-primary/60 focus:border-combina-primary ${foco}`;

export function Campo({ rotulo, id, ajuda, ...props }: { rotulo: string; id: string; ajuda?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">
        {rotulo}
      </label>
      <input id={id} name={id} aria-describedby={ajuda ? `${id}-ajuda` : undefined} className={classeCampo} {...props} />
      {ajuda ? (
        <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}

const VARIANTES_BOTAO = {
  primario: 'bg-combina-primary text-combina-on-primary hover:bg-combina-primary-hover',
  secundario: 'border border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-primary hover:bg-combina-background',
  fantasma: 'bg-transparent text-combina-dark hover:bg-combina-primary-light hover:text-combina-primary-dark',
  perigo: 'border border-combina-danger-text/35 bg-combina-surface text-combina-danger-text hover:bg-combina-danger-bg',
} as const;

export function Botao({
  children,
  carregando,
  sucesso = false,
  motivoDesabilitado,
  icone,
  variante = 'primario',
}: {
  children: React.ReactNode;
  carregando: boolean;
  /** Mostra um check por instantes depois de concluir (carregando → sucesso). */
  sucesso?: boolean;
  /** Explica por que o botão está desabilitado (lido por leitores de tela e mostrado ao passar o mouse). */
  motivoDesabilitado?: string;
  /** Ícone antes do texto; omitido, vem do verbo do rótulo; `false` não mostra. */
  icone?: NomeIcone | false;
  variante?: keyof typeof VARIANTES_BOTAO;
}) {
  const nomeIcone = icone === false ? null : (icone ?? (typeof children === 'string' ? iconeDoRotulo(children) : null));
  return (
    <button
      type="submit"
      disabled={carregando || Boolean(motivoDesabilitado)}
      aria-busy={carregando}
      title={motivoDesabilitado}
      className={`relative inline-flex min-h-12 items-center justify-center gap-2 rounded-[12px] px-6 text-[15px] font-semibold transition-colors disabled:opacity-60 ${VARIANTES_BOTAO[variante]} ${foco}`}
    >
      {/* O texto continua ocupando o espaço (invisível) para o botão não mudar de largura ao carregar. */}
      <span className={`inline-flex items-center gap-2 ${carregando ? 'invisible' : ''}`}>{nomeIcone ? <Icone nome={nomeIcone} tamanho={18} /> : null}{children}</span>
      {sucesso && !carregando ? (
        <span role="status" className="anim-salto absolute inset-0 flex items-center justify-center rounded-[12px] bg-combina-success-text text-white">
          <Icone nome="check" tamanho={20} />
          <span className="sr-only">Concluído</span>
        </span>
      ) : null}
      {carregando ? (
        <span role="status" className="absolute inset-0 flex items-center justify-center">
          <span aria-hidden="true" className="spinner size-5 rounded-full border-[3px] border-current/30 border-t-current" />
          <span className="sr-only">Aguarde</span>
        </span>
      ) : null}
    </button>
  );
}

export function Alerta({ erro, mensagem }: { erro?: string; mensagem?: string }) {
  if (!erro && !mensagem) return null;
  return (
    <p
      role={erro ? 'alert' : 'status'}
      className={`rounded-[12px] border px-4 py-3 text-sm font-medium ${
        erro
          ? 'border-combina-danger-text/20 bg-combina-danger-bg text-combina-danger-text'
          : 'border-combina-success-text/20 bg-combina-success-bg text-combina-success-text'
      }`}
    >
      {erro ?? mensagem}
    </p>
  );
}

/** Cartão centralizado das telas de acesso (entrar, criar conta, recuperar senha), com a marca no topo. */
export function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link href="/" aria-label="Combina, ir para o início" className="inline-flex min-h-11 min-w-11 items-center justify-center self-start -ml-1.5 px-1.5">
        <Logo />
      </Link>
      <div className="flex flex-col gap-5 rounded-[28px] border border-combina-border-base bg-combina-surface p-6 md:p-8">
        <h1 className="font-display text-[28px] font-bold leading-9 tracking-[-0.02em]">{titulo}</h1>
        {children}
      </div>
      <nav aria-label="Informações legais" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link href="/termos" className="inline-flex min-h-11 items-center px-1 text-combina-text-muted underline underline-offset-2">Termos de uso</Link>
        <Link href="/privacidade" className="inline-flex min-h-11 items-center px-1 text-combina-text-muted underline underline-offset-2">Política de privacidade</Link>
      </nav>
    </main>
  );
}
