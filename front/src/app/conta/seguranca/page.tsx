import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Icone } from '@/components/ui/icones';
import { Secao, Selo, Vazio, classeBotaoSecundario } from '@/components/ui/blocos';
import { FormTrocarEmail } from '@/features/conta/form-email';
import { encerrarOutrasSessoes, encerrarSessaoConta, trocarEmail } from '@/features/conta/seguranca-actions';
import { formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario } from '@/lib/servidor';

export const metadata = { title: 'Segurança' };

interface Sessao {
  id: string;
  dispositivo: string;
  ipMascarado: string | null;
  criadoEm: string;
  ultimaAtividadeEm: string;
  revogadaEm: string | null;
  atual: boolean;
  ativa: boolean;
}
interface Acesso {
  id: string;
  acao: string;
  criadoEm: string;
  ipMascarado: string | null;
}

const ROTULO_ACESSO: Record<string, string> = {
  LOGIN_OK: 'Entrada na conta',
  LOGIN_FALHA: 'Tentativa de entrada que falhou',
  SENHA_ALTERADA: 'Senha alterada',
  EMAIL_ALTERADO: 'E-mail alterado',
  SESSAO_ENCERRADA: 'Sessão encerrada',
};

/** “agora”, “há 5 min”, “há 3 h”, “há 2 dias”: a última atividade do aparelho em linguagem corrida. */
function haQuanto(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 2) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.round(min / 60)} h`;
  return `há ${Math.round(min / 1440)} ${Math.round(min / 1440) === 1 ? 'dia' : 'dias'}`;
}

export default async function Seguranca() {
  const usuario = await exigirUsuario();
  const [sessoes, acessos] = await Promise.all([buscar<Sessao[]>('/conta/sessoes'), buscar<Acesso[]>('/conta/acessos')]);
  const ativas = sessoes.filter((s) => s.ativa);
  const outrasAtivas = ativas.filter((s) => !s.atual).length;

  return (
    <Pagina titulo="Segurança">
      <Secao titulo="Senha">
        <p className="text-sm">Ao trocar a senha, as outras sessões abertas são encerradas.</p>
        <Link href="/conta/senha" className={`${classeBotaoSecundario} self-start`}>Alterar senha</Link>
      </Secao>

      <Secao titulo="E-mail de acesso">
        <FormTrocarEmail acao={trocarEmail} atual={usuario.email} />
      </Secao>

      <Secao id="dispositivos" titulo={`Dispositivos conectados (${ativas.length})`}>
        <p className="text-sm text-combina-text-muted">Aparelhos e navegadores com a sua conta aberta. Se algum não for seu, encerre e troque a senha.</p>
        <ul className="flex flex-col gap-2">
          {ativas.map((s) => (
            <li key={s.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm ${s.atual ? 'border-[1.5px] border-combina-success-text/40 bg-combina-success-bg' : 'bg-combina-background'}`}>
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-combina-surface-2 text-combina-dark">
                  <Icone nome="aparelho" tamanho={20} />
                </span>
                <span className="min-w-0">
                  <strong>{s.dispositivo}</strong> {s.atual ? <Selo cor="verde">este aparelho</Selo> : null}
                  <br />
                  <span className="text-xs text-combina-text-muted">
                    Última atividade {haQuanto(s.ultimaAtividadeEm)} · {s.ipMascarado ? `IP ${s.ipMascarado} · ` : ''}entrou em {formatarData(s.criadoEm)}
                  </span>
                </span>
              </span>
              {s.atual ? null : (
                <AcaoConfirmada acao={encerrarSessaoConta.bind(null, s.id)} rotulo="Encerrar" perigo confirmacao={`Encerrar a sessão em ${s.dispositivo}? Quem estiver usando esse aparelho precisará entrar de novo.`} />
              )}
            </li>
          ))}
        </ul>
        {outrasAtivas > 0 ? (
          <AcaoConfirmada acao={encerrarOutrasSessoes} rotulo="Encerrar todas as outras sessões" perigo confirmacao={`Encerrar as outras ${outrasAtivas} ${outrasAtivas === 1 ? 'sessão' : 'sessões'}? Só este aparelho continua com a conta aberta.`} />
        ) : null}
      </Secao>

      <Secao titulo="Acessos recentes">
        {acessos.length === 0 ? (
          <Vazio icone="lista">Nenhum acesso registrado ainda.</Vazio>
        ) : (
          <ul className="flex flex-col gap-1">
            {acessos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-combina-border-light py-2 text-sm">
                <span className="font-semibold">{ROTULO_ACESSO[a.acao] ?? a.acao}</span>
                <span className="text-xs text-combina-text-muted">{formatarData(a.criadoEm)}{a.ipMascarado ? ` · IP ${a.ipMascarado}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </Pagina>
  );
}
