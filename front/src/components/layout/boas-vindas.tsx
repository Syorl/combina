'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { ativarEventoExemplo } from '@/lib/evento-exemplo';

const CHAVE = 'combina:tour-v1';

const PASSOS: Record<'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN', Array<[NomeIcone, string, string]>> = {
  ORGANIZADOR: [
    ['calendario', 'Crie o seu evento', 'Defina data, local e orçamento em etapas rápidas. Salve o rascunho e continue quando quiser.'],
    ['busca', 'Encontre fornecedores', 'Veja fotos, avaliações e quem atende a sua região. Compare pedidos de orçamento lado a lado.'],
    ['carteira', 'Reserve com segurança', 'Aceitou uma proposta? O sinal fica em custódia protegida até a realização do evento.'],
  ],
  FORNECEDOR: [
    ['loja', 'Monte o seu catálogo', 'Cadastre serviços, fotos do portfólio e cidades atendidas para atrair organizadores.'],
    ['documento', 'Responda pedidos de orçamento', 'Receba pedidos detalhados, envie propostas personalizadas e negocie pelo chat.'],
    ['grafico', 'Gerencie sua agenda e finanças', 'Acompanhe datas reservadas, métricas e recebimentos com total transparência.'],
  ],
  ADMIN: [
    ['lista', 'Fila de moderação', 'Acompanhe denúncias, ocorrências, selos e cadastros pendentes ordenados por prioridade.'],
    ['escudo', 'Decisões com histórico', 'Toda ação administrativa exige justificativa e fica gravada na auditoria com identificadores claros.'],
    ['grafico', 'Visão geral da plataforma', 'Monitore a saúde do ecossistema, métricas operacionais e resoluções com agilidade.'],
  ],
};

/** Boas-vindas no primeiro acesso: 3 passos objetivos, dispensável ("Pular") e atalho de demonstração (Ideia U4). */
export function BoasVindas({ perfil, nome }: { perfil: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN'; nome: string }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [passo, setPasso] = useState(0);
  const passos = PASSOS[perfil];

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (!localStorage.getItem(CHAVE)) setAberta(true);
      } catch {
        /* sem armazenamento: não mostra, para não repetir a cada visita */
      }
    }, 800);
    return () => clearTimeout(t);
  }, []);

  function fechar() {
    try {
      localStorage.setItem(CHAVE, '1');
    } catch {
      /* ignora */
    }
    setAberta(false);
  }

  function explorarExemplo() {
    ativarEventoExemplo();
    fechar();
    router.push('/organizador/eventos/exemplo');
  }

  const [icone, titulo, texto] = passos[passo];
  const ultimo = passo === passos.length - 1;

  return (
    <Folha aberta={aberta} aoFechar={fechar} titulo={`Bem-vindo ao Combina, ${nome.split(' ')[0]}!`}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-combina-primary-light text-combina-primary-dark">
          <Icone nome={icone} tamanho={28} />
        </span>
        <h3 className="text-lg font-extrabold">{titulo}</h3>
        <p className="text-sm text-combina-text-subtle">{texto}</p>
        <p aria-live="polite" className="flex gap-1.5 py-1">
          <span className="sr-only">Passo {passo + 1} de {passos.length}</span>
          {passos.map((_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`block h-1.5 w-6 origin-center rounded-full transition-transform duration-200 ${i === passo ? 'bg-combina-primary' : 'scale-x-25 bg-combina-border-focus'}`}
            />
          ))}
        </p>

        <button
          type="button"
          onClick={explorarExemplo}
          className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] border border-combina-primary/25 bg-combina-primary-light px-4 text-sm font-semibold text-combina-primary-dark transition-colors hover:bg-combina-primary hover:text-combina-on-primary"
        >
          <Icone nome="olho" tamanho={18} />
          Explorar com um evento de exemplo
        </button>
      </div>

      <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-combina-border-light pt-3">
        <button type="button" onClick={fechar} className="min-h-12 rounded-[12px] px-4 font-semibold text-combina-text-muted hover:bg-combina-background hover:text-combina-dark">
          Pular
        </button>
        <span className="flex gap-2">
          {passo > 0 ? (
            <button
              type="button"
              onClick={() => setPasso((p) => p - 1)}
              className="min-h-12 rounded-[12px] border border-combina-border-focus bg-combina-surface px-5 font-semibold hover:border-combina-primary"
            >
              Voltar
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => (ultimo ? fechar() : setPasso((p) => p + 1))}
            className="min-h-12 rounded-[12px] bg-combina-primary px-6 font-semibold text-combina-on-primary hover:bg-combina-primary-hover"
          >
            {ultimo ? 'Começar' : 'Próximo'}
          </button>
        </span>
      </div>
    </Folha>
  );
}
