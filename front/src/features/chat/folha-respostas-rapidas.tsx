'use client';

import { useMemo, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import type { RespostaRapida } from '@/types/dominio';
import { criarRespostaRapida, deletarRespostaRapida } from '@/features/fornecedores/respostas-e-modelos';

interface Props {
  aberta: boolean;
  aoFechar: () => void;
  aoSelecionar: (texto: string) => void;
  respostas: RespostaRapida[];
  termoInicial?: string;
  aoAtualizar: () => Promise<void> | void;
}

export function FolhaRespostasRapidas({
  aberta,
  aoFechar,
  aoSelecionar,
  respostas,
  termoInicial = '',
  aoAtualizar,
}: Props) {
  const [busca, setBusca] = useState(termoInicial);
  const [modoCriacao, setModoCriacao] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  // Sincroniza busca com termoInicial quando aberto
  const termo = busca.trim().toLowerCase();

  const filtradas = useMemo(() => {
    if (!termo) return respostas;
    return respostas.filter(
      (r) =>
        r.titulo.toLowerCase().includes(termo) ||
        (r.textoProcessado || r.texto).toLowerCase().includes(termo),
    );
  }, [respostas, termo]);

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !texto.trim()) {
      toast('Preencha o título e o texto da resposta.', { tipo: 'erro' });
      return;
    }
    setSalvando(true);
    try {
      const res = await criarRespostaRapida(titulo, texto);
      if (res.ok) {
        toast('Resposta rápida criada com sucesso!');
        setTitulo('');
        setTexto('');
        setModoCriacao(false);
        await aoAtualizar();
      } else {
        toast(res.erro || 'Erro ao criar resposta rápida.', { tipo: 'erro' });
      }
    } catch {
      toast('Não foi possível salvar a resposta rápida.', { tipo: 'erro' });
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Deseja excluir esta resposta rápida?')) return;
    setExcluindoId(id);
    try {
      const res = await deletarRespostaRapida(id);
      if (res.ok) {
        toast('Resposta rápida excluída.');
        await aoAtualizar();
      } else {
        toast(res.erro || 'Erro ao excluir.', { tipo: 'erro' });
      }
    } catch {
      toast('Não foi possível excluir a resposta rápida.', { tipo: 'erro' });
    } finally {
      setExcluindoId(null);
    }
  };

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Respostas rápidas">
      <div className="flex flex-col gap-3">
        {!modoCriacao ? (
          <>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="search"
                  data-foco-inicial
                  placeholder="Buscar ou filtrar respostas..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-2 text-sm text-combina-dark focus:border-combina-primary focus:outline-none"
                />
              </div>
              {respostas.length < 30 ? (
                <button
                  type="button"
                  onClick={() => setModoCriacao(true)}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-combina-primary/10 px-3 py-2 text-xs font-bold text-combina-primary transition-colors hover:bg-combina-primary/20"
                >
                  <Icone nome="mais" tamanho={16} />
                  <span>Nova</span>
                </button>
              ) : null}
            </div>

            <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-1">
              {filtradas.length === 0 ? (
                <div className="py-8 text-center text-sm text-combina-text-muted">
                  {respostas.length === 0
                    ? 'Nenhuma resposta rápida cadastrada.'
                    : 'Nenhuma resposta corresponde à busca.'}
                </div>
              ) : (
                filtradas.map((r) => {
                  const conteudoFinal = r.textoProcessado || r.texto;
                  return (
                    <div
                      key={r.id}
                      className="group flex flex-col gap-1.5 rounded-xl border border-combina-border-focus/50 bg-combina-surface p-3 transition-colors hover:border-combina-primary/50 hover:bg-combina-primary/5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            aoSelecionar(conteudoFinal);
                          }}
                          className="flex-1 text-left font-bold text-sm text-combina-dark group-hover:text-combina-primary"
                        >
                          {r.titulo}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleExcluir(r.id, e)}
                          disabled={excluindoId === r.id}
                          title="Excluir resposta"
                          aria-label={`Excluir resposta ${r.titulo}`}
                          className="text-combina-text-muted opacity-60 transition-opacity hover:text-combina-danger-text hover:opacity-100"
                        >
                          <Icone nome="lixeira" tamanho={15} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          aoSelecionar(conteudoFinal);
                        }}
                        className="text-left text-xs leading-relaxed text-combina-text-muted line-clamp-3"
                      >
                        {conteudoFinal}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <p className="text-[11px] text-combina-text-muted">
              Dica: você também pode digitar <code className="rounded bg-combina-background px-1 py-0.5 font-bold">/</code> no início do campo de mensagem para abrir as respostas rápidas.
            </p>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-combina-dark">Criar nova resposta</span>
              <button
                type="button"
                onClick={() => setModoCriacao(false)}
                className="text-xs text-combina-text-muted underline hover:text-combina-dark"
              >
                Voltar à lista
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="titulo-resposta" className="text-xs font-semibold text-combina-dark">
                Título (até 40 caracteres)
              </label>
              <input
                id="titulo-resposta"
                type="text"
                maxLength={40}
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex: Disponibilidade"
                className="w-full rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-2 text-sm text-combina-dark focus:border-combina-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="texto-resposta" className="text-xs font-semibold text-combina-dark">
                Texto da mensagem (até 1000 caracteres)
              </label>
              <textarea
                id="texto-resposta"
                rows={4}
                maxLength={1000}
                required
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ex: Olá {nome}, temos disponibilidade para seu {evento} na data {data}!"
                className="w-full rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-2 text-sm text-combina-dark focus:border-combina-primary focus:outline-none"
              />
              <p className="text-[11px] text-combina-text-muted">
                Variáveis disponíveis: <code className="font-bold">{'{nome}'}</code>, <code className="font-bold">{'{evento}'}</code>, <code className="font-bold">{'{data}'}</code>, <code className="font-bold">{'{convidados}'}</code>.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModoCriacao(false)}
                className="rounded-xl px-3 py-2 text-xs font-bold text-combina-text-muted hover:bg-combina-background"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSalvar}
                disabled={salvando}
                className="rounded-xl bg-combina-primary px-4 py-2 text-xs font-bold text-combina-on-primary transition-colors hover:bg-combina-primary-hover disabled:opacity-50"
              >
                {salvando ? 'Salvando...' : 'Salvar resposta'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Folha>
  );
}
