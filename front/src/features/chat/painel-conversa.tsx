'use client';

import { Icone } from '@/components/ui/icones';
import { Dica } from '@/components/ui/dica';
import { Avatar } from '@/components/ui/avatar';
import { BotaoArquivo } from '@/components/ui/campo-arquivo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Vazio } from '@/components/ui/blocos';
import type { MensagemChat, PaginaMensagens, RespostaRapida } from '@/types/dominio';
import { BotaoDenunciar } from '@/features/denuncias/botao-denunciar';
import { carregarMensagens, enviarMensagemHttp, marcarLidasHttp, obterTicketChat } from './actions';
import { GradeAnexos } from './grade-anexos';
import { PreviaEnvio, type ItemAnexoPendente } from './previa-envio';
import { enviarMensagemComAnexos } from './envio-anexos';
import { MAX_ANEXOS, validarArquivo } from './util-anexos';
import { FolhaRespostasRapidas } from './folha-respostas-rapidas';
import { listarRespostasRapidas } from '@/features/fornecedores/respostas-e-modelos';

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
  const [arquivos, setArquivos] = useState<ItemAnexoPendente[]>([]);
  const [progressoEnvio, setProgressoEnvio] = useState<number | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [respostasRapidas, setRespostasRapidas] = useState<RespostaRapida[]>([]);
  const [folhaRespostasAberta, setFolhaRespostasAberta] = useState(false);
  const [filtroRespostas, setFiltroRespostas] = useState('');

  const recarregarRespostas = useCallback(async () => {
    if (papel !== 'FORNECEDOR') return;
    try {
      const dados = await listarRespostasRapidas(solicitacaoId);
      setRespostasRapidas(dados);
    } catch {
      // Falha silenciosa de carregamento prévio
    }
  }, [papel, solicitacaoId]);

  useEffect(() => {
    if (papel === 'FORNECEDOR') {
      void recarregarRespostas(); // eslint-disable-line react-hooks/set-state-in-effect -- carrega respostas rápidas ao montar
    }
  }, [papel, recarregarRespostas]);

  const socketRef = useRef<Socket | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const noFimRef = useRef(true);
  const pendenteLeituraRef = useRef(novas.size > 0);
  const contadorArrasto = useRef(0);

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

  // Limpeza de URLs de objetos ao desmontar
  useEffect(() => {
    return () => {
      arquivos.forEach((a) => {
        if (a.previaUrl) URL.revokeObjectURL(a.previaUrl);
      });
    };
  }, [arquivos]);

  function adicionarArquivos(lista: File[]) {
    if (lista.length === 0) return;
    setErro(null);

    const disponiveis = MAX_ANEXOS - arquivos.length;
    if (disponiveis <= 0) {
      setErro(`Limite de no máximo ${MAX_ANEXOS} arquivos por mensagem atingido.`);
      return;
    }

    if (lista.length > disponiveis) {
      setErro(`Você pode anexar mais ${disponiveis} ${disponiveis === 1 ? 'arquivo' : 'arquivos'} (limite de ${MAX_ANEXOS}).`);
    }

    const paraAdicionar = lista.slice(0, disponiveis);
    const novosItens: ItemAnexoPendente[] = [];

    for (const f of paraAdicionar) {
      const validacao = validarArquivo(f);
      if (!validacao.ok) {
        setErro(validacao.erro);
        return;
      }
      novosItens.push({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`,
        arquivo: f,
        tipo: validacao.tipo,
        previaUrl: validacao.tipo === 'IMAGEM' ? URL.createObjectURL(f) : undefined,
      });
    }

    if (novosItens.length > 0) {
      setArquivos((atuais) => [...atuais, ...novosItens]);
    }
  }

  function aoSelecionarArquivos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (files && files.length > 0) {
      adicionarArquivos(Array.from(files));
    }
    // Reseta o input para permitir selecionar o mesmo arquivo novamente
    e.target.value = '';
  }

  function aoRemoverArquivo(id: string) {
    setArquivos((atuais) => {
      const item = atuais.find((a) => a.id === id);
      if (item?.previaUrl) URL.revokeObjectURL(item.previaUrl);
      return atuais.filter((a) => a.id !== id);
    });
  }

  function aoArrastarEntrar(e: React.DragEvent) {
    e.preventDefault();
    contadorArrasto.current += 1;
    if (!podeEscrever || enviando) return;
    if (e.dataTransfer.types.includes('Files')) {
      setArrastando(true);
    }
  }

  function aoArrastarSobre(e: React.DragEvent) {
    e.preventDefault();
    if (!podeEscrever || enviando) return;
    if (!arrastando && e.dataTransfer.types.includes('Files')) {
      setArrastando(true);
    }
  }

  function aoArrastarSair(e: React.DragEvent) {
    e.preventDefault();
    contadorArrasto.current -= 1;
    if (contadorArrasto.current <= 0) {
      contadorArrasto.current = 0;
      setArrastando(false);
    }
  }

  function aoSoltarArquivos(e: React.DragEvent) {
    e.preventDefault();
    contadorArrasto.current = 0;
    setArrastando(false);
    if (!podeEscrever || enviando) return;
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      adicionarArquivos(Array.from(files));
    }
  }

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
    if ((!conteudo && arquivos.length === 0) || enviando) return;

    setEnviando(true);
    setErro(null);

    // Envio com arquivos anexos via rota BFF (com relatório de progresso)
    if (arquivos.length > 0) {
      setProgressoEnvio(0);
      const resultado = await enviarMensagemComAnexos(
        solicitacaoId,
        conteudo,
        arquivos.map((a) => a.arquivo),
        (pct) => setProgressoEnvio(pct),
      );
      setEnviando(false);
      setProgressoEnvio(null);

      if (resultado.ok && resultado.mensagem) {
        const enviada = resultado.mensagem;
        noFimRef.current = true;
        setMensagens((atuais) => mesclar(atuais, [enviada]));
        setTexto('');
        arquivos.forEach((a) => {
          if (a.previaUrl) URL.revokeObjectURL(a.previaUrl);
        });
        setArquivos([]);
      } else {
        setErro(resultado.erro ?? 'Não foi possível enviar a mensagem com anexos.');
      }
      return;
    }

    // Envio exclusivamente de texto via socket (ou HTTP fallback)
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
    <div
      onDragEnter={aoArrastarEntrar}
      onDragOver={aoArrastarSobre}
      onDragLeave={aoArrastarSair}
      onDrop={aoSoltarArquivos}
      className="relative flex flex-col gap-3"
    >
      {arrastando && podeEscrever ? (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[24px] border-2 border-dashed border-combina-primary bg-combina-surface/90 p-4 text-center backdrop-blur-xs shadow-dropdown">
          <span className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-combina-primary text-combina-on-primary shadow-card">
            <Icone nome="clipe" tamanho={24} />
          </span>
          <p className="text-base font-bold text-combina-dark">Solte até 4 fotos ou PDFs aqui</p>
          <p className="mt-0.5 text-xs text-combina-text-muted">Fotos até 8 MB e PDFs até 10 MB</p>
        </div>
      ) : null}

      <Dica id="chat" titulo="Converse sem sair do app">As mensagens chegam na hora. Combine detalhes aqui; o pagamento e o contrato continuam protegidos pelo Combina.</Dica>
      <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-combina-text-muted" role="status">
        <span aria-hidden="true" className={`size-2 rounded-full ${conexao === 'conectado' ? 'bg-combina-success-text' : 'bg-combina-warning-text'}`} />
        {conexao === 'conectado' ? 'Ao vivo: as mensagens chegam na hora.' : conexao === 'conectando' ? 'Conectando...' : 'Reconectando... você ainda pode enviar mensagens.'}
        {totalNovas > 0 ? <span className="rounded-full bg-combina-primary px-2 py-0.5 text-combina-on-primary">{totalNovas} {totalNovas === 1 ? 'nova' : 'novas'}</span> : null}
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
            const removida = m.texto === null && (!m.anexos || m.anexos.length === 0) ? false : (m.ocultada ?? false);
            const moderadaOculta = m.ocultada || (m.texto === null && (!m.anexos || m.anexos.length === 0));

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
                      className={`flex min-w-0 flex-col gap-1.5 px-3.5 py-2.5 ${minha ? 'rounded-[18px] bg-combina-primary text-combina-on-primary' : 'rounded-[18px] bg-combina-surface text-combina-dark shadow-card'} ${fimGrupo ? (minha ? 'rounded-br-md' : 'rounded-bl-md') : ''}`}
                    >
                      {moderadaOculta ? (
                        <p className={`text-sm italic ${minha ? 'text-white/90' : 'text-combina-text-muted'}`}>Mensagem removida pela moderação.</p>
                      ) : (
                        <>
                          {m.anexos && m.anexos.length > 0 ? (
                            <GradeAnexos
                              solicitacaoId={solicitacaoId}
                              anexos={m.anexos}
                              minha={minha}
                            />
                          ) : null}
                          {m.texto ? (
                            <p className="whitespace-pre-wrap break-words text-[15px] leading-[21px]">{m.texto}</p>
                          ) : null}
                        </>
                      )}
                      <p className={`flex items-center justify-end gap-1 text-[11px] font-semibold ${minha ? 'text-white/90' : 'text-combina-text-muted'}`}>
                        {!minha && novas.has(m.id) ? <span className="mr-auto rounded-full bg-combina-primary px-1.5 py-px text-[10px] text-combina-on-primary">Nova</span> : null}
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
        <form onSubmit={enviar} className="flex flex-col gap-2">
          <PreviaEnvio
            itens={arquivos}
            aoRemover={aoRemoverArquivo}
            progresso={progressoEnvio}
            desabilitado={enviando}
          />
          <label htmlFor={`msg-${solicitacaoId}`} className="sr-only">Nova mensagem</label>
          <div className="flex items-end gap-1.5 rounded-[26px] border-[1.5px] border-combina-border-focus bg-combina-surface p-1.5 pl-2 focus-within:border-combina-primary">
            <BotaoArquivo
              id={`anexo-${solicitacaoId}`}
              variante="fantasma"
              icone={<Icone nome="clipe" tamanho={20} className="text-combina-text-muted transition-colors hover:text-combina-primary" />}
              rotulo={<span className="sr-only">Anexar fotos ou PDF (até 4)</span>}
              title="Anexar fotos ou PDF (até 4)"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              disabled={enviando || arquivos.length >= MAX_ANEXOS}
              onChange={aoSelecionarArquivos}
              className="!size-11 !min-h-11 shrink-0 !rounded-full !border-0 !p-0"
            />
            {papel === 'FORNECEDOR' ? (
              <button
                type="button"
                onClick={() => {
                  setFiltroRespostas('');
                  setFolhaRespostasAberta(true);
                }}
                title="Respostas rápidas (digite / ou clique no ⚡)"
                aria-label="Respostas rápidas"
                className="!size-11 !min-h-11 shrink-0 flex items-center justify-center rounded-full text-combina-text-muted transition-colors hover:text-combina-primary hover:bg-combina-background"
              >
                <span className="text-lg leading-none" aria-hidden="true">⚡</span>
              </button>
            ) : null}
            <textarea
              id={`msg-${solicitacaoId}`}
              value={texto}
              onChange={(e) => {
                const val = e.target.value;
                setTexto(val);
                if (papel === 'FORNECEDOR' && val.startsWith('/')) {
                  setFiltroRespostas(val.slice(1));
                  setFolhaRespostasAberta(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={2000}
              rows={1}
              placeholder={arquivos.length > 0 ? 'Adicione uma legenda (opcional)...' : 'Escreva uma mensagem'}
              aria-describedby={`dica-${solicitacaoId}`}
              className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-6 text-combina-dark outline-none [field-sizing:content] placeholder:text-combina-text-muted"
            />
            <button
              type="submit"
              disabled={enviando || (texto.trim().length === 0 && arquivos.length === 0)}
              aria-label={enviando ? 'Enviando' : 'Enviar mensagem'}
              className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-combina-primary text-combina-on-primary transition-colors hover:bg-combina-primary-hover disabled:opacity-50 ${foco}`}
            >
              {enviando ? <span className="spinner block size-4 rounded-full border-2 border-white/40 border-t-white" /> : <Icone nome="seta" tamanho={18} />}
            </button>
          </div>
          <p id={`dica-${solicitacaoId}`} className="px-3 text-xs text-combina-text-muted">
            Enter envia; Shift+Enter quebra a linha. Botão de clipe ou arraste para anexar até 4 arquivos. {texto.length > 1500 ? `${texto.length}/2000` : ''}
          </p>
          {erro ? <p role="alert" className="rounded-xl border border-combina-danger-text/40 bg-combina-danger-bg px-3 py-2 text-sm text-combina-danger-text">{erro}</p> : null}
        </form>
      ) : (
        <p className="rounded-xl border border-combina-border-base bg-combina-background p-3 text-sm">Conversa encerrada: o evento foi cancelado. Você ainda pode ler o histórico.</p>
      )}

      {papel === 'FORNECEDOR' ? (
        <FolhaRespostasRapidas
          aberta={folhaRespostasAberta}
          aoFechar={() => {
            setFolhaRespostasAberta(false);
            if (texto === '/') {
              setTexto('');
            }
          }}
          aoSelecionar={(textoEscolhido) => {
            setTexto(textoEscolhido);
            setFolhaRespostasAberta(false);
          }}
          respostas={respostasRapidas}
          termoInicial={filtroRespostas}
          aoAtualizar={recarregarRespostas}
        />
      ) : null}
    </div>
  );
}
