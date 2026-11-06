'use client';

import { useEffect, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import { formatarBRL, lerValorBRL } from '@/lib/formatar';
import type { ModeloProposta } from '@/types/dominio';
import {
  criarModeloProposta,
  deletarModeloProposta,
  listarModelosProposta,
} from './respostas-e-modelos';

interface PropsUsarModelo {
  aberta: boolean;
  aoFechar: () => void;
  aoAplicar: (modelo: ModeloProposta) => void;
}

export function FolhaUsarModelo({ aberta, aoFechar, aoAplicar }: PropsUsarModelo) {
  const [modelos, setModelos] = useState<ModeloProposta[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  const carregar = async () => {
    setCarregando(true);
    try {
      const lista = await listarModelosProposta();
      setModelos(lista);
    } catch {
      // Ignora erro inicial
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (aberta) {
      void carregar(); // eslint-disable-line react-hooks/set-state-in-effect -- carrega modelos ao abrir a folha
    }
  }, [aberta]);

  const handleExcluir = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Deseja excluir este modelo de proposta?')) return;
    setExcluindoId(id);
    try {
      const res = await deletarModeloProposta(id);
      if (res.ok) {
        toast('Modelo excluído.');
        await carregar();
      } else {
        toast(res.erro || 'Erro ao excluir modelo.', { tipo: 'erro' });
      }
    } catch {
      toast('Não foi possível excluir o modelo.', { tipo: 'erro' });
    } finally {
      setExcluindoId(null);
    }
  };

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Modelos de proposta">
      <div className="flex flex-col gap-3">
        {carregando ? (
          <div className="py-8 text-center text-sm text-combina-text-muted">
            Carregando modelos...
          </div>
        ) : modelos.length === 0 ? (
          <div className="py-8 text-center text-sm text-combina-text-muted">
            Você ainda não possui modelos de proposta salvos.
          </div>
        ) : (
          <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
            {modelos.map((m) => (
              <div
                key={m.id}
                className="group flex flex-col gap-2 rounded-xl border border-combina-border-focus/50 bg-combina-surface p-3.5 transition-colors hover:border-combina-primary/50 hover:bg-combina-primary/5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-combina-dark group-hover:text-combina-primary">
                    {m.nome}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleExcluir(m.id, e)}
                    disabled={excluindoId === m.id}
                    title="Excluir modelo"
                    aria-label={`Excluir modelo ${m.nome}`}
                    className="text-combina-text-muted opacity-60 transition-opacity hover:text-combina-danger-text hover:opacity-100"
                  >
                    <Icone nome="lixeira" tamanho={15} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-combina-text-muted">
                  <span>
                    Valor base: <strong>{formatarBRL(String(m.valorBase))}</strong>
                  </span>
                  <span>
                    Sinal: <strong>{m.percentualSinal}%</strong>
                  </span>
                  <span>
                    Validade: <strong>{m.validadeDias} dias</strong>
                  </span>
                </div>

                <p className="text-xs text-combina-dark/80 line-clamp-3 whitespace-pre-wrap">
                  {m.itensInclusos}
                </p>

                {m.observacoes ? (
                  <p className="text-[11px] italic text-combina-text-muted line-clamp-2">
                    Obs: {m.observacoes}
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    aoAplicar(m);
                    aoFechar();
                  }}
                  className="mt-1 self-end rounded-lg bg-combina-primary px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-combina-primary-hover"
                >
                  Usar este modelo
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Folha>
  );
}

interface PropsSalvarModelo {
  aberta: boolean;
  aoFechar: () => void;
  dadosAtuais: {
    valor: string;
    percentual: string;
    descricao: string;
    validaAte: string;
  };
}

function calcularValidadePadrao(validaAte?: string): number {
  if (!validaAte) return 15;
  try {
    const hoje = new Date();
    hoje.setHours(12, 0, 0, 0);
    const dataAlvo = new Date(validaAte + 'T12:00:00');
    const diffMs = dataAlvo.getTime() - hoje.getTime();
    const diffDias = Math.max(1, Math.round(diffMs / 86400000));
    return !isNaN(diffDias) && diffDias > 0 ? diffDias : 15;
  } catch {
    return 15;
  }
}

export function FolhaSalvarModelo({ aberta, aoFechar, dadosAtuais }: PropsSalvarModelo) {
  const [nome, setNome] = useState('');
  const [validadeDias, setValidadeDias] = useState(() => calcularValidadePadrao(dadosAtuais.validaAte));
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);

  const handleSalvar = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (!nome.trim()) {
      toast('Informe um nome para o modelo.', { tipo: 'erro' });
      return;
    }
    const valNumerico = lerValorBRL(dadosAtuais.valor);
    if (!valNumerico || Number(valNumerico) <= 0) {
      toast('Preencha um valor válido na proposta antes de salvar como modelo.', { tipo: 'erro' });
      return;
    }
    if (!dadosAtuais.descricao.trim()) {
      toast('Preencha a descrição da proposta antes de salvar como modelo.', { tipo: 'erro' });
      return;
    }
    const pct = Number(dadosAtuais.percentual);
    if (isNaN(pct) || pct < 30 || pct > 50) {
      toast('O sinal deve ser entre 30% e 50%.', { tipo: 'erro' });
      return;
    }

    setSalvando(true);
    try {
      const res = await criarModeloProposta({
        nome: nome.trim(),
        itensInclusos: dadosAtuais.descricao.trim(),
        valorBase: Number(valNumerico),
        percentualSinal: pct,
        validadeDias: Number(validadeDias) || 15,
        observacoes: observacoes.trim() || undefined,
      });

      if (res.ok) {
        toast('Modelo de proposta salvo com sucesso!');
        setNome('');
        setObservacoes('');
        aoFechar();
      } else {
        toast(res.erro || 'Erro ao salvar modelo.', { tipo: 'erro' });
      }
    } catch {
      toast('Não foi possível salvar o modelo de proposta.', { tipo: 'erro' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Salvar como modelo">
      <div className="flex flex-col gap-3">
        <p className="text-xs text-combina-text-muted">
          Salve os dados desta proposta como um modelo reutilizável para futuros orçamentos.
        </p>

        <div className="flex flex-col gap-1">
          <label htmlFor="nome-modelo" className="text-xs font-semibold text-combina-dark">
            Nome do modelo (até 80 caracteres)
          </label>
          <input
            id="nome-modelo"
            type="text"
            data-foco-inicial
            maxLength={80}
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Pacote Básico ou Buffet Casamento 100p"
            className="w-full rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-2 text-sm text-combina-dark focus:border-combina-primary focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-combina-background p-2.5">
            <span className="block text-combina-text-muted">Valor base</span>
            <span className="font-bold text-combina-dark">{dadosAtuais.valor || '—'}</span>
          </div>
          <div className="rounded-xl bg-combina-background p-2.5">
            <span className="block text-combina-text-muted">Sinal</span>
            <span className="font-bold text-combina-dark">{dadosAtuais.percentual}%</span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="validade-modelo" className="text-xs font-semibold text-combina-dark">
            Validade padrão (em dias)
          </label>
          <input
            id="validade-modelo"
            type="number"
            min={1}
            max={365}
            required
            value={validadeDias}
            onChange={(e) => setValidadeDias(Number(e.target.value))}
            className="w-full rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-2 text-sm text-combina-dark focus:border-combina-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="obs-modelo" className="text-xs font-semibold text-combina-dark">
            Observações do modelo (opcional, até 1000 caracteres)
          </label>
          <textarea
            id="obs-modelo"
            rows={2}
            maxLength={1000}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Ex: Não inclui bebidas alcoólicas nem transporte."
            className="w-full rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-2 text-sm text-combina-dark focus:border-combina-primary focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={aoFechar}
            className="rounded-xl px-3 py-2 text-xs font-bold text-combina-text-muted hover:bg-combina-background"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSalvar}
            disabled={salvando}
            className="rounded-xl bg-combina-primary px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-combina-primary-hover disabled:opacity-50"
          >
            {salvando ? 'Salvando...' : 'Salvar modelo'}
          </button>
        </div>
      </div>
    </Folha>
  );
}
