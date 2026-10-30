import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, Vazio, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { pedirSubstitutos } from '@/features/contratacoes/actions';
import { FormSubstitutos, type OpcaoSubstituto } from '@/features/contratacoes/form-substitutos';
import { chamarApi } from '@/lib/api';
import { CATEGORIAS, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Contratacao, FornecedorPublico, Substituto } from '@/types/dominio';

export const metadata = { title: 'Substitutos' };

const km = (v: number | null) => (v === null ? 'distância não informada' : v === 0 ? 'na sua cidade' : `a ${v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)} km`);

/** Depois que o fornecedor cancelou: quem atende a mesma data, na mesma categoria e dentro do raio, com preço comparado ao contrato. */
export default async function Substitutos({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const c = await buscar<Contratacao>(`/contratacoes/${id}`);
  const lista = c.status === 'CANCELADA' && c.canceladoPor === 'FORNECEDOR' ? await buscar<Substituto[]>(`/contratacoes/${id}/substitutos`) : [];
  const candidatos = lista.slice(0, 12);
  // A nota não vem na lista de substitutos: busca o perfil público de cada um (≤12, em paralelo; falha = "sem nota").
  const perfis = await Promise.all(candidatos.map((s) => chamarApi<FornecedorPublico>(`/fornecedores/${s.id}`)));

  const opcoes: OpcaoSubstituto[] = candidatos
    .map((s, i): OpcaoSubstituto => {
      const p = perfis[i].ok ? perfis[i].dados : null;
      return {
        id: s.id,
        nome: s.nomeComercial,
        local: `${s.cidade}/${s.uf}`,
        categoria: s.categoria,
        foto: s.fotos[0] ? { url: s.fotos[0].urlMiniatura, alt: s.fotos[0].descricaoAlt } : null,
        nota: p?.notaMedia === null || p?.notaMedia === undefined ? 'Sem avaliações' : `★ ${p.notaMedia.toFixed(1).replace('.', ',')} (${p.totalAvaliacoes})`,
        distancia: km(s.distanciaKm),
        preco: s.precoBase,
        diferenca: s.diferencaPreco,
      };
    })
    .sort((a, b) => a.diferenca - b.diferenca);

  return (
    <Pagina titulo="Encontrar um substituto">
      <Secao titulo="Seu contrato cancelado">
        <p className="text-sm">
          {c.perfilFornecedor.nomeComercial} cancelou o serviço para <strong>{c.evento.nome}</strong> ({formatarData(c.evento.data, false)}), valor de {formatarBRL(c.valor)}.
          Você já recebeu o reembolso do que pagou e R$ 100,00 de crédito.
        </p>
      </Secao>

      <Secao titulo={`Fornecedores livres nessa data (${opcoes.length})`}>
        {c.status !== 'CANCELADA' || c.canceladoPor !== 'FORNECEDOR' ? (
          <Vazio icone="alerta">A busca de substitutos só vale quando o fornecedor cancela a contratação.</Vazio>
        ) : opcoes.length === 0 ? (
          <Vazio icone="busca" acao={<Link href="/organizador/marketplace" className={classeBotaoSecundario}>Buscar no marketplace</Link>}>
            Ninguém da mesma categoria está livre nessa data dentro do raio. Tente buscar com outros filtros.
          </Vazio>
        ) : (
          <>
            <p className="text-sm text-combina-text-muted">Ordenados do mais barato ao mais caro em relação ao contrato. O pedido urgente vai como solicitação de proposta com prioridade para todos os marcados.</p>
            <FormSubstitutos acao={pedirSubstitutos.bind(null, id)} opcoes={opcoes} />
          </>
        )}
      </Secao>
      <Link href={`/organizador/contratacoes/${id}`} className={`${classeLink} inline-flex min-h-11 items-center`}>← Voltar à contratação</Link>
    </Pagina>
  );
}
