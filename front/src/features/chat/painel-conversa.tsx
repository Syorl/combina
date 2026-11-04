'use client';

import { Dica } from '@/components/ui/dica';
import { Avatar } from '@/components/ui/avatar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Vazio } from '@/components/ui/blocos';
import type { MensagemChat, PaginaMensagens } from '@/types/dominio';
import { BotaoDenunciar } from '@/features/denuncias/botao-denunciar';
import { carregarMensagens, enviarMensagemHttp, marcarLidasHttp, obterTicketChat } from './actions';

type Papel = MensagemChat['autor'];
type Conexao = 'conectando' | 'conectado' | 'reconectando';
type Ack = { ok: boolean; erro?: string; podeEscrever?: boolean; mensagem?: MensagemChat };

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const ROTULO: Record<Papel, string> = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor' };

const hora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));

/** Junta sem duplicar (mensagem pode chegar por socket, por HTTP e pelo recarregamento) e ordena por data. */
function mesclar(atuais: MensagemChat[], novas: MensagemChat[]): MensagemChat[] {
  const porId = new Map(atuais.map((m) => [m.id, m]));
  for (const m of novas) porId.set(m.id, { ...porId.get(m.id), ...m });
  return [...porId.values()].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
}

interface Props {
  solicitacaoId: string;
  papel: Papel;
  inicial: PaginaMensagens;
}

export function PainelConversa({ solicitacaoId, papel, inicial }: Props) {
  const [mensagens, setMensagens] = useState<MensagemChat[]>(inicial.dados);
  const [cursor, setCursor] = useState<string | null>(inicial.proximoCursor);
  const [podeEscrever, setPodeEscrever] = useState(inicial.podeEscrever);
  const [conexao, setConexao] = useState<Conexao>('conectando');
  const [novas, setNovas] = useState<Set<string>>(
    () => new Set(inicial.dados.filter((m) => m.autor !== papel && !m.lidaEm).map((m) => m.id)),
  );
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [carregandoAnteriores, setCarregandoAnteriores] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const noFimRef = useRef(true);
  const pendenteLeituraRef = useRef(novas.size > 0);

  const marcarLidas = useCallback(() => {
    pendenteLeituraRef.current = false;
    const socket = socketRef.current;
    if (socket?.connected) socket.emit('conversa:lidas', { solicitacaoId });
    else void marcarLidasHttp(solicitacaoId);
  }, [solicitacaoId]);

  const visivel = () => document.visibilityState === 'visible';

  useEffect(() => {
    let encerrado = false;
    let socket: Socket | null = null;

    async function iniciar() {
      const primeiro = await obterTicketChat();
      if (encerrado || !primeiro.ok) {
        if (!encerrado) setConexao('reconectando');
        return;
      }
      let ticketInicial: string | null = primeiro.ticket;
      socket = io(primeiro.url || undefined, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10_000,
        // Cada (re)conexão precisa de um ticket novo: o anterior é de uso único.
        auth: (entregar) => {
          if (ticketInicial) {
            const t = ticketInicial;
            ticketInicial = null;
            entregar({ ticket: t });
            return;
          }
          void obterTicketChat().then((r) => entregar(r.ok ? { ticket: r.ticket } : {}));
        },
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket?.emit('conversa:entrar', { solicitacaoId }, (ack: Ack) => {
          if (!ack?.ok) return;
          setConexao('conectado');
          if (ack.podeEscrever !== undefined) setPodeEscrever(ack.podeEscrever);
          // Recupera o que chegou enquanto estava desconectado.
          void carregarMensagens(solicitacaoId).then((pagina) => {
            if (!pagina || encerrado) return;
            setMensagens((atuais) => mesclar(atuais, pagina.dados));
            setPodeEscrever(pagina.podeEscrever);
            const chegaram = pagina.dados.filter((m) => m.autor !== papel && !m.lidaEm).map((m) => m.id);
            if (chegaram.length > 0) {
              setNovas((s) => new Set([...s, ...chegaram]));
              pendenteLeituraRef.current = true;
            }
            if (pendenteLeituraRef.current && visivel()) marcarLidas();
          });
        });
      });
      socket.on('disconnect', () => setConexao('reconectando'));
      socket.on('connect_error', () => setConexao('reconectando'));
      socket.on('mensagem:nova', (m: MensagemChat) => {
        if (m.solicitacaoId !== solicitacaoId) return;
        setMensagens((atuais) => mesclar(atuais, [m]));
        if (m.autor !== papel) {
          setNovas((s) => new Set(s).add(m.id));
          if (visivel()) marcarLidas();
          else pendenteLeituraRef.current = true;
        }
      });
      socket.on('mensagem:lidas', (l: { solicitacaoId: string; por: Papel }) => {
        if (l.solicitacaoId !== solicitacaoId || l.por === papel) return;
        const agora = new Date().toISOString();
        setMensagens((atuais) => atuais.map((m) => (m.autor === papel && !m.lidaEm ? { ...m, lidaEm: agora } : m)));
      });
    }

    void iniciar();
    if (pendenteLeituraRef.current && visivel()) marcarLidas();
    const aoVoltar = () => {
      if (visivel() && pendenteLeituraRef.current) marcarLidas();
    };
    document.addEventListener('visibilitychange', aoVoltar);

    return () => {
      encerrado = true;
      document.removeEventListener('visibilitychange', aoVoltar);
      socket?.disconnect();
      socketRef.current = null;
    };
  }, [solicitacaoId, papel, marcarLidas]);

  useEffect(() => {
    const el = listaRef.current;
    if (el && noFimRef.current) el.scrollTop = el.scrollHeight;
  }, [mensagens]);

  async function carregarAnteriores() {
    if (!cursor) return;
    setCarregandoAnteriores(true);
    const pagina = await carregarMensagens(solicitacaoId, cursor);
    setCarregandoAnteriores(false);
    if (!pagina) {
      setErro('Não foi possível carregar as mensagens anteriores.');
      return;
    }
    noFimRef.current = false;
    setMensagens((atuais) => mesclar(atuais, pagina.dados));
    setCursor(pagina.proximoCursor);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;
    setEnviando(true);
    setErro(null);
    const socket = socketRef.current;
    let resultado: Ack;
    if (socket?.connected) {
      resultado = await new Promise<Ack>((resolve) => {
        const limite = setTimeout(() => resolve({ ok: false, erro: 'Sem resposta do servidor. Tente de novo.' }), 8000);
        socket.emit('mensagem:enviar', { solicitacaoId, texto: conteudo }, (ack: Ack) => {
          clearTimeout(limite);
          resolve(ack);
        });
      });
    } else {
      resultado = await enviarMensagemHttp(solicitacaoId, conteudo);
    }
    setEnviando(false);
    if (resultado.ok && resultado.mensagem) {
      const enviada = resultado.mensagem;
      noFimRef.current = true;
      setMensagens((atuais) => mesclar(atuais, [enviada]));
      setTexto('');
    } else {
      setErro(resultado.erro ?? 'Não foi possível enviar a mensagem.');
    }
  }

  const totalNovas = novas.size;

  return (
    <div className="flex flex-col gap-3">
      <Dica id="chat" titulo="Converse sem sair do app">As mensagens chegam na hora. Combine detalhes aqui; o pagamento e o contrato continuam protegidos pelo Combina.</Dica>
      <p className="text-sm text-combina-text-muted" role="status">
        {conexao === 'conectado' ? 'Conectado: as mensagens chegam na hora.' : conexao === 'conectando' ? 'Conectando...' : 'Reconectando... você ainda pode enviar mensagens.'}
        {totalNovas > 0 ? <span className="ml-2 font-medium text-combina-primary-dark">{totalNovas} {totalNovas === 1 ? 'mensagem nova' : 'mensagens novas'}</span> : null}
      </p>

      {cursor ? (
        <button
          type="button"
          onClick={carregarAnteriores}
          disabled={carregandoAnteriores}
          className={`self-start text-sm text-combina-primary-dark underline disabled:opacity-60 ${foco}`}
        >
          {carregandoAnteriores ? 'Carregando...' : 'Carregar mensagens anteriores'}
        </button>
      ) : null}

      <div
        ref={listaRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          noFimRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Mensagens da conversa"
        tabIndex={0}
        className={`flex max-h-96 flex-col gap-2 overflow-y-auto rounded-xl border border-combina-border-base bg-combina-background p-3 ${foco}`}
      >
        {mensagens.length === 0 ? (
          <Vazio icone="mensagem">Nenhuma mensagem ainda. Comece a conversa abaixo.</Vazio>
        ) : (
          mensagens.map((m) => {
            const minha = m.autor === papel;
            const quem = inicial.participantes?.[m.autor];
            return (
              <div key={m.id} className={`flex max-w-[92%] items-end gap-2 ${minha ? 'flex-row-reverse self-end' : 'self-start'}`}>
              {quem ? <Avatar nome={quem.nome} fotoUrl={quem.fotoUrl} tamanho="size-8" /> : null}
              <div className={`flex min-w-0 flex-col gap-1 rounded-2xl px-3 py-2 ${minha ? 'bg-combina-primary-light' : 'bg-white border border-combina-border-base'}`}>
                <p className="text-xs font-medium text-combina-text-muted">
                  {minha ? 'Você' : ROTULO[m.autor]} · {hora(m.criadoEm)}
                  {!minha && novas.has(m.id) ? <span className="ml-2 rounded-full bg-combina-primary px-2 py-0.5 text-white">Nova</span> : null}
                </p>
                {m.texto === null || m.ocultada ? (
                  <p className="text-sm italic text-combina-text-muted">Mensagem removida pela moderação.</p>
                ) : (
                  <p className="whitespace-pre-wrap break-words text-sm text-combina-dark">{m.texto}</p>
                )}
                {!minha && m.texto !== null && !m.ocultada ? <BotaoDenunciar alvo="MENSAGEM" alvoId={m.id} rotulo="Denunciar mensagem" /> : null}
                {minha ? <p className="text-right text-xs text-combina-text-muted">{m.lidaEm ? 'Lida' : 'Enviada'}</p> : null}
              </div>
              </div>
            );
          })
        )}
      </div>

      {podeEscrever ? (
        <form onSubmit={enviar} className="flex flex-col gap-2">
          <label htmlFor={`msg-${solicitacaoId}`} className="text-sm font-semibold text-combina-dark">Nova mensagem</label>
          <textarea
            id={`msg-${solicitacaoId}`}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            maxLength={2000}
            rows={3}
            className={`rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base ${foco}`}
          />
          <p className="text-xs text-combina-text-muted">Enter envia; Shift+Enter quebra a linha. {texto.length}/2000</p>
          {erro ? <p role="alert" className="rounded-xl border border-combina-danger-text/40 bg-combina-danger-bg px-3 py-2 text-sm text-combina-danger-text">{erro}</p> : null}
          <div>
            <button
              type="submit"
              disabled={enviando || texto.trim().length === 0}
              className={`rounded-xl bg-combina-primary px-4 py-2 font-medium text-white hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}
            >
              {enviando ? 'Enviando...' : 'Enviar'}
            </button>
          </div>
        </form>
      ) : (
        <p className="rounded-xl border border-combina-border-base bg-combina-background p-3 text-sm">Conversa encerrada: o evento foi cancelado. Você ainda pode ler o histórico.</p>
      )}
    </div>
  );
}
