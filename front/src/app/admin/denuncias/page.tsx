import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Paginacao, Secao, Selo, Vazio, classeBotao, lerPagina } from '@/components/ui/blocos';
import { restaurarModeracao } from '@/features/admin/actions';
import { FormDecisao } from '@/features/admin/form-decisao';
import { ALVOS_DENUNCIA, MOTIVOS_DENUNCIA, STATUS_DENUNCIA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { DenunciaAdmin, Pagina as PaginaApi, StatusDenuncia } from '@/types/dominio';

const COR: Record<StatusDenuncia, 'amarelo' | 'verde' | 'cinza'> = { ABERTA: 'amarelo', PROCEDENTE: 'verde', ARQUIVADA: 'cinza' };
const campo = 'rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

function resumo(d: DenunciaAdmin): Array<[string, React.ReactNode]> {
  const r = d.resumoAlvo;
  if (!r) return [['Alvo', 'Não está mais disponível']];
  if (d.alvo === 'PERFIL_FORNECEDOR') return [['Fornecedor', `${r.nomeComercial} · ${r.cidade}/${r.uf}`], ['Situação do perfil', String(r.statusAprovacao)]];
  if (d.alvo === 'AVALIACAO') return [['Nota', `${r.nota} de 5`], ['Comentário', r.comentario ? String(r.comentario) : '—'], ['Oculta', r.ocultada ? 'Sim' : 'Não']];
  return [['Mensagem', r.texto ? String(r.texto) : '—'], ['Oculta', r.ocultada ? 'Sim' : 'Não']];
}

export default async function Denuncias({ searchParams }: { searchParams: Promise<{ status?: string; alvo?: string; pagina?: string }> }) {
  const f = await searchParams;
  const status = f.status && f.status in STATUS_DENUNCIA ? f.status : 'ABERTA';
  const alvo = f.alvo && f.alvo in ALVOS_DENUNCIA ? f.alvo : undefined;
  const pagina = lerPagina(f.pagina);
  const [resposta, resumoGeral] = await Promise.all([
    buscar<PaginaApi<DenunciaAdmin>>('/admin/denuncias', { query: { status, alvo, pagina, porPagina: 10 } }),
    buscar<{ denunciasAbertas: number }>('/admin/resumo'),
  ]);

  return (
    <Pagina titulo="Denúncias">
      <p className="text-sm text-combina-text-muted" role="status">{resumoGeral.denunciasAbertas} {resumoGeral.denunciasAbertas === 1 ? 'denúncia aberta' : 'denúncias abertas'} no total.</p>
      <form method="get" role="search" className="flex flex-wrap items-end gap-3 rounded-2xl border border-combina-border-base bg-white p-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-semibold">Situação</label>
          <select id="status" name="status" defaultValue={status} className={campo}>
            {Object.entries(STATUS_DENUNCIA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="alvo" className="text-sm font-semibold">Tipo de alvo</label>
          <select id="alvo" name="alvo" defaultValue={alvo ?? ''} className={campo}>
            <option value="">Todos</option>
            {Object.entries(ALVOS_DENUNCIA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </div>
        <button type="submit" className={classeBotao}>Filtrar</button>
      </form>

      {resposta.dados.length === 0 ? (
        <Vazio icone="alerta">Nenhuma denúncia com esses filtros.</Vazio>
      ) : (
        <ul className="flex flex-col gap-4">
          {resposta.dados.map((d) => {
            const ocultada = d.resumoAlvo?.ocultada === true;
            return (
              <li key={d.id}>
                <Secao titulo={`${ALVOS_DENUNCIA[d.alvo]} · ${MOTIVOS_DENUNCIA[d.motivo]}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Selo cor={COR[d.status]}>{STATUS_DENUNCIA[d.status]}</Selo>
                    <Selo cor={d.totalDenunciasAbertasDoAlvo > 1 ? 'vermelho' : 'cinza'}>
                      {d.totalDenunciasAbertasDoAlvo} {d.totalDenunciasAbertasDoAlvo === 1 ? 'denúncia aberta' : 'denúncias abertas'} para este alvo
                    </Selo>
                  </div>
                  <Dados itens={[['Enviada em', formatarData(d.criadoEm)], ['Descrição do denunciante', d.descricao ?? '—'], ...resumo(d), ...(d.decisao ? ([['Decisão', d.decisao]] as Array<[string, string]>) : [])]} />
                  {d.status === 'ABERTA' ? <FormDecisao denunciaId={d.id} alvo={d.alvo} /> : null}
                  {d.status === 'PROCEDENTE' && ocultada && d.alvo !== 'PERFIL_FORNECEDOR' ? (
                    <AcaoConfirmada
                      acao={restaurarModeracao.bind(null, d.alvo === 'AVALIACAO' ? 'avaliacoes' : 'mensagens', d.alvoId)}
                      rotulo="Restaurar conteúdo"
                      confirmacao="Restaurar este conteúdo? Ele volta a aparecer para os usuários."
                    />
                  ) : null}
                </Secao>
              </li>
            );
          })}
        </ul>
      )}
      <Paginacao base="/admin/denuncias" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ status, alvo }} />
      <p className="text-sm"><Link href="/painel" className="text-combina-primary-dark underline">← Painel</Link></p>
    </Pagina>
  );
}
