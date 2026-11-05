'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import type { EstadoForm } from '@/types/auth';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

interface Props {
  /** Action de decisão do pedido (`decidirVerificacao.bind(null, verificacaoId)`). */
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  /** Action direta de verificação do fornecedor (`verificarFornecedor.bind(null, perfilFornecedorId)`), se disponível. */
  acaoVerificar?: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  nomeLoja?: string;
}

/**
 * Ações de verificação de fornecedor com popup (<Folha>) de confirmação para "Verificar"
 * e popup com motivo para "Rejeitar pedido".
 */
export function FormDecisaoVerificacao({ acao, acaoVerificar, nomeLoja }: Props) {
  const acaoAprovar = acaoVerificar ?? acao;
  const [estadoVerificar, executarVerificar, pendenteVerificar] = useActionState(acaoAprovar, {});
  const [estadoRejeitar, executarRejeitar, pendenteRejeitar] = useActionState(acao, {});
  const [modal, setModal] = useState<'VERIFICAR' | 'REJEITAR' | null>(null);
  const idMotivo = useId();

  const eraPendenteVerif = useRef(false);
  useEffect(() => {
    if (eraPendenteVerif.current && !pendenteVerificar && !estadoVerificar.erro) setModal(null);
    eraPendenteVerif.current = pendenteVerificar;
  }, [pendenteVerificar, estadoVerificar.erro]);

  const eraPendenteRej = useRef(false);
  useEffect(() => {
    if (eraPendenteRej.current && !pendenteRejeitar && !estadoRejeitar.erro) setModal(null);
    eraPendenteRej.current = pendenteRejeitar;
  }, [pendenteRejeitar, estadoRejeitar.erro]);

  return (
    <>
      <div className="flex flex-col gap-2 pt-1">
        <Alerta erro={!modal ? (estadoVerificar.erro ?? estadoRejeitar.erro) : undefined} mensagem={estadoVerificar.mensagem ?? estadoRejeitar.mensagem} />
        <div role="group" aria-label="Decisão de verificação" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModal('VERIFICAR')}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-combina-primary px-5 py-2 text-sm font-bold text-white hover:bg-combina-primary-hover ${foco}`}
          >
            <Icone nome="escudo" tamanho={16} />
            Verificar
          </button>
          <button
            type="button"
            onClick={() => setModal('REJEITAR')}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-combina-danger-text/40 bg-combina-danger-bg/60 px-4 py-2 text-sm font-bold text-combina-danger-text hover:bg-combina-danger-bg ${foco}`}
          >
            <Icone nome="fechar" tamanho={16} />
            Rejeitar pedido
          </button>
        </div>
      </div>

      <Folha
        aberta={modal === 'VERIFICAR'}
        aoFechar={() => setModal(null)}
        titulo={nomeLoja ? `Verificar ${nomeLoja}` : 'Verificar fornecedor'}
      >
        <form action={executarVerificar} className="flex flex-col gap-4">
          <input type="hidden" name="status" value="APROVADO" />
          <p className="text-sm text-combina-dark">
            Confirmar a verificação{nomeLoja ? <> de <strong>{nomeLoja}</strong></> : ' deste fornecedor'}? O selo <strong>Verificado</strong> passará a ser exibido no perfil e nas propostas, e a aprovação ficará registrada no histórico de auditoria.
          </p>
          <Alerta erro={estadoVerificar.erro} />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pendenteVerificar}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-primary px-5 py-2 text-sm font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}
            >
              <Icone nome="escudo" tamanho={16} />
              {pendenteVerificar ? 'Aguarde...' : 'Confirmar: verificar'}
            </button>
            <button
              type="button"
              onClick={() => setModal(null)}
              className={`min-h-12 rounded-xl border-[1.5px] border-combina-border-focus bg-combina-surface px-5 py-2 text-sm font-bold text-combina-dark ${foco}`}
            >
              Cancelar
            </button>
          </div>
        </form>
      </Folha>

      <Folha
        aberta={modal === 'REJEITAR'}
        aoFechar={() => setModal(null)}
        titulo={nomeLoja ? `Rejeitar verificação de ${nomeLoja}` : 'Rejeitar pedido de verificação'}
      >
        <form action={executarRejeitar} className="flex flex-col gap-4">
          <input type="hidden" name="status" value="REJEITADO" />
          <p className="text-sm text-combina-dark">
            Informe o motivo da rejeição para orientar o fornecedor sobre o que precisa ser corrigido num novo envio.
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={idMotivo} className="text-sm font-semibold text-combina-dark">
              Motivo da rejeição
            </label>
            <textarea
              id={idMotivo}
              name="motivoRejeicao"
              required
              minLength={3}
              maxLength={500}
              rows={3}
              defaultValue={estadoRejeitar.campos?.motivoRejeicao}
              placeholder="Ex.: CNPJ divergente da razão social informada..."
              className={`rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base text-combina-dark ${foco}`}
            />
          </div>
          <Alerta erro={estadoRejeitar.erro} />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pendenteRejeitar}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-danger-text px-5 py-2 text-sm font-bold text-white hover:bg-combina-danger-dark disabled:opacity-60 ${foco}`}
            >
              <Icone nome="fechar" tamanho={16} />
              {pendenteRejeitar ? 'Aguarde...' : 'Confirmar: rejeitar'}
            </button>
            <button
              type="button"
              onClick={() => setModal(null)}
              className={`min-h-12 rounded-xl border-[1.5px] border-combina-border-focus bg-combina-surface px-5 py-2 text-sm font-bold text-combina-dark ${foco}`}
            >
              Cancelar
            </button>
          </div>
        </form>
      </Folha>
    </>
  );
}
