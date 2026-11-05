'use client';

import { m } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { MOLA } from '@/components/ui/movimento';
import { lerUltimaRota } from '@/components/ui/rastreador-rota';
import { FormCadastro, FormEsqueciSenha, FormLogin } from './formularios';

export type AbaAcesso = 'entrar' | 'cadastro' | 'esqueci';

const TITULO: Record<AbaAcesso, string> = { entrar: 'Entrar', cadastro: 'Criar conta', esqueci: 'Recuperar senha' };

interface Props {
  inicial: AbaAcesso;
  /** `rota` = aberto por cima da página atual (fecha voltando); `pagina` = acesso direto pela URL (fecha indo para o início). */
  modo: 'rota' | 'pagina';
  /** `voltar` da URL, se houver; senão vale a última página visitada. Só caminhos internos (o servidor valida de novo). */
  voltar?: string;
  /** Código de indicação do link; vai junto no cadastro. */
  indicacao?: string;
  aviso?: string;
}

/**
 * Entrar, criar conta e recuperar senha numa folha só (popup no computador, folha inferior no celular).
 * As abas trocam sem fechar; depois de entrar, volta para onde a pessoa estava.
 */
export function PopupAcesso({ inicial, modo, voltar, indicacao, aviso }: Props) {
  const router = useRouter();
  const [aba, setAba] = useState<AbaAcesso>(inicial);
  const [aberta, setAberta] = useState(true);
  const fechando = useRef(false);
  const grupo = useId();
  // Resolvido uma vez ao abrir (o rastreador já guardou a página de trás).
  const [destino] = useState(() => voltar ?? (typeof window === 'undefined' ? '' : (lerUltimaRota() ?? '')));

  function fechar() {
    if (fechando.current) return;
    fechando.current = true;
    setAberta(false);
    // Espera a saída animada da folha (150 ms) antes de trocar de rota.
    setTimeout(() => (modo === 'rota' ? router.back() : router.push('/')), 170);
  }

  return (
    <Folha aberta={aberta} aoFechar={fechar} titulo={TITULO[aba]}>
      {aba !== 'esqueci' ? (
        <div role="tablist" aria-label="Acesso" className="grid grid-cols-2 gap-1 rounded-full bg-combina-background p-1">
          {(['entrar', 'cadastro'] as const).map((a) => (
            <button
              key={a}
              type="button"
              role="tab"
              id={`${grupo}-${a}`}
              aria-selected={aba === a}
              aria-controls={`${grupo}-painel`}
              tabIndex={aba === a ? 0 : -1}
              onClick={() => setAba(a)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const outra = a === 'entrar' ? 'cadastro' : 'entrar';
                  setAba(outra);
                  document.getElementById(`${grupo}-${outra}`)?.focus();
                }
              }}
              className={`sem-pilula relative min-h-11 rounded-full px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary ${aba === a ? 'text-combina-dark' : 'text-combina-text-muted hover:text-combina-dark'}`}
            >
              {aba === a ? <m.span layoutId={`indicador-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-0 rounded-full bg-combina-surface-2 shadow-card" /> : null}
              <span className="relative">{a === 'entrar' ? 'Entrar' : 'Criar conta'}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div id={`${grupo}-painel`} role={aba === 'esqueci' ? undefined : 'tabpanel'} aria-labelledby={aba === 'esqueci' ? undefined : `${grupo}-${aba}`}>
        {aba === 'entrar' ? <FormLogin key="entrar" aviso={aviso} voltar={destino} irParaCadastro={() => setAba('cadastro')} irParaEsqueci={() => setAba('esqueci')} /> : null}
        {aba === 'cadastro' ? <FormCadastro key="cadastro" voltar={destino} indicacao={indicacao} irParaEntrar={() => setAba('entrar')} /> : null}
        {aba === 'esqueci' ? <FormEsqueciSenha key="esqueci" voltarAoLogin={() => setAba('entrar')} /> : null}
      </div>
    </Folha>
  );
}
