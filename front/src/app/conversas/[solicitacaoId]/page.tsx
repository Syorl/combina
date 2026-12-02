import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/ui/avatar';
import { Icone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { Conversa } from '@/features/chat/conversa';
import { chamarApi } from '@/lib/api';
import { formatarData } from '@/lib/formatar';
import { exigirUsuario, exigirUuid } from '@/lib/servidor';
import type { Solicitacao } from '@/types/dominio';

export const metadata = { title: 'Conversa' };

/** Uma conversa (o chat da solicitação) na coluna da direita; no celular ocupa a tela, com voltar para a lista. */
export default async function ConversaAberta({ params }: { params: Promise<{ solicitacaoId: string }> }) {
  const usuario = await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const id = exigirUuid((await params).solicitacaoId);
  const organizador = usuario.perfil === 'ORGANIZADOR';
  const r = await chamarApi<Solicitacao>(`/solicitacoes/${id}`);
  if (r.status === 404 || r.status === 403) notFound();
  const s = r.ok ? r.dados : null;
  const nome = s ? (organizador ? (s.perfilFornecedor?.nomeComercial ?? 'Fornecedor') : (s.evento.organizador?.nome ?? 'Organizador')) : 'Conversa';
  const repOutra = s ? (organizador ? s.perfilFornecedor : s.evento.organizador) : undefined;
  const detalhe = organizador ? `/organizador/solicitacoes/${id}` : `/fornecedor/solicitacoes/${id}`;
  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="flex items-center gap-3">
        <Link href="/conversas" aria-label="Voltar para as conversas" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-combina-background md:hidden">
          <Icone nome="setaEsquerda" tamanho={20} />
        </Link>
        <Avatar nome={nome} tamanho="size-11" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display truncate text-lg font-bold">{nome}</h2>
            {repOutra ? (
              <SeloNota
                media={repOutra.notaMedia}
                total={repOutra.totalAvaliacoes}
                novoNoCombina={repOutra.novoNoCombina}
                modo="compacto"
              />
            ) : null}
          </div>
          {s ? <p className="truncate text-sm text-combina-text-muted">{s.evento.nome} · {formatarData(s.evento.data, false)}</p> : null}
        </div>
        <Link href={detalhe} className="inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] border-combina-border-focus px-4 text-sm font-bold hover:bg-combina-background">
          Ver pedido
        </Link>
      </div>
      <Conversa solicitacaoId={id} papel={usuario.perfil as 'ORGANIZADOR' | 'FORNECEDOR'} />
    </div>
  );
}
