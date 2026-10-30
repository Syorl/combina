import Link from 'next/link';
import { Cabecalho, MENUS, Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, classeLink } from '@/components/ui/blocos';
import { aceitarConvite, recusarConvite } from '@/features/equipe/actions';
import { chamarApi } from '@/lib/api';
import { formatarData } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { ConvitePendente, EventoDaEquipe, ResumoAdmin } from '@/types/dominio';

const ROTULOS = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor', ADMIN: 'Administrador' } as const;

export default async function Painel() {
  const usuario = await exigirUsuario();
  const organizador = usuario.perfil === 'ORGANIZADOR';
  // Falha nestas listas não deve derrubar o painel.
  const [convites, daEquipe] = organizador
    ? await Promise.all([chamarApi<ConvitePendente[]>('/convites'), chamarApi<EventoDaEquipe[]>('/eventos/equipe')])
    : [null, null];
  const resumoAdmin = usuario.perfil === 'ADMIN' ? await chamarApi<ResumoAdmin>('/admin/resumo') : null;
  const resumo = resumoAdmin?.ok ? resumoAdmin.dados : null;
  const listaConvites = convites?.ok ? (convites.dados ?? []) : [];
  const listaEquipe = daEquipe?.ok ? (daEquipe.dados ?? []) : [];

  return (
    <>
      <Cabecalho usuario={usuario} />
      <Pagina titulo="Painel">
        {listaConvites.length > 0 ? (
          <section aria-label="Convites pendentes" className="flex flex-col gap-3 rounded-lg border-2 border-indigo-300 bg-indigo-50 p-4">
            <h2 className="text-lg font-semibold text-indigo-950">Convites para equipes ({listaConvites.length})</h2>
            <ul className="flex flex-col gap-4">
              {listaConvites.map((c) => (
                <li key={c.id} className="flex flex-col gap-2">
                  <p className="text-sm">
                    <strong>{c.evento.organizador.nome}</strong> convidou você para a equipe do evento <strong>{c.evento.nome}</strong>{' '}
                    ({formatarData(c.evento.data, false)} · {c.evento.cidade}/{c.evento.uf}).
                  </p>
                  <div className="flex flex-wrap items-start gap-3">
                    <AcaoConfirmada acao={aceitarConvite.bind(null, c.id)} rotulo="Aceitar convite" />
                    <AcaoConfirmada acao={recusarConvite.bind(null, c.id)} rotulo="Recusar" perigo confirmacao="Recusar este convite?" />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {resumo ? (
          <Secao titulo="Resumo da plataforma">
            <Dados
              itens={[
                ['Organizadores', String(resumo.usuariosPorPerfil.ORGANIZADOR ?? 0)],
                ['Fornecedores', String(resumo.usuariosPorPerfil.FORNECEDOR ?? 0)],
                ['Fornecedores pendentes de aprovação', String(resumo.fornecedoresPorStatus.PENDENTE ?? 0)],
                ['Eventos ativos', String(resumo.eventosAtivos)],
                ['Contratações ativas', String(resumo.contratacoesAtivas)],
                ['Denúncias abertas', <Link key="d" href="/admin/denuncias" className={classeLink}>{resumo.denunciasAbertas}</Link>],
              ]}
            />
          </Secao>
        ) : null}

        <Secao titulo="Sua conta">
          <Dados itens={[['Nome', usuario.nome], ['E-mail', usuario.email], ['Perfil', ROTULOS[usuario.perfil]]]} />
        </Secao>

        {listaEquipe.length > 0 ? (
          <Secao titulo="Eventos da equipe">
            <ul className="flex flex-col gap-2">
              {listaEquipe.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <Link href={`/organizador/eventos/${e.id}/tarefas`} className={`${classeLink} font-medium`}>{e.nome}</Link>
                  <span className="text-slate-700">{formatarData(e.data, false)} · {e.cidade}/{e.uf} · organizador {e.organizador.nome}</span>
                </li>
              ))}
            </ul>
          </Secao>
        ) : null}

        <Secao titulo="Acessar">
          <ul className="flex flex-col gap-2">
            {MENUS[usuario.perfil].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={classeLink}>{item.rotulo}</Link>
              </li>
            ))}
            {usuario.perfil !== 'ADMIN' ? (
              <li><Link href="/denuncias" className={classeLink}>Minhas denúncias</Link></li>
            ) : null}
            <li><Link href="/conta/senha" className={classeLink}>Alterar senha</Link></li>
          </ul>
        </Secao>
      </Pagina>
    </>
  );
}
