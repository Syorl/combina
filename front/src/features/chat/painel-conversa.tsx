'use client';

import { Icone } from '@/components/ui/icones';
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

const chaveDia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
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

  // "Hoje" e "Ontem" calculados uma vez, ao montar (a renderização fica pura).
  const [diasRef] = useState<[string, string]>(() => {
    const agora = new Date();
    return [chaveDia(agora.toISOString()), chaveDia(new Date(agora.getTime() - 86_400_000).toISOString())];
  });
  const totalNovas = novas.size;
  const rotuloDia = (iso: string) => {
    const k = chaveDia(iso);
    if (k === diasRef[0]) return 'Hoje';
    if (k === diasRef[1]) return 'Ontem';
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' }).format(new Date(iso));
  };

  return (
    <div className="flex flex-col gap-3">
      <Dica id="chat" titulo="Converse sem sair do app">As mensagens chegam na hora. Combine detalhes aqui; o pagamento e o contrato continuam protegidos pelo Combina.</Dica>
      <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-combina-text-muted" role="status">
        <span aria-hidden="true" className={`size-2 rounded-full ${conexao === 'conectado' ? 'bg-combina-success-text' : 'bg-combina-warning-text'}`} />
        {conexao === 'conectado' ? 'Ao vivo: as mensagens chegam na hora.' : conexao === 'conectando' ? 'Conectando...' : 'Reconectando... você ainda pode enviar mensagens.'}
        {totalNovas > 0 ? <span className="rounded-full bg-combina-primary px-2 py-0.5 text-white">{totalNovas} {totalNovas === 1 ? 'nova' : 'novas'}</span> : null}
      </p>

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
        className={`flex max-h-[62vh] min-h-64 flex-col overflow-y-auto rounded-[20px] bg-combina-background p-3 md:p-4 ${foco}`}
      >
        {cursor ? (
          <button
            type="button"
            onClick={carregarAnteriores}
            disabled={carregandoAnteriores}
            className={`sem-pilula mb-2 inline-flex min-h-9 items-center self-center rounded-full bg-combina-surface px-4 text-xs font-bold text-combina-text-subtle shadow-card disabled:opacity-60 ${foco}`}
          >
            {carregandoAnteriores ? 'Carregando...' : 'Ver mensagens anteriores'}
          </button>
        ) : null}
        {mensagens.length === 0 ? (
          <div className="my-auto">
            <Vazio icone="mensagem">Nenhuma mensagem ainda. Mande um oi e combine os detalhes por aqui.</Vazio>
          </div>
        ) : (
          mensagens.map((m, idx) => {
            const minha = m.autor === papel;
            const quem = inicial.participantes?.[m.autor];
            const anterior = mensagens[idx - 1];
            const proxima = mensagens[idx + 1];
            const novoDia = !anterior || chaveDia(anterior.criadoEm) !== chaveDia(m.criadoEm);
            const inicioGrupo = novoDia || anterior.autor !== m.autor;
            const fimGrupo = !proxima || proxima.autor !== m.autor || chaveDia(proxima.criadoEm) !== chaveDia(m.criadoEm);
            const removida = m.texto === null || m.ocultada;
            return (
              <div key={m.id} className="flex flex-col">
                {novoDia ? (
                  <p className="my-3 self-center rounded-full bg-combina-surface px-3 py-1 text-xs font-bold text-combina-text-muted shadow-card">{rotuloDia(m.criadoEm)}</p>
                ) : null}
                <div className={`flex max-w-[88%] items-end gap-2 md:max-w-[75%] ${minha ? 'flex-row-reverse self-end' : 'self-start'} ${inicioGrupo ? 'mt-2' : 'mt-0.5'}`}>
                  <span className="w-8 shrink-0">{fimGrupo && quem ? <Avatar nome={quem.nome} fotoUrl={quem.fotoUrl} tamanho="size-8" /> : null}</span>
                  <div className="flex min-w-0 flex-col gap-1">
                    {inicioGrupo && !minha ? <p className="px-1 text-xs font-bold text-combina-text-muted">{quem?.nome ?? ROTULO[m.autor]}</p> : null}
                    <div
                      className={`flex min-w-0 flex-col gap-1 px-3.5 py-2 ${minha ? 'rounded-[18px] bg-combina-primary text-white' : 'rounded-[18px] bg-combina-surface text-combina-dark shadow-card'} ${fimGrupo ? (minha ? 'rounded-br-md' : 'rounded-bl-md') : ''}`}
                    >
                      {removida ? (
                        <p className={`text-sm italic ${minha ? 'text-white/90' : 'text-combina-text-muted'}`}>Mensagem removida pela moderação.</p>
                      ) : (
                        <p className="whitespace-pre-wrap break-words text-[15px] leading-[21px]">{m.texto}</p>
                      )}
                      <p className={`flex items-center justify-end gap-1 text-[11px] font-semibold ${minha ? 'text-white/90' : 'text-combina-text-muted'}`}>
                        {!minha && novas.has(m.id) ? <span className="mr-auto rounded-full bg-combina-primary px-1.5 py-px text-[10px] text-white">Nova</span> : null}
                        <time dateTime={m.criadoEm}>{hora(m.criadoEm)}</time>
                        {minha ? (
                          <>
                            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M1 6.5 4 9.5 10 2.5" />
                              {m.lidaEm ? <path d="M6.5 9.5 7 9.8 14 2.5" /> : null}
                            </svg>
                            <span className="sr-only">{m.lidaEm ? 'Lida' : 'Enviada'}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    {!minha && !removida && fimGrupo ? (
                      <div className="px-1 text-xs"><BotaoDenunciar alvo="MENSAGEM" alvoId={m.id} rotulo="Denunciar mensagem" /></div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {podeEscrever ? (
        <form onSubmit={enviar} className="flex flex-col gap-1.5">
          <label htmlFor={`msg-${solicitacaoId}`} className="sr-only">Nova mensagem</label>
          <div className="flex items-end gap-2 rounded-[26px] border-[1.5px] border-combina-border-focus bg-combina-surface p-1.5 pl-4 focus-within:border-combina-primary">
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
              rows={1}
              placeholder="Escreva uma mensagem"
              aria-describedby={`dica-${solicitacaoId}`}
              className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-6 text-combina-dark outline-none [field-sizing:content] placeholder:text-combina-text-muted"
            />
            <button
              type="submit"
              disabled={enviando || texto.trim().length === 0}
              aria-label={enviando ? 'Enviando' : 'Enviar mensagem'}
              className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-combina-primary text-white transition-colors hover:bg-combina-primary-hover disabled:opacity-50 ${foco}`}
            >
              {enviando ? <span className="spinner block size-4 rounded-full border-2 border-white/40 border-t-white" /> : <Icone nome="seta" tamanho={18} />}
            </button>
          </div>
          <p id={`dica-${solicitacaoId}`} className="px-3 text-xs text-combina-text-muted">Enter envia; Shift+Enter quebra a linha. {texto.length > 1500 ? `${texto.length}/2000` : ''}</p>
          {erro ? <p role="alert" className="rounded-xl border border-combina-danger-text/40 bg-combina-danger-bg px-3 py-2 text-sm text-combina-danger-text">{erro}</p> : null}
        </form>
      ) : (
        <p className="rounded-xl border border-combina-border-base bg-combina-background p-3 text-sm">Conversa encerrada: o evento foi cancelado. Você ainda pode ler o histórico.</p>
      )}
    </div>
  );
}
