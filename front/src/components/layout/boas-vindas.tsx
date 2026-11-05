'use client';

import { useEffect, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';

const CHAVE = 'combina:tour-v1';

const PASSOS: Record<'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN', Array<[NomeIcone, string, string]>> = {
  ORGANIZADOR: [
    ['calendario', 'Crie o seu evento', 'Conte data, local e orçamento em 5 etapas rápidas. Dá para salvar e continuar depois.'],
    ['busca', 'Encontre fornecedores', 'Veja fotos, notas e quem atende a sua cidade. Favorite quem gostar e compare propostas lado a lado.'],
    ['carteira', 'Reserve com segurança', 'Aceitou uma proposta? A data fica reservada por 48 horas até o sinal. O dinheiro fica em custódia até o evento.'],
    ['sino', 'Acompanhe tudo', 'Avisos de pedidos, pagamentos e mensagens chegam aqui; você escolhe o que quer receber em Conta > Notificações.'],
  ],
  FORNECEDOR: [
    ['loja', 'Monte a sua loja', 'Cadastre serviços, fotos do portfólio e a cidade que você atende. O selo Verificado aumenta a confiança.'],
    ['documento', 'Responda pedidos', 'Envie propostas com sinal de 30% a 50% e converse com o organizador no chat.'],
    ['calendario', 'Cuide da agenda', 'Bloqueie dias, defina quantos eventos faz por dia e veja o que está reservado.'],
    ['grafico', 'Acompanhe o negócio', 'Financeiro, métricas e avaliações recebidas ficam no painel.'],
  ],
  ADMIN: [
    ['lista', 'Fila de moderação', 'Denúncias, ocorrências, selos e fornecedores pendentes, da maior prioridade para a menor.'],
    ['escudo', 'Decisões com histórico', 'Toda decisão pede justificativa e fica registrada na auditoria.'],
  ],
};

/** Boas-vindas na primeira entrada: 2 a 4 passos, dispensável ("Pular") e lembrado só neste aparelho. */
export function BoasVindas({ perfil, nome }: { perfil: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN'; nome: string }) {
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

  const [icone, titulo, texto] = passos[passo];
  const ultimo = passo === passos.length - 1;
  return (
    <Folha aberta={aberta} aoFechar={fechar} titulo={`Bem-vindo ao Combina, ${nome.split(' ')[0]}!`}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-combina-primary-light text-combina-primary-dark"><Icone nome={icone} tamanho={28} /></span>
        <h3 className="text-lg font-extrabold">{titulo}</h3>
        <p className="text-sm text-combina-text-subtle">{texto}</p>
        <p aria-live="polite" className="flex gap-1.5">
          <span className="sr-only">Passo {passo + 1} de {passos.length}</span>
          {passos.map((_, i) => <span key={i} aria-hidden="true" className={`block h-1.5 w-6 origin-center rounded-full transition-transform duration-200 ${i === passo ? 'bg-combina-primary' : 'scale-x-25 bg-combina-border-focus'}`} />)}
        </p>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" onClick={fechar} className="min-h-12 px-5 font-bold text-combina-text-muted underline">Pular</button>
        <span className="flex gap-2">
          {passo > 0 ? <button type="button" onClick={() => setPasso((p) => p - 1)} className="min-h-12 rounded-full border-[1.5px] border-combina-border-focus bg-white px-5 font-bold">Voltar</button> : null}
          <button type="button" onClick={() => (ultimo ? fechar() : setPasso((p) => p + 1))} className="min-h-12 rounded-full bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover">{ultimo ? 'Começar' : 'Próximo'}</button>
        </span>
      </div>
    </Folha>
  );
}
