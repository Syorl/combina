'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Icone } from '@/components/ui/icones';
import { lembrarPagina } from '@/lib/recentes';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nomes dos trechos da URL que viram migalha. Trechos sem nome aqui (ex.: `gastos`, sem página própria) ficam de fora. */
const ROTULOS: Record<string, string> = {
  eventos: 'Meus eventos',
  marketplace: 'Fornecedores',
  favoritos: 'Favoritos',
  contratacoes: 'Contratações',
  solicitacoes: 'Pedidos',
  servicos: 'Serviços',
  pacotes: 'Pacotes',
  agenda: 'Agenda',
  perfil: 'Minha loja',
  portfolio: 'Portfólio',
  avaliacoes: 'Avaliações',
  financeiro: 'Financeiro',
  metricas: 'Métricas',
  verificacao: 'Verificação',
  'pedidos-mudanca-data': 'Mudança de data',
  cronograma: 'Cronograma',
  orcamento: 'Orçamento',
  tarefas: 'Tarefas',
  equipe: 'Equipe',
  comparar: 'Comparar',
  editar: 'Editar',
  'mudar-data': 'Mudar a data',
  novo: 'Novo',
  substitutos: 'Substitutos',
  contrato: 'Contrato',
  conta: 'Minha conta',
  seguranca: 'Segurança',
  notificacoes: 'Notificações',
  privacidade: 'Privacidade',
  pagamentos: 'Pagamentos',
  senha: 'Senha',
  ocorrencias: 'Ocorrências',
  denuncias: 'Denúncias',
  fila: 'Fila',
  fornecedores: 'Fornecedores',
  usuarios: 'Usuários',
  auditoria: 'Auditoria',
};

/** Trechos que são só pasta (não têm página): somem da trilha. */
const PASTAS = new Set(['organizador', 'fornecedor', 'admin']);

interface Migalha {
  rotulo: string;
  href: string;
}

function migalhas(caminho: string): Migalha[] {
  const lista: Migalha[] = [{ rotulo: 'Início', href: '/painel' }];
  let href = '';
  for (const t of caminho.split('/').filter(Boolean)) {
    href += `/${t}`;
    if (PASTAS.has(t)) continue;
    const rotulo = UUID.test(t) ? 'Detalhes' : ROTULOS[t];
    if (rotulo) lista.push({ rotulo, href });
  }
  return lista;
}

/**
 * Trilha de navegação da página: no computador, migalhas (Início › Meus eventos › nome da página); no celular, um botão
 * “Voltar” que leva ao nível de cima. Também registra a página como “última aberta” para o “continuar de onde parou” do Início.
 */
export function Trilha({ titulo }: { titulo: string }) {
  const caminho = usePathname();
  useEffect(() => lembrarPagina(caminho, titulo), [caminho, titulo]);

  // A última migalha é a própria página: mostra o título dela em vez do rótulo genérico.
  const lista = migalhas(caminho);
  const trilha = [...lista.slice(0, -1), { rotulo: titulo, href: caminho }];
  if (caminho === '/painel' || trilha.length < 2) return null;
  const pai = trilha[trilha.length - 2];

  return (
    <>
      <nav aria-label="Você está em" className="hidden md:block">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-combina-text-muted">
          {trilha.map((m, i) => (
            <li key={`${m.href}-${i}`} className="flex items-center gap-1">
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              {i === trilha.length - 1 ? (
                <span aria-current="page" className="max-w-[28ch] truncate font-bold text-combina-dark">{m.rotulo}</span>
              ) : (
                <Link href={m.href} className="rounded px-1 font-semibold hover:text-combina-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-combina-primary">{m.rotulo}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      {trilha.length >= 3 ? (
        <Link href={pai.href} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-full px-3 text-sm font-bold text-combina-dark hover:bg-combina-background md:hidden">
          <Icone nome="setaEsquerda" tamanho={18} /> Voltar<span className="sr-only"> para {pai.rotulo}</span>
        </Link>
      ) : null}
    </>
  );
}
