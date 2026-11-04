import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Vazio, classeBotao, lerPagina } from '@/components/ui/blocos';
import { ACOES_AUDITORIA, ehUuid, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi, RegistroAuditoria } from '@/types/dominio';

const campo = 'rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export default async function Auditoria({
  searchParams,
}: {
  searchParams: Promise<{ acao?: string; atorId?: string; de?: string; ate?: string; pagina?: string }>;
}) {
  const f = await searchParams;
  const acao = f.acao && (ACOES_AUDITORIA as readonly string[]).includes(f.acao) ? f.acao : undefined;
  const atorId = f.atorId && ehUuid(f.atorId.trim()) ? f.atorId.trim() : undefined;
  const de = f.de && DATA.test(f.de) ? f.de : undefined;
  const ate = f.ate && DATA.test(f.ate) ? f.ate : undefined;
  const pagina = lerPagina(f.pagina);
  const resposta = await buscar<PaginaApi<RegistroAuditoria>>('/admin/auditoria', {
    query: {
      acao,
      atorId,
      pagina,
      porPagina: 20,
      // O período é em horário de Brasília (UTC-03:00), do início do dia inicial ao fim do dia final.
      de: de ? `${de}T00:00:00-03:00` : undefined,
      ate: ate ? `${ate}T23:59:59-03:00` : undefined,
    },
  });

  return (
    <Pagina titulo="Auditoria">
      <form method="get" role="search" className="grid grid-cols-1 gap-3 rounded-2xl border border-combina-border-base bg-white p-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="acao" className="text-sm font-semibold">Ação</label>
          <select id="acao" name="acao" defaultValue={acao ?? ''} className={campo}>
            <option value="">Todas</option>
            {ACOES_AUDITORIA.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="atorId" className="text-sm font-semibold">Id do autor (UUID)</label>
          <input id="atorId" name="atorId" defaultValue={atorId} maxLength={36} className={campo} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="de" className="text-sm font-semibold">De</label>
          <input id="de" name="de" type="date" defaultValue={de} className={campo} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="ate" className="text-sm font-semibold">Até</label>
          <input id="ate" name="ate" type="date" defaultValue={ate} className={campo} />
        </div>
        <div className="sm:col-span-2"><button type="submit" className={classeBotao}>Filtrar</button></div>
      </form>

      {resposta.dados.length === 0 ? (
        <Vazio icone="olho">Nenhum registro com esses filtros.</Vazio>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-combina-border-base bg-white">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Registros de auditoria, do mais recente ao mais antigo</caption>
            <thead className="bg-combina-background">
              <tr>
                <th scope="col" className="px-3 py-2">Quando</th>
                <th scope="col" className="px-3 py-2">Ação</th>
                <th scope="col" className="px-3 py-2">Autor</th>
                <th scope="col" className="px-3 py-2">Alvo</th>
                <th scope="col" className="px-3 py-2">IP</th>
                <th scope="col" className="px-3 py-2">Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {resposta.dados.map((r) => (
                <tr key={r.id} className="border-t border-combina-border-light align-top">
                  <td className="whitespace-nowrap px-3 py-2">{formatarData(r.criadoEm)}</td>
                  <td className="px-3 py-2 font-medium">{r.acao}</td>
                  <td className="px-3 py-2">{r.atorNome ?? (r.atorId ? 'Conta removida' : '—')}</td>
                  <td className="break-all px-3 py-2">{r.alvoTipo ? `${r.alvoTipo}${r.alvoId ? ` ${r.alvoId.slice(0, 8)}…` : ''}` : '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2">{r.ip ?? '—'}</td>
                  <td className="break-words px-3 py-2 text-combina-text-muted">
                    {r.detalhes ? Object.entries(r.detalhes).map(([k, v]) => `${k}: ${k === 'emailHash' ? String(v).slice(0, 10) + '…' : v}`).join(' · ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginacao base="/admin/auditoria" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ acao, atorId, de, ate }} />
    </Pagina>
  );
}
