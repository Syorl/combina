'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { CaixaMarcar } from '@/components/ui/controles';
import { SeloNota } from '@/components/ui/selo-nota';
import { Icone } from '@/components/ui/icones';
import type { EstadoForm } from '@/types/auth';
import { criarGrupoAgora } from './actions';

interface FornecedorOpcao {
  id: string;
  nomeComercial: string;
  distanciaKm?: number | null;
  notaMedia?: number | null;
}

interface Props {
  pedidoId?: string;
  chamadoId?: string;
  fornecedoresAbertos?: FornecedorOpcao[];
}

export function FormCriarGrupo({
  pedidoId,
  chamadoId,
  fornecedoresAbertos = [],
}: Props) {
  const [estado, formAction, isPending] = useActionState<EstadoForm, FormData>(
    criarGrupoAgora,
    {},
  );
  const [empresa, setEmpresa] = useState(false);
  const [prazoMinutos, setPrazoMinutos] = useState(15);
  const [selecionados, setSelecionados] = useState<string[]>([]);

  function toggleFornecedor(id: string) {
    if (selecionados.includes(id)) {
      setSelecionados(selecionados.filter((s) => s !== id));
    } else {
      if (selecionados.length >= 4) return;
      setSelecionados([...selecionados, id]);
    }
  }

  // Se não houver fornecedores vindos da API, lista exemplos para seleção
  const listaFornecedores =
    fornecedoresAbertos.length > 0
      ? fornecedoresAbertos
      : [
          { id: '11111111-1111-4111-8111-111111111111', nomeComercial: 'Pizzaria Bella Massa', distanciaKm: 1.2, notaMedia: 4.8 },
          { id: '22222222-2222-4222-8222-222222222222', nomeComercial: 'Hamburgueria Prime', distanciaKm: 1.8, notaMedia: 4.9 },
          { id: '33333333-3333-4333-8333-333333333333', nomeComercial: 'Espetinho do Chefe', distanciaKm: 2.4, notaMedia: 4.7 },
          { id: '44444444-4444-4444-8444-444444444444', nomeComercial: 'Adega & Bebidas Express', distanciaKm: 0.9, notaMedia: 4.6 },
        ];

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {estado.erro && (
        <div
          role="alert"
          className="rounded-2xl bg-combina-danger-bg p-4 text-sm font-semibold text-combina-danger-text"
        >
          {estado.erro}
        </div>
      )}

      {pedidoId && <input type="hidden" name="pedidoId" value={pedidoId} />}
      {chamadoId && <input type="hidden" name="chamadoId" value={chamadoId} />}

      {/* Título do Grupo */}
      <div className="flex flex-col gap-2">
        <label htmlFor="titulo" className="text-sm font-bold text-combina-dark">
          Título ou ocasião do grupo
        </label>
        <input
          id="titulo"
          name="titulo"
          type="text"
          required
          maxLength={120}
          defaultValue={estado.campos?.titulo ?? ''}
          placeholder="Ex: Resenha de Sexta, Aniversário do Leo, Happy Hour"
          className="w-full rounded-2xl border border-combina-border-base bg-combina-surface px-4 py-3 text-sm font-semibold text-combina-dark focus:border-combina-primary focus:outline-none"
        />
      </div>

      {/* Seleção de Opções de Fornecedores (quando não vinculado a pedido direto) */}
      {!pedidoId && !chamadoId && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-combina-dark">
              Escolha de 2 a 4 opções para a votação
            </span>
            <span className="text-xs font-semibold text-combina-text-muted">
              {selecionados.length} de 4 selecionadas
            </span>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
            {listaFornecedores.map((f) => {
              const marcado = selecionados.includes(f.id);
              return (
                <label
                  key={f.id}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition select-none ${
                    marcado
                      ? 'border-combina-primary bg-combina-primary-light/10'
                      : 'border-combina-border-base bg-combina-surface hover:bg-combina-background'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      name="opcoes"
                      value={f.id}
                      checked={marcado}
                      onChange={() => toggleFornecedor(f.id)}
                      className="sr-only"
                    />
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-combina-dark">{f.nomeComercial}</span>
                      <div className="flex items-center gap-2 text-xs text-combina-text-muted">
                        {f.notaMedia ? <SeloNota nota={f.notaMedia} variante="compacto" /> : null}
                        {f.distanciaKm && <span>• {f.distanciaKm.toFixed(1)} km</span>}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`flex size-6 items-center justify-center rounded-lg border text-xs ${
                      marcado
                        ? 'border-combina-primary bg-combina-primary text-combina-on-primary'
                        : 'border-combina-border-focus bg-combina-surface text-transparent'
                    }`}
                  >
                    <Icone nome="check" tamanho={14} />
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Prazo da Votação */}
      <div className="flex flex-col gap-2">
        <label htmlFor="prazoVotacaoMin" className="text-sm font-bold text-combina-dark">
          Prazo para a votação (minutos)
        </label>
        <div className="flex items-center gap-2">
          {[10, 15, 30, 45, 60].map((min) => (
            <button
              key={min}
              type="button"
              onClick={() => setPrazoMinutos(min)}
              className={`flex-1 rounded-2xl border py-2.5 text-xs font-extrabold transition ${
                prazoMinutos === min
                  ? 'border-combina-primary bg-combina-primary text-combina-on-primary'
                  : 'border-combina-border-base bg-combina-surface text-combina-dark hover:bg-combina-background'
              }`}
            >
              {min} min
            </button>
          ))}
        </div>
        <input type="hidden" name="prazoVotacaoMin" value={prazoMinutos} />
        <p className="text-xs text-combina-text-muted">
          A contagem regressiva começa assim que o link for gerado.
        </p>
      </div>

      {/* Opção Happy Hour da Empresa */}
      <div className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-5">
        <CaixaMarcar
          id="empresa"
          name="empresa"
          checked={empresa}
          onChange={(e) => setEmpresa(e.target.checked)}
          rotulo="É happy hour da empresa"
          descricao="Gera resumo imprimível para reembolso de despesa e permite definir teto por pessoa."
        />

        {empresa && (
          <div className="flex flex-col gap-4 border-t border-combina-border-light pt-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="nomeEmpresa" className="text-xs font-bold text-combina-text-subtle">
                Nome da empresa *
              </label>
              <input
                id="nomeEmpresa"
                name="nomeEmpresa"
                type="text"
                required={empresa}
                placeholder="Ex: ACME Tech, Escritório Central"
                className="rounded-2xl border border-combina-border-base bg-combina-background px-4 py-2.5 text-sm font-semibold text-combina-dark focus:border-combina-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="limitePorPessoa" className="text-xs font-bold text-combina-text-subtle">
                Limite reembolsável por pessoa (R$, opcional)
              </label>
              <input
                id="limitePorPessoa"
                name="limitePorPessoa"
                type="text"
                inputMode="decimal"
                placeholder="Ex: 50,00 (deixe em branco se a empresa paga o total)"
                className="rounded-2xl border border-combina-border-base bg-combina-background px-4 py-2.5 text-sm font-semibold text-combina-dark focus:border-combina-primary focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/organizador/eventos"
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-combina-border-base bg-combina-surface px-6 text-sm font-bold text-combina-dark transition hover:bg-combina-background"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-combina-primary px-6 text-sm font-bold text-combina-on-primary transition hover:bg-combina-primary-dark disabled:opacity-50"
        >
          {isPending ? 'Criando link...' : 'Criar link da galera'}
        </button>
      </div>
    </form>
  );
}
