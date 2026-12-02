'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import type { EstadoForm } from '@/types/auth';
import type { AlvoDenuncia } from '@/types/dominio';
import { decidirDenuncia } from './actions';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

type CodigoAcao = 'OCULTAR' | 'MANTER' | 'ADVERTIR' | 'SUSPENDER_FORNECEDOR';

interface ConfigAcao {
  codigo: CodigoAcao;
  rotulo: string;
  tituloModal: string;
  confirmacao: string;
  rotuloConfirmar: string;
  icone: NomeIcone;
  perigo?: boolean;
  aviso?: boolean;
}

const CONFIG_ACOES: Record<CodigoAcao, ConfigAcao> = {
  OCULTAR: {
    codigo: 'OCULTAR',
    rotulo: 'Ocultar',
    tituloModal: 'Ocultar conteúdo denunciado',
    confirmacao: 'Confirmar ocultação? O conteúdo deixará de aparecer para os usuários, todas as denúncias abertas deste alvo serão encerradas como procedentes e a decisão ficará registrada na auditoria.',
    rotuloConfirmar: 'Confirmar: ocultar',
    icone: 'fechar',
    perigo: true,
  },
  MANTER: {
    codigo: 'MANTER',
    rotulo: 'Manter',
    tituloModal: 'Manter conteúdo visível',
    confirmacao: 'Confirmar manutenção? O conteúdo continuará visível normalmente, as denúncias abertas deste alvo serão arquivadas e a justificativa ficará registrada na auditoria.',
    rotuloConfirmar: 'Confirmar: manter',
    icone: 'check',
  },
  ADVERTIR: {
    codigo: 'ADVERTIR',
    rotulo: 'Advertir',
    tituloModal: 'Advertir autor do conteúdo',
    confirmacao: 'Confirmar advertência? O autor receberá um aviso oficial da moderação, o conteúdo permanecerá visível e a denúncia será encerrada como procedente na auditoria.',
    rotuloConfirmar: 'Confirmar: advertir',
    icone: 'alerta',
    aviso: true,
  },
  SUSPENDER_FORNECEDOR: {
    codigo: 'SUSPENDER_FORNECEDOR',
    rotulo: 'Suspender fornecedor',
    tituloModal: 'Suspender perfil do fornecedor',
    confirmacao: 'Confirmar suspensão? O perfil sairá do marketplace imediatamente, todas as denúncias abertas deste alvo serão encerradas como procedentes e a decisão ficará na auditoria.',
    rotuloConfirmar: 'Confirmar: suspender',
    icone: 'fechar',
    perigo: true,
  },
};

/**
 * Ações de moderação (Ocultar / Manter / Advertir, ou Suspender / Manter / Advertir para perfil)
 * com popup (<Folha>) contendo explicação de confirmação e campo obrigatório de motivo.
 */
export function FormDecisao({ denunciaId, alvo }: { denunciaId: string; alvo: AlvoDenuncia }) {
  const [estado, executar, pendente] = useActionState(
    (anterior: EstadoForm, dados: FormData) => decidirDenuncia(denunciaId, anterior, dados),
    {},
  );
  const [acaoAberta, setAcaoAberta] = useState<CodigoAcao | null>(null);
  const [motivo, setMotivo] = useState('');
  const idCampo = useId();
  const eraPendente = useRef(false);

  useEffect(() => {
    if (eraPendente.current && !pendente && !estado.erro) {
      setAcaoAberta(null);
      setMotivo('');
    }
    eraPendente.current = pendente;
  }, [pendente, estado.erro]);

  const codigosDisponiveis: CodigoAcao[] =
    alvo === 'PERFIL_FORNECEDOR'
      ? ['SUSPENDER_FORNECEDOR', 'MANTER', 'ADVERTIR']
      : ['OCULTAR', 'MANTER', 'ADVERTIR'];

  const configAtual = acaoAberta ? CONFIG_ACOES[acaoAberta] : null;

  return (
    <>
      <div className="flex flex-col gap-2 pt-1">
        <Alerta erro={!acaoAberta ? estado.erro : undefined} />
        <div role="group" aria-label="Ações de moderação" className="flex flex-wrap items-center gap-2">
          {codigosDisponiveis.map((codigo) => {
            const cfg = CONFIG_ACOES[codigo];
            const estilo = cfg.perigo
              ? 'border border-combina-danger-text/40 bg-combina-danger-bg/60 text-combina-danger-text hover:bg-combina-danger-bg'
              : cfg.aviso
                ? 'border border-combina-warning-text/40 bg-combina-warning-bg/70 text-combina-warning-text hover:bg-combina-warning-bg'
                : 'border-[1.5px] border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-primary';
            return (
              <button
                key={codigo}
                type="button"
                onClick={() => setAcaoAberta(codigo)}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${estilo} ${foco}`}
              >
                <Icone nome={cfg.icone} tamanho={16} />
                {cfg.rotulo}
              </button>
            );
          })}
        </div>
      </div>

      <Folha
        aberta={acaoAberta !== null}
        aoFechar={() => setAcaoAberta(null)}
        titulo={configAtual?.tituloModal ?? 'Decidir denúncia'}
      >
        {configAtual ? (
          <form action={executar} className="flex flex-col gap-4">
            <input type="hidden" name="acao" value={configAtual.codigo} />

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Alternar ação">
              {codigosDisponiveis.map((codigo) => {
                const cfg = CONFIG_ACOES[codigo];
                const selecionada = configAtual.codigo === codigo;
                return (
                  <button
                    key={codigo}
                    type="button"
                    onClick={() => setAcaoAberta(codigo)}
                    aria-pressed={selecionada}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                      selecionada
                        ? 'border-combina-dark bg-combina-dark text-white'
                        : 'border-combina-border-focus bg-combina-surface text-combina-text-subtle hover:border-combina-dark'
                    } ${foco}`}
                  >
                    <Icone nome={cfg.icone} tamanho={14} />
                    {cfg.rotulo}
                  </button>
                );
              })}
            </div>

            <div
              role="note"
              className={`rounded-xl border p-3 text-sm ${
                configAtual.perigo
                  ? 'border-combina-danger-text/30 bg-combina-danger-bg text-combina-danger-text'
                  : configAtual.aviso
                    ? 'border-combina-warning-text/30 bg-combina-warning-bg text-combina-warning-text'
                    : 'border-combina-border-base bg-combina-background text-combina-dark'
              }`}
            >
              {configAtual.confirmacao}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={idCampo} className="text-sm font-semibold text-combina-dark">
                Motivo da decisão <span className="font-normal text-combina-text-muted">(obrigatório, fica registrado)</span>
              </label>
              <textarea
                id={idCampo}
                name="decisao"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                required
                minLength={3}
                maxLength={1000}
                rows={3}
                placeholder="Descreva o motivo para registro na auditoria..."
                className={`rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base text-combina-dark ${foco}`}
              />
            </div>

            <Alerta erro={estado.erro} />

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={pendente}
                className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-combina-surface disabled:opacity-60 ${
                  configAtual.perigo
                    ? 'bg-combina-danger-text hover:bg-combina-danger-dark'
                    : 'bg-combina-primary hover:bg-combina-primary-hover'
                } ${foco}`}
              >
                <Icone nome={configAtual.icone} tamanho={16} />
                {pendente ? 'Aguarde...' : configAtual.rotuloConfirmar}
              </button>
              <button
                type="button"
                onClick={() => setAcaoAberta(null)}
                className={`min-h-12 rounded-xl border-[1.5px] border-combina-border-focus bg-combina-surface px-5 py-2 text-sm font-bold text-combina-dark ${foco}`}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : null}
      </Folha>
    </>
  );
}
