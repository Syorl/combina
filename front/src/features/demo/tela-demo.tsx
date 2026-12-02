'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/toasts';
import { classeBotao } from '@/components/ui/blocos';
import { Icone, type NomeIcone } from '@/components/ui/icones';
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
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-5 border-b border-combina-border-base pb-8">
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-combina-primary-light px-3 py-1 text-[13px] font-semibold text-combina-primary-dark">
          <span aria-hidden="true" className="size-2 rounded-full bg-combina-primary motion-safe:animate-pulse" />
          Ambiente de demonstração e apresentação
        </span>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex max-w-[52ch] flex-col gap-2">
            <h1 className="font-display text-[36px] font-bold leading-[40px] tracking-[-0.02em] text-combina-dark md:text-[48px] md:leading-[52px]">
              Demo em 1 clique
            </h1>
            <p className="text-base leading-[1.55] text-combina-text-subtle">
              Monte o cenário de gravação e entre com qualquer perfil sem digitar senha.
            </p>
          </div>
          <button type="button" onClick={lidarMontarCenario} disabled={carregandoCenario} className={`${classeBotao} min-h-12`}>
            {carregandoCenario ? (
              <>
                <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Montando cenário...
              </>
            ) : (
              <>
                <Icone nome="repetir" tamanho={18} />
                Montar cenário
              </>
            )}
          </button>
        </div>

        {cenarioMontado ? (
          <div role="status" className="rounded-[18px] bg-combina-success-bg p-4 text-sm text-combina-success-text">
            <p className="flex items-center gap-2 font-semibold">
              <Icone nome="check" tamanho={16} /> Cenário montado e verificado:
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1 leading-[1.5]">
              <li>Organizadora Marina Alves: aniversário de 30 anos com 3 propostas para comparar, 1 contratação com sinal simulado, tarefas e cronograma.</li>
              <li>Combina Agora: 3 fornecedores de demonstração abertos (pizzaria, hamburgueria e adega) que aceitam pedidos sozinhos.</li>
              <li>Link da galera: grupo ativo com 3 opções e 3 votos.</li>
              <li>Painel do fornecedor: pedidos na fila em tempo real (aguardando e preparando).</li>
              <li>Administrador: caixa &quot;Precisa da sua atenção&quot; com aprovações e denúncias.</li>
            </ul>
          </div>
        ) : null}
      </header>

      <section aria-labelledby="demo-acesso" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="demo-acesso" className="font-display text-[22px] font-bold leading-7 tracking-[-0.01em] text-combina-dark">
            Entrar com um perfil
          </h2>
          <p className="text-sm text-combina-text-muted">Cada botão gera um acesso de uso único, válido por 60 segundos.</p>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {PERFIS.map((p) => (
            <li
              key={p.papel}
              data-perfil={p.papel}
              className="flex flex-col gap-4 rounded-[18px] border border-combina-border-base border-t-4 border-t-[var(--cor-acao)] bg-combina-surface p-5"
            >
              <div className="flex flex-col gap-1">
                <span aria-hidden="true" className="mb-2 inline-flex size-11 items-center justify-center rounded-[12px] bg-combina-primary-light text-combina-primary-dark">
                  <Icone nome={p.icone} tamanho={20} />
                </span>
                <h3 className="font-display text-lg font-bold text-combina-dark">{p.titulo}</h3>
                <p className="text-sm font-semibold text-combina-primary">{p.conta}</p>
                <p className="mt-1 text-sm leading-[1.5] text-combina-text-muted">{p.descricao}</p>
              </div>
              <button
                type="button"
                onClick={() => lidarEntrar(p.papel)}
                disabled={entrandoPapel !== null}
                aria-busy={entrandoPapel === p.papel}
                className={`${classeBotao} mt-auto w-full`}
              >
                {entrandoPapel === p.papel ? (
                  <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : null}
                {p.botao}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className="border-t border-combina-border-base pt-6 text-sm leading-[1.55] text-combina-text-muted">
        O painel <strong className="text-combina-dark">Roteiro da demo</strong> e a chave <strong className="text-combina-dark">Modo apresentação</strong> ficam no
        canto inferior direito de qualquer página enquanto a demo estiver ligada.
      </p>
    </main>
  );
}

const PERFIS: Array<{
  papel: 'organizador' | 'fornecedor' | 'admin';
  titulo: string;
  conta: string;
  descricao: string;
  botao: string;
  icone: NomeIcone;
}> = [
  {
    papel: 'organizador',
    titulo: 'Organizador',
    conta: 'Marina Alves',
    descricao: 'Compara propostas lado a lado, contrata o buffet com sinal Pix, cuida das tarefas do aniversário e cria grupos no Agora.',
    botao: 'Entrar como organizador',
    icone: 'usuario',
  },
  {
    papel: 'fornecedor',
    titulo: 'Fornecedor',
    conta: 'Atelier Buffet & Gastronomia',
    descricao: 'Painel com métricas e agenda, pedidos na fila em tempo real, propostas enviadas e contratação confirmada.',
    botao: 'Entrar como fornecedor',
    icone: 'loja',
  },
  {
    papel: 'admin',
    titulo: 'Administrador',
    conta: 'Admin Combina',
    descricao: 'Caixa "Precisa da sua atenção" por prioridade, moderação de denúncias, fila de validação e métricas.',
    botao: 'Entrar como admin',
    icone: 'escudo',
  },
];
