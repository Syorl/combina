import { Pagina } from '@/components/layout/pagina';
import Link from 'next/link';
import { Secao, Selo, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { SeloNota } from '@/components/ui/selo-nota';
import { salvarPerfil } from '@/features/fornecedores/actions';
import { MarcaLoja } from '@/features/fornecedores/marca-loja';
import { FormPerfil } from '@/features/fornecedores/formularios';
import { STATUS_APROVACAO } from '@/lib/formatar';
import { chamarApi } from '@/lib/api';
import { buscar } from '@/lib/servidor';
import type { PerfilFornecedor } from '@/types/dominio';

const COR = { PENDENTE: 'amarelo', APROVADO: 'verde', REJEITADO: 'vermelho', SUSPENSO: 'vermelho' } as const;

export default async function MeuPerfil() {
  // 404 aqui significa "ainda sem perfil": mostra o formulário de criação.
  const resposta = await chamarApi<PerfilFornecedor>('/fornecedores/meu-perfil');
  const perfil = resposta.ok ? resposta.dados : null;
  if (!perfil && resposta.status !== 404) await buscar('/fornecedores/meu-perfil');

  return (
    <Pagina titulo="Meu perfil" descricao="O que os organizadores veem da sua loja: nome, região, logo, capa e portfólio.">
      {perfil ? (
        <section
          aria-label="Status de aprovação"
          className={`flex flex-col gap-3 rounded-[18px] border bg-combina-surface p-5 ${perfil.statusAprovacao === 'APROVADO' ? 'border-combina-border-base' : perfil.statusAprovacao === 'PENDENTE' ? 'border-combina-warning-text/40' : 'border-combina-danger-text/40'}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="truncate font-display text-[22px] font-bold leading-7 tracking-[-0.02em] text-combina-dark">{perfil.nomeComercial}</p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-combina-text-muted">
                <span>{perfil.cidade}, {perfil.uf}</span>
                <span aria-hidden="true">·</span>
                {/* Pronto para a reputação da f11-01: sem nota na resposta, mostra o selo "Novo". */}
                <SeloNota nota={perfil.notaMedia} total={perfil.totalAvaliacoes} variante="compacto" />
              </p>
            </div>
            <p className="text-sm font-semibold">
              Status: <Selo cor={COR[perfil.statusAprovacao]}>{STATUS_APROVACAO[perfil.statusAprovacao]}</Selo>
            </p>
          </div>
          {perfil.statusAprovacao === 'APROVADO' ? (
            <Link href={`/fornecedores/loja/${perfil.id}`} className={`${classeLink} inline-flex min-h-11 w-fit items-center text-sm font-semibold`}>Ver a loja como o cliente vê</Link>
          ) : null}
          {perfil.statusAprovacao === 'PENDENTE' ? (
            <p className="text-sm text-combina-text-subtle">Seu perfil está em análise. Você só aparece no marketplace depois de aprovado.</p>
          ) : null}
          {perfil.motivoStatus && (perfil.statusAprovacao === 'REJEITADO' || perfil.statusAprovacao === 'SUSPENSO') ? (
            <p className="text-sm text-combina-text-subtle"><strong>Motivo:</strong> {perfil.motivoStatus}</p>
          ) : null}
          {perfil.statusAprovacao === 'REJEITADO' ? (
            <p className="text-sm text-combina-text-subtle">Ajuste seu perfil abaixo e salve para pedir nova análise.</p>
          ) : null}
          {perfil.statusAprovacao === 'SUSPENSO' ? (
            <p className="text-sm text-combina-text-subtle">Perfis suspensos não podem ser alterados. Fale com o suporte.</p>
          ) : null}
        </section>
      ) : (
        <p className="rounded-[18px] border border-combina-warning-text/40 bg-combina-warning-bg p-4 text-sm">
          Você ainda não tem perfil. Preencha os dados abaixo para enviar à aprovação.
        </p>
      )}
      {perfil ? (
        <Secao titulo="Logo e capa">
          <p className="text-sm text-combina-text-muted">Aparecem na busca, na sua loja, nas propostas e nas conversas.</p>
          <MarcaLoja logoUrl={perfil.logoUrl} capaUrl={perfil.capaUrl} />
        </Secao>
      ) : null}
      {perfil ? (
        <Secao titulo="Portfólio">
          <p className="text-sm text-combina-text-muted">Fotos dos seus trabalhos, com descrição, aparecem na sua loja.</p>
          <Link href="/fornecedor/portfolio" className={classeBotaoSecundario}>Gerenciar portfólio</Link>
        </Secao>
      ) : null}

      {perfil?.statusAprovacao === 'SUSPENSO' ? null : (
        <Secao titulo={perfil ? 'Dados do perfil' : 'Criar perfil'}>
          <FormPerfil
            acao={salvarPerfil}
            inicial={
              perfil
                ? {
                    nomeComercial: perfil.nomeComercial,
                    descricao: perfil.descricao,
                    municipioId: perfil.municipioId,
                    cidadeRotulo: `${perfil.cidade}, ${perfil.uf}`,
                    // A API devolve o bairro como objeto ({ id, nome }); versões antigas, como texto.
                    bairro: typeof perfil.bairro === 'string' ? perfil.bairro : (perfil.bairro?.nome ?? ''),
                    raioAtendimentoKm: perfil.raioAtendimentoKm,
                    telefone: perfil.telefone ?? '',
                  }
                : undefined
            }
          />
        </Secao>
      )}
    </Pagina>
  );
}
