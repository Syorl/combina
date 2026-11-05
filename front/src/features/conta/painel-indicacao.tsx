'use client';

import { useState, useSyncExternalStore } from 'react';
import { Selo } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import { formatarBRL, formatarData } from '@/lib/formatar';
import type { PainelIndicacao } from '@/types/dominio';

const semAssinatura = () => () => {};
const lerOrigemCliente = () => window.location.origin;
const lerOrigemServidor = () => '';

async function copiarTexto(valor: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(valor);
      return true;
    }
  } catch {
    /* fallback abaixo */
  }
  try {
    const area = document.createElement('textarea');
    area.value = valor;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
    return true;
  } catch {
    return false;
  }
}

export function PainelIndicacaoConta({ dados }: { dados: PainelIndicacao }) {
  const caminhoRelativo = `/auth/cadastro?indicacao=${encodeURIComponent(dados.codigo)}`;
  const origem = useSyncExternalStore(semAssinatura, lerOrigemCliente, lerOrigemServidor);
  const [copiado, setCopiado] = useState<'link' | 'codigo' | null>(null);

  const linkCompleto = origem ? `${origem}${caminhoRelativo}` : caminhoRelativo;
  const creditosLiberados = dados.indicacoes.filter((i) => i.creditoConcedido).length;
  const valorTotalGanho = creditosLiberados * 50;

  async function copiar(tipo: 'link' | 'codigo', valor: string, aviso: string) {
    const ok = await copiarTexto(valor);
    if (ok) {
      setCopiado(tipo);
      toast(aviso);
      setTimeout(() => setCopiado((atual) => (atual === tipo ? null : atual)), 2000);
    } else {
      toast('Não foi possível copiar automaticamente.', { tipo: 'erro' });
    }
  }

  async function compartilhar() {
    const url = origem ? `${origem}${caminhoRelativo}` : `${window.location.origin}${caminhoRelativo}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Convite para o Combina',
          text: `Use meu código ${dados.codigo} ao criar sua conta no Combina!`,
          url,
        });
        return;
      } catch (erro) {
        if (erro instanceof Error && erro.name === 'AbortError') return;
      }
    }
    await copiar('link', url, 'Link de indicação copiado.');
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-combina-text-muted">
        Convide amigos que organizam eventos. Quando a pessoa indicada concluir a primeira contratação na plataforma, você recebe{' '}
        <strong className="font-bold text-combina-dark">R$ 50 em créditos</strong>.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-combina-border-base bg-combina-background p-4">
          <span className="text-xs font-bold uppercase tracking-wide text-combina-text-muted">Seu código de indicação</span>
          <div className="flex items-center justify-between gap-2">
            <code
              data-testid="codigo-indicacao"
              className="font-mono text-xl font-extrabold tracking-wider text-combina-dark tabular-nums"
            >
              {dados.codigo}
            </code>
            <button
              type="button"
              onClick={() => void copiar('codigo', dados.codigo, 'Código de indicação copiado.')}
              className="min-h-11 rounded-full border border-combina-border-base bg-combina-surface px-3.5 py-1.5 text-xs font-bold text-combina-dark hover:border-combina-primary"
            >
              {copiado === 'codigo' ? 'Código copiado!' : 'Copiar código'}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-combina-border-base bg-combina-background p-4">
          <span className="text-xs font-bold uppercase tracking-wide text-combina-text-muted">Créditos acumulados</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-combina-dark tabular-nums">{formatarBRL(String(valorTotalGanho))}</span>
            <span className="text-xs font-semibold text-combina-text-muted tabular-nums">
              {creditosLiberados} de {dados.indicacoes.length} {dados.indicacoes.length === 1 ? 'indicação liberada' : 'indicações liberadas'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-combina-border-base bg-combina-background p-4">
        <label htmlFor="campo-link-indicacao" className="text-xs font-bold uppercase tracking-wide text-combina-text-muted">
          Link de cadastro com seu código
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            id="campo-link-indicacao"
            type="text"
            readOnly
            value={linkCompleto}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 flex-1 rounded-xl border border-combina-border-base bg-combina-surface px-3 py-2 font-mono text-xs text-combina-dark"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void compartilhar()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-combina-primary px-4 py-2 text-xs font-bold text-white shadow-marca hover:bg-combina-primary-hover"
            >
              <Icone nome="estrela" tamanho={15} />
              Compartilhar convite
            </button>
            <button
              type="button"
              onClick={() => void copiar('link', linkCompleto, 'Link de indicação copiado.')}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-combina-border-base bg-combina-surface px-4 py-2 text-xs font-bold text-combina-dark hover:border-combina-primary"
            >
              {copiado === 'link' ? 'Link copiado!' : 'Copiar link'}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wide text-combina-text-muted">
          Pessoas indicadas ({dados.indicacoes.length})
        </h3>
        {dados.indicacoes.length === 0 ? (
          <p className="rounded-xl border border-combina-border-light bg-combina-background p-3 text-sm text-combina-text-muted">
            Você ainda não tem indicações registradas. Compartilhe seu link acima para começar!
          </p>
        ) : (
          <ul aria-label="Pessoas indicadas" className="divide-y divide-combina-border-light rounded-2xl border border-combina-border-light bg-combina-surface">
            {dados.indicacoes.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div className="flex flex-col">
                  <span className="font-bold text-combina-dark">{item.nomeIndicado}</span>
                  <span className="text-xs text-combina-text-muted">
                    Cadastro em {formatarData(item.criadoEm, false)}
                    {item.creditoConcedido && item.creditoConcedidoEm ? ` · Crédito em ${formatarData(item.creditoConcedidoEm, false)}` : ''}
                  </span>
                </div>
                <Selo cor={item.creditoConcedido ? 'verde' : 'amarelo'}>
                  {item.creditoConcedido ? 'Crédito de R$ 50 liberado' : 'Aguardando 1ª contratação'}
                </Selo>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
