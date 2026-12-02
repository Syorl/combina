'use client';

import { useEffect, useState } from 'react';
import type { ResultadoAgora } from './actions';
import type { StatusPedidoAgora } from '@/types/agora';

/** Partes do painel que uma ação pode pedir para recarregar. */
export type Parte = 'fila' | 'itens' | 'resumo' | 'loja';

/**
 * Executa uma ação do painel: avisa o resultado, recarrega o que mudou e devolve `null` se deu certo ou a mensagem de erro.
 * Com `silencioso` o erro não vira aviso (quem chamou mostra no próprio formulário).
 */
export type Executar = (acao: () => Promise<ResultadoAgora>, recarregar?: Parte[], silencioso?: boolean) => Promise<string | null>;

export const classeBotaoPequeno = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary disabled:opacity-60';
export const botaoPrimario = `${classeBotaoPequeno} bg-combina-primary text-combina-on-primary hover:bg-combina-primary-hover`;
export const botaoContorno = `${classeBotaoPequeno} border-[1.5px] border-combina-border-focus bg-combina-surface text-combina-dark hover:bg-combina-background`;
export const botaoPerigo = `${classeBotaoPequeno} border-[1.5px] border-combina-danger-text/40 bg-combina-surface text-combina-danger-text hover:bg-combina-danger-bg`;

/** Relógio de 1 s para contagens regressivas; parado quando não há nada a contar. `null` até o primeiro tique (evita divergência com o servidor). */
export function useRelogio(ativo: boolean): number | null {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    if (!ativo) return;
    const tique = () => setAgora(Date.now());
    const primeiro = setTimeout(tique, 0);
    const intervalo = setInterval(tique, 1000);
    return () => {
      clearTimeout(primeiro);
      clearInterval(intervalo);
    };
  }, [ativo]);
  return agora;
}

/** "mm:ss" que faltam até `iso`; "00:00" se já passou; "--:--" antes do primeiro tique. */
export function restante(iso: string | null, agora: number | null): { texto: string; segundos: number } {
  if (!iso || agora === null) return { texto: '--:--', segundos: -1 };
  const seg = Math.max(0, Math.ceil((new Date(iso).getTime() - agora) / 1000));
  return { texto: `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`, segundos: seg };
}

const NOME_FOTO = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp)$/i;

/** Endereço da foto pela rota do próprio front (o navegador nunca fala com a API). */
export function fotoSrc(url: string | null | undefined): string | null {
  const nome = url ? NOME_FOTO.exec(url.split('?')[0])?.[1] : undefined;
  return nome ? `/arquivos/agora/${nome.toLowerCase()}` : null;
}

export function horaCurta(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export const COR_STATUS: Record<StatusPedidoAgora, 'amarelo' | 'azul' | 'verde' | 'cinza' | 'vermelho'> = {
  AGUARDANDO: 'amarelo',
  ACEITO: 'azul',
  PREPARANDO: 'azul',
  A_CAMINHO: 'azul',
  PRONTO: 'verde',
  CONCLUIDO: 'verde',
  RECUSADO: 'cinza',
  EXPIRADO: 'cinza',
  CANCELADO: 'vermelho',
};
