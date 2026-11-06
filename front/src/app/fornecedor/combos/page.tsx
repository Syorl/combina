import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { PainelCombos, type ItemProprio } from '@/features/combos/painel-fornecedor';
import { chamarApi } from '@/lib/api';
import { formatarBRL } from '@/lib/formatar';
import type { ComboDoFornecedor, FotoDoDono, Pacote, PerfilFornecedor, Servico } from '@/types/dominio';

export const metadata: Metadata = { title: 'Combos' };

/** Combina Combo do lado do fornecedor: convites, combos em que participa e criação. */
export default async function CombosFornecedor() {
  const [combosR, servicosR, pacotesR, portfolioR, perfilR] = await Promise.all([
    chamarApi<ComboDoFornecedor[]>('/fornecedor/combos'),
    chamarApi<Servico[]>('/servicos/meus'),
    chamarApi<Pacote[]>('/fornecedores/me/pacotes'),
    chamarApi<{ fotos: FotoDoDono[] }>('/fornecedores/portfolio'),
    chamarApi<PerfilFornecedor>('/fornecedores/meu-perfil'),
  ]);
  const itens: ItemProprio[] = [
    ...(pacotesR.dados ?? []).filter((p) => p.ativo).map((p) => ({ valor: `PACOTE:${p.id}`, rotulo: `Pacote ${p.nome} · a partir de ${formatarBRL(p.precoAPartirDe)}` })),
    ...(servicosR.dados ?? []).filter((x) => x.ativo !== false).map((x) => ({ valor: `SERVICO:${x.id}`, rotulo: `${x.titulo}${x.precoBase ? ` · ${formatarBRL(x.precoBase)}` : ''}` })),
  ];
  const fotos = (portfolioR.dados?.fotos ?? []).filter((f) => f.descricaoAlt).map((f) => ({ id: f.id, urlMiniatura: f.urlMiniatura, descricaoAlt: f.descricaoAlt }));
  return (
    <Pagina titulo="Combos" descricao="Pacotes montados com lojas parceiras. Aparecem na home e nas lojas de todos, com o selo Combo.">
      {!combosR.ok ? (
        <p role="alert" className="rounded-2xl bg-combina-danger-bg p-4 text-sm text-combina-danger-text">
          {combosR.erro}
        </p>
      ) : null}
      <PainelCombos combos={combosR.dados ?? []} itens={itens} fotos={fotos} meuId={perfilR.dados?.id ?? ''} />
    </Pagina>
  );
}
