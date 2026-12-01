import Link from 'next/link';
import { BoasVindas } from '@/components/layout/boas-vindas';
import { Pagina } from '@/components/layout/pagina';
import { CartaoNumero, Secao, Selo, Vazio, classeBotaoSecundario } from '@/components/ui/blocos';
import type { Atencao, ItemAtencao, PrioridadeAtencao } from '@/features/admin/tipos';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Atenção' };

const COR: Record<PrioridadeAtencao, 'vermelho' | 'amarelo' | 'cinza'> = { ALTA: 'vermelho', MEDIA: 'amarelo', BAIXA: 'cinza' };
const ROTULO: Record<PrioridadeAtencao, string> = { ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };

/** Destino e rótulo da ação rápida de cada tipo (os links da API apontam para rotas internas dela, não do front). */
const ACAO: Record<ItemAtencao['tipo'], { href: string; rotulo: string }> = {
  FORNECEDOR_PENDENTE: { href: '/admin/fornecedores?status=PENDENTE', rotulo: 'Analisar cadastro' },
  VERIFICACAO_PENDENTE: { href: '/admin/fila?tipo=VERIFICACAO', rotulo: 'Validar documentos' },
  DENUNCIA_ABERTA: { href: '/admin/denuncias', rotulo: 'Decidir denúncia' },
  OCORRENCIA_ABERTA: { href: '/admin/ocorrencias', rotulo: 'Mediar ocorrência' },
  PAGAMENTO_VENCIDO: { href: '/admin/contratacoes?risco=SALDO_VENCIDO', rotulo: 'Ver contratações' },
  EVENTO_PROXIMO_PENDENTE: { href: '/admin/agenda', rotulo: 'Ver na agenda' },
  REPASSE_A_LIBERAR: { href: '/admin/financeiro', rotulo: 'Ver financeiro' },
};

export default async function PaginaAtencao() {
  const { contadores: c, itens } = await buscar<Atencao>('/admin/atencao');
  const altas = itens.filter((i) => i.prioridade === 'ALTA').length;

  return (
    <>
      <BoasVindas perfil="ADMIN" nome="Administrador" />
      <Pagina titulo="Atenção" descricao="Tudo o que espera uma decisão da equipe, da prioridade mais alta para a mais baixa.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CartaoNumero rotulo="Precisam de você" valor={c.total} detalhe={`${altas} com prioridade alta`} cor={c.total > 0 ? 'amarelo' : 'verde'} />
        <CartaoNumero rotulo="Cadastros e verificações" valor={c.fornecedoresAguardando + c.verificacoesPendentes} detalhe="Fornecedores esperando" />
        <CartaoNumero rotulo="Denúncias e ocorrências" valor={c.denunciasAbertas + c.ocorrenciasAbertas} detalhe="Moderação e disputas" cor={c.ocorrenciasAbertas > 0 ? 'vermelho' : undefined} />
        <CartaoNumero rotulo="Dinheiro e eventos" valor={c.pagamentosVencidos + c.eventosComPendencia + c.repassesALiberar} detalhe="Vencidos, próximos e repasses" />
      </div>

      <Secao titulo="Caixa de entrada" descricao={`${itens.length} ${itens.length === 1 ? 'item' : 'itens'} em aberto`}>
        {itens.length === 0 ? (
          <Vazio icone="check">Nada esperando por você agora. Bom trabalho!</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {itens.map((i) => {
              const acao = ACAO[i.tipo];
              return (
                <li key={`${i.tipo}-${i.id}`} className="flex flex-col gap-3 rounded-2xl border border-combina-border-base bg-combina-background p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Selo cor={COR[i.prioridade]}>Prioridade {ROTULO[i.prioridade].toLowerCase()}</Selo>
                      {i.prazo ? <span className="text-xs font-semibold text-combina-text-muted">Prazo: {formatarData(i.prazo)}</span> : null}
                    </div>
                    <h3 className="text-base font-extrabold text-combina-dark">{i.titulo}</h3>
                    <p className="text-sm text-combina-text-subtle">{i.descricao}</p>
                  </div>
                  <Link href={acao.href} className={`${classeBotaoSecundario} shrink-0`}>
                    {acao.rotulo}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Secao>
    </Pagina>
    </>
  );
}
