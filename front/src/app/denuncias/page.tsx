import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { ALVOS_DENUNCIA, MOTIVOS_DENUNCIA, STATUS_DENUNCIA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { MinhaDenuncia, Pagina as PaginaApi, StatusDenuncia } from '@/types/dominio';

const COR: Record<StatusDenuncia, 'amarelo' | 'verde' | 'cinza'> = { ABERTA: 'amarelo', PROCEDENTE: 'verde', ARQUIVADA: 'cinza' };

export default async function MinhasDenuncias({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const resposta = await buscar<PaginaApi<MinhaDenuncia>>('/denuncias/minhas', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina titulo="Minhas denúncias">
      {resposta.dados.length === 0 ? (
        <Vazio icone="alerta">Você ainda não fez nenhuma denúncia. Use o botão “Denunciar” em perfis, avaliações e mensagens.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((d) => (
            <li key={d.id} className="flex flex-col gap-1 rounded-2xl border border-combina-border-base bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{ALVOS_DENUNCIA[d.alvo]} · {MOTIVOS_DENUNCIA[d.motivo]}</p>
                <Selo cor={COR[d.status]}>{STATUS_DENUNCIA[d.status]}</Selo>
              </div>
              {d.descricao ? <p className="text-sm">{d.descricao}</p> : null}
              <p className="text-sm text-combina-text-muted">Enviada em {formatarData(d.criadoEm)}</p>
              {d.decisao ? <p className="text-sm"><strong>Decisão:</strong> {d.decisao}</p> : null}
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/denuncias" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}
