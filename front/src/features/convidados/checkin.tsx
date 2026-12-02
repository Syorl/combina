'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Selo } from '@/components/ui/blocos';
import { classeCampo } from '@/components/ui/campos';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import type { Convidado } from '@/types/dominio';
import { desfazerCheckin, fazerCheckin, type ResultadoCheckin } from './actions';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

type ItemCheckin = Pick<Convidado, 'id' | 'nome' | 'grupo' | 'resposta' | 'acompanhantes' | 'checkinEm'>;

interface DetectorDeCodigo {
  detect(fonte: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}
type ConstrutorDetector = new (opcoes: { formats: string[] }) => DetectorDeCodigo;

const ROTULO: Record<Convidado['resposta'], [string, 'verde' | 'amarelo' | 'cinza' | 'vermelho']> = {
  CONFIRMADO: ['Confirmado', 'verde'],
  TALVEZ: ['Talvez', 'amarelo'],
  PENDENTE: ['Sem resposta', 'cinza'],
  RECUSADO: ['Recusou', 'vermelho'],
};

/** Normaliza para buscar sem acento e sem diferenciar maiúsculas. */
const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Lê o token do link do convite (`/convite/<codigo>?t=<token>`) contido no QR. */
function tokenDoQr(valor: string): string | null {
  try {
    const url = new URL(valor);
    if (!url.pathname.startsWith('/convite/')) return null;
    const t = url.searchParams.get('t');
    return t && /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null;
  } catch {
    return null;
  }
}

const hora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', timeStyle: 'short' }).format(new Date(iso));

/** Atualiza a página de tempos em tempos (lista ao vivo) enquanto a aba estiver visível. */
export function AtualizarAoVivo({ segundos = 10 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, segundos * 1000);
    return () => clearInterval(id);
  }, [router, segundos]);
  return null;
}

export function PainelCheckin({ eventoId, convidados, diaDoEvento }: { eventoId: string; convidados: ItemCheckin[]; diaDoEvento: boolean }) {
  const [busca, setBusca] = useState('');
  const [ultimo, setUltimo] = useState<ResultadoCheckin | null>(null);
  const [pendente, iniciar] = useTransition();

  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    const lista = termo ? convidados.filter((c) => normalizar(c.nome).includes(termo)) : convidados;
    // Quem ainda não chegou primeiro; depois quem chegou, do mais recente ao mais antigo.
    return [...lista].sort((a, b) => {
      if (!a.checkinEm !== !b.checkinEm) return a.checkinEm ? 1 : -1;
      if (a.checkinEm && b.checkinEm) return b.checkinEm.localeCompare(a.checkinEm);
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  }, [busca, convidados]);

  const registrar = (alvo: { token?: string; convidadoId?: string }) =>
    iniciar(async () => {
      const r = await fazerCheckin(eventoId, alvo);
      setUltimo(r);
      if (r.erro) toast(r.erro, { tipo: 'erro' });
      else toast(r.jaRegistrado ? `${r.nome} já tinha chegado.` : `Chegada de ${r.nome} registrada.`);
    });

  const desfazer = (c: ItemCheckin) =>
    iniciar(async () => {
      const r = await desfazerCheckin(eventoId, c.id);
      if (r.erro) toast(r.erro, { tipo: 'erro' });
      else toast(`Chegada de ${c.nome} desfeita.`, { tipo: 'info' });
    });

  return (
    <div className="flex flex-col gap-5">
      {diaDoEvento ? <LeitorQr aoLer={(token) => registrar({ token })} /> : null}

      {ultimo && !ultimo.erro ? (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-combina-success-bg px-4 py-3 font-bold text-combina-success-text">
          <Icone nome="check" tamanho={18} />
          {ultimo.jaRegistrado ? `${ultimo.nome} já tinha feito check-in.` : `${ultimo.nome} chegou${ultimo.acompanhantes ? ` (+${ultimo.acompanhantes})` : ''}.`}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="busca-convidado" className="text-sm font-semibold text-combina-dark">Buscar por nome</label>
        <input
          id="busca-convidado"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.currentTarget.value)}
          placeholder="Digite parte do nome"
          autoComplete="off"
          className={classeCampo}
        />
      </div>

      <ul className="flex flex-col divide-y divide-combina-border-light" aria-label="Convidados">
        {filtrados.length === 0 ? <li className="py-4 text-sm text-combina-text-muted">Ninguém com esse nome na lista.</li> : null}
        {filtrados.map((c) => {
          const [rotulo, cor] = ROTULO[c.resposta];
          return (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-bold">{c.nome}{c.acompanhantes > 0 ? <span className="font-semibold text-combina-text-muted"> +{c.acompanhantes}</span> : null}</span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-combina-text-muted">
                  <Selo cor={cor}>{rotulo}</Selo>
                  {c.grupo ? <span>{c.grupo}</span> : null}
                  {c.checkinEm ? <Selo cor="azul">Chegou às {hora(c.checkinEm)}</Selo> : null}
                </span>
              </div>
              {diaDoEvento ? (
                c.checkinEm ? (
                  <button type="button" disabled={pendente} onClick={() => desfazer(c)} className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] border-combina-border-focus bg-white px-4 text-sm font-bold text-combina-dark ${foco}`}>
                    Desfazer
                  </button>
                ) : (
                  <button type="button" disabled={pendente} onClick={() => registrar({ convidadoId: c.id })} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-combina-primary px-4 text-sm font-bold text-combina-on-primary hover:bg-combina-primary-hover ${foco}`}>
                    <Icone nome="check" tamanho={16} /> Chegou
                  </button>
                )
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Câmera + BarcodeDetector (quando o navegador tiver). Sem suporte, a busca por nome resolve. */
function LeitorQr({ aoLer }: { aoLer: (token: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ativo, setAtivo] = useState(false);
  const [suportado, setSuportado] = useState<boolean | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const aoLerRef = useRef(aoLer);
  useEffect(() => {
    aoLerRef.current = aoLer;
  }, [aoLer]);

  useEffect(() => {
    const tem = typeof window !== 'undefined' && 'BarcodeDetector' in window && Boolean(navigator.mediaDevices?.getUserMedia);
    setSuportado(tem); // eslint-disable-line react-hooks/set-state-in-effect -- detecção de recurso do navegador só existe no cliente
  }, []);

  useEffect(() => {
    if (!ativo) return;
    let fluxo: MediaStream | null = null;
    let parar = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const lidos = new Map<string, number>();
    const Detector = (window as unknown as { BarcodeDetector: ConstrutorDetector }).BarcodeDetector;
    const detector = new Detector({ formats: ['qr_code'] });

    const ciclo = async () => {
      if (parar) return;
      const v = video.current;
      if (v && v.readyState >= 2) {
        try {
          const codigos = await detector.detect(v);
          for (const c of codigos) {
            const token = tokenDoQr(c.rawValue);
            const agora = Date.now();
            if (!token) continue;
            // O mesmo QR na frente da câmera não dispara de novo por 5 segundos.
            if ((lidos.get(token) ?? 0) > agora - 5000) continue;
            lidos.set(token, agora);
            navigator.vibrate?.(60);
            aoLerRef.current(token);
          }
        } catch {
          /* quadro ilegível: tenta no próximo */
        }
      }
      temporizador = setTimeout(ciclo, 350);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (parar) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        fluxo = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        void ciclo();
      })
      .catch(() => {
        setErro('Não conseguimos abrir a câmera. Libere o acesso nas permissões do navegador ou use a busca por nome.');
        setAtivo(false);
      });

    return () => {
      parar = true;
      clearTimeout(temporizador);
      fluxo?.getTracks().forEach((t) => t.stop());
    };
  }, [ativo]);

  if (suportado === null) return null;
  if (!suportado) {
    return (
      <p className="rounded-2xl bg-combina-background px-4 py-3 text-sm text-combina-text-subtle">
        Este navegador não lê QR pela câmera. Use a busca por nome abaixo.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {erro ? <p role="alert" className="rounded-2xl bg-combina-danger-bg px-4 py-3 text-sm font-semibold text-combina-danger-text">{erro}</p> : null}
      {ativo ? (
        <div className="relative overflow-hidden rounded-[24px] bg-black">
          <video ref={video} playsInline muted className="aspect-square w-full object-cover sm:aspect-video" aria-label="Câmera para ler o QR do convite" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-white/80" />
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => {
          setErro(null);
          setAtivo((a) => !a);
        }}
        className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 font-bold sm:w-fit ${ativo ? 'border-[1.5px] border-combina-border-focus bg-white text-combina-dark' : 'bg-combina-dark text-white'} ${foco}`}
      >
        <Icone nome="camera" tamanho={18} /> {ativo ? 'Fechar câmera' : 'Ler QR do convite'}
      </button>
    </div>
  );
}
