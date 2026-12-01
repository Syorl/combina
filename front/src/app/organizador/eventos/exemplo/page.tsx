import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { classeBotao } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { gerarEventoExemplo } from '@/lib/evento-exemplo';
import { formatarData } from '@/lib/formatar';
import { BotaoSairExemplo, VisaoEventoExemplo } from './visao-exemplo';

export default async function PaginaEventoExemplo() {
  const evento = gerarEventoExemplo();

  return (
    <Pagina
      titulo={evento.nome}
      descricao={`${formatarData(evento.data)}, ${evento.bairro}, ${evento.cidade}/${evento.uf} · ${evento.convidadosEstimados} convidados`}
      acoes={
        <div className="flex flex-wrap gap-2">
          <Link href="/organizador/eventos/novo" className={classeBotao}>
            <Icone nome="mais" tamanho={18} /> Criar meu evento
          </Link>
          <BotaoSairExemplo />
        </div>
      }
    >
      <VisaoEventoExemplo eventoInicial={evento} />
    </Pagina>
  );
}
