'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/toasts';
import { entrarDemoAction, montarCenarioDemoAction } from './actions';

export function TelaDemo() {
  const [carregandoCenario, setCarregandoCenario] = useState(false);
  const [cenarioMontado, setCenarioMontado] = useState(false);
  const [entrandoPapel, setEntrandoPapel] = useState<string | null>(null);

  const lidarMontarCenario = async () => {
    setCarregandoCenario(true);
    try {
      const res = await montarCenarioDemoAction();
      if (!res.ok) {
        toast(res.erro || 'Falha ao montar o cenário de demonstração.', { tipo: 'erro' });
      } else {
        setCenarioMontado(true);
        toast('Cenário de demonstração montado com sucesso! Contas e dados prontos.', { tipo: 'sucesso' });
      }
    } catch {
      toast('Erro inesperado ao montar o cenário.', { tipo: 'erro' });
    } finally {
      setCarregandoCenario(false);
    }
  };

  const lidarEntrar = async (papel: 'organizador' | 'fornecedor' | 'admin') => {
    setEntrandoPapel(papel);
    try {
      const res = await entrarDemoAction(papel);
      if (res?.erro) {
        toast(res.erro, { tipo: 'erro' });
        setEntrandoPapel(null);
      }
    } catch {
      // Se for redirect do Next.js, não é erro
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Cabeçalho */}
      <div className="mb-8 rounded-3xl border border-combina-border-base bg-combina-surface p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-combina-primary-light px-3 py-1 text-xs font-bold text-combina-primary">
              <span className="size-2 rounded-full bg-combina-primary animate-pulse" />
              Ambiente de Demonstração & Apresentação
            </div>
            <h1 className="text-2xl font-black text-combina-dark sm:text-3xl">
              Demo em 1 Clique
            </h1>
            <p className="mt-1 text-sm text-combina-text-muted">
              Monte o cenário completo de gravação ou apresentação e entre com qualquer perfil sem digitar senhas.
            </p>
          </div>

          <button
            type="button"
            onClick={lidarMontarCenario}
            disabled={carregandoCenario}
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-combina-primary px-6 py-3 font-extrabold text-white shadow-marca hover:bg-combina-primary-hover active:scale-95 disabled:opacity-60 transition"
          >
            {carregandoCenario ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Montando cenário...
              </>
            ) : (
              <>
                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Montar cenário
              </>
            )}
          </button>
        </div>

        {cenarioMontado && (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <p className="font-bold">✓ Cenário montado e verificado:</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              <li>Organizador Marina Alves: Aniversário de 30 anos com 3 propostas para comparar, 1 contratação com sinal pago simulado, tarefas e cronograma.</li>
              <li>Combina Agora: 3 fornecedores com demo=true abertos (Pizzaria, Burger, Adega) prontos para aceitar pedidos e chamados automaticamente.</li>
              <li>Link da Galera: Grupo ativo com 3 opções e 3 votos computados.</li>
              <li>Painel do Fornecedor: Pedidos na fila em tempo real (aguardando e preparando).</li>
              <li>Administrador: Caixa &quot;Precisa da sua atenção&quot; com itens de aprovação e denúncia.</li>
            </ul>
          </div>
        )}
      </div>

      {/* Acesso em 1 Clique */}
      <h2 className="mb-4 text-lg font-bold text-combina-dark">
        Acesso rápido com token de uso único (60 s)
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Organizador */}
        <div className="flex flex-col justify-between rounded-3xl border border-combina-border-base bg-combina-surface p-6 shadow-card hover:border-combina-primary transition">
          <div>
            <div className="mb-3 inline-flex size-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h3 className="text-base font-extrabold text-combina-dark">Organizador</h3>
            <p className="text-xs font-semibold text-combina-primary">Marina Alves</p>
            <p className="mt-2 text-xs text-combina-text-muted">
              Compara propostas lado a lado, contrata buffet com sinal Pix, gerencia tarefas do aniversário e cria grupos no Agora.
            </p>
          </div>

          <button
            type="button"
            onClick={() => lidarEntrar('organizador')}
            disabled={entrandoPapel !== null}
            className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-combina-dark px-4 py-2.5 text-xs font-bold text-white hover:bg-combina-dark/90 active:scale-95 disabled:opacity-50 transition"
          >
            {entrandoPapel === 'organizador' ? (
              <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              'Entrar como organizador'
            )}
          </button>
        </div>

        {/* Fornecedor */}
        <div className="flex flex-col justify-between rounded-3xl border border-combina-border-base bg-combina-surface p-6 shadow-card hover:border-combina-primary transition">
          <div>
            <div className="mb-3 inline-flex size-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h3 className="text-base font-extrabold text-combina-dark">Fornecedor</h3>
            <p className="text-xs font-semibold text-combina-primary">Atelier Buffet &amp; Gastronomia</p>
            <p className="mt-2 text-xs text-combina-text-muted">
              Painel com métricas e agenda, pedidos na fila em tempo real, propostas enviadas e contratação confirmada.
            </p>
          </div>

          <button
            type="button"
            onClick={() => lidarEntrar('fornecedor')}
            disabled={entrandoPapel !== null}
            className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-combina-dark px-4 py-2.5 text-xs font-bold text-white hover:bg-combina-dark/90 active:scale-95 disabled:opacity-50 transition"
          >
            {entrandoPapel === 'fornecedor' ? (
              <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              'Entrar como fornecedor'
            )}
          </button>
        </div>

        {/* Admin */}
        <div className="flex flex-col justify-between rounded-3xl border border-combina-border-base bg-combina-surface p-6 shadow-card hover:border-combina-primary transition">
          <div>
            <div className="mb-3 inline-flex size-10 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
              <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <h3 className="text-base font-extrabold text-combina-dark">Administrador</h3>
            <p className="text-xs font-semibold text-combina-primary">Admin Combina</p>
            <p className="mt-2 text-xs text-combina-text-muted">
              Caixa &quot;Precisa da sua atenção&quot; ordenada por prioridade, moderação de denúncias, fila de validação e métricas.
            </p>
          </div>

          <button
            type="button"
            onClick={() => lidarEntrar('admin')}
            disabled={entrandoPapel !== null}
            className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-combina-dark px-4 py-2.5 text-xs font-bold text-white hover:bg-combina-dark/90 active:scale-95 disabled:opacity-50 transition"
          >
            {entrandoPapel === 'admin' ? (
              <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              'Entrar como admin'
            )}
          </button>
        </div>
      </div>

      {/* Roteiro e Apresentação - Dica explicativa */}
      <div className="mt-8 rounded-2xl border border-combina-border-base bg-combina-background p-4 text-xs text-combina-text-muted">
        <p className="font-semibold text-combina-dark">
          💡 Dica para gravação e apresentação:
        </p>
        <p className="mt-1">
          O painel flutuante <strong>&quot;Roteiro da demo&quot;</strong> e a chave <strong>&quot;Modo apresentação&quot;</strong> ficam disponíveis no canto inferior direito da tela em qualquer página enquanto a demo estiver habilitada.
        </p>
      </div>
    </div>
  );
}
