/* eslint-disable @next/next/no-img-element -- as fotos vêm de uma rota própria (/arquivos/portfolio), já otimizadas pela API */
import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { moverFoto, removerFoto } from '@/features/portfolio/actions';
import { EnviadorFotos } from '@/features/portfolio/enviador';
import { FormDescricao } from '@/features/portfolio/form-descricao';
import { buscar } from '@/lib/servidor';
import type { FotoDoDono } from '@/types/dominio';

/** Troca duas posições e devolve a nova ordem completa de ids. */
function trocar(ids: string[], de: number, para: number): string[] {
  const novo = [...ids];
  [novo[de], novo[para]] = [novo[para], novo[de]];
  return novo;
}

export default async function Portfolio() {
  const { limite, fotos } = await buscar<{ limite: number; fotos: FotoDoDono[] }>('/fornecedores/portfolio');
  const ids = fotos.map((f) => f.id);
  const pendentes = fotos.filter((f) => !f.publicada).length;

  return (
    <Pagina titulo="Portfólio">
      <p className="text-sm text-combina-text-muted">
        As fotos aparecem na sua loja para quem busca fornecedores. <Link href="/fornecedor/perfil" className={classeLink}>Voltar à minha loja</Link>
      </p>

      <Secao titulo={`Enviar fotos (${fotos.length} de ${limite})`}>
        <EnviadorFotos restantes={limite - fotos.length} />
      </Secao>

      {pendentes > 0 ? (
        <p role="status" className="rounded-xl bg-combina-warning-bg px-4 py-3 text-sm font-semibold text-combina-warning-text">
          {pendentes} {pendentes === 1 ? 'foto está sem descrição' : 'fotos estão sem descrição'} e não {pendentes === 1 ? 'aparece' : 'aparecem'} na loja pública. Escreva a descrição de cada uma para publicar.
        </p>
      ) : null}

      {fotos.length === 0 ? (
        <Vazio icone="caixa">Você ainda não enviou fotos. Mostre seus melhores trabalhos para fechar mais eventos.</Vazio>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {fotos.map((f, i) => (
            <li key={f.id} className="flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
              <div className="flex items-start gap-3">
                <img
                  src={f.urlMiniatura}
                  alt={f.descricaoAlt ?? 'Foto sem descrição'}
                  width={f.largura > f.altura ? 160 : Math.round((160 * f.largura) / f.altura)}
                  height={f.largura > f.altura ? Math.round((160 * f.altura) / f.largura) : 160}
                  loading="lazy"
                  className="max-h-40 rounded-xl object-cover"
                />
                <div className="flex flex-col gap-2">
                  <Selo cor={f.publicada ? 'verde' : 'amarelo'}>{f.publicada ? 'Na loja' : 'Sem descrição: não aparece na loja'}</Selo>
                  <p className="text-xs text-combina-text-muted">Posição {i + 1} de {fotos.length}</p>
                </div>
              </div>

              <FormDescricao id={f.id} descricaoAlt={f.descricaoAlt} tipoEvento={f.tipoEvento} />

              <div className="flex flex-wrap items-start gap-2 border-t border-combina-border-light pt-3">
                {i > 0 ? <AcaoConfirmada acao={moverFoto.bind(null, trocar(ids, i, i - 1))} rotulo="Mover para antes" /> : null}
                {i < fotos.length - 1 ? <AcaoConfirmada acao={moverFoto.bind(null, trocar(ids, i, i + 1))} rotulo="Mover para depois" /> : null}
                <AcaoConfirmada acao={removerFoto.bind(null, f.id)} rotulo="Remover foto" perigo confirmacao="Remover esta foto do portfólio? Ela deixa de aparecer na loja e o arquivo é apagado." />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
