'use client';

import { FormAcao } from '@/components/ui/form-acao';
import { classeCampo } from '@/components/ui/campos';
import { CaixaMarcar } from '@/components/ui/controles';
import { CampoData } from '@/components/ui/campo-data';
import { paraInputData } from '@/lib/formatar';
import { Selecao } from '@/components/ui/selecao';
import { salvarCategorias, salvarDestaques } from './actions-gestao';
import type { CategoriaCatalogo, DestaqueHome } from './tipos-gestao';

export function FormCategorias({ categorias, nomes }: { categorias: CategoriaCatalogo[]; nomes: Record<string, string> }) {
  return (
    <FormAcao acao={salvarCategorias} enviar="Salvar categorias" icone="check" rascunho={false}>
      {() => (
        <>
          <ul className="flex flex-col divide-y divide-combina-border-light rounded-2xl border border-combina-border-light">
            {categorias.map((c, i) => (
              <li key={c.categoria} className="grid items-center gap-3 p-3 sm:grid-cols-[5rem_1fr_auto] sm:p-4">
                <input type="hidden" name="categoria" value={c.categoria} />
                <div className="flex flex-col gap-1">
                  <label htmlFor={`ordem_${c.categoria}`} className="text-xs font-semibold text-combina-text-muted">Posição</label>
                  <input id={`ordem_${c.categoria}`} name={`ordem_${c.categoria}`} type="number" min={0} max={99} defaultValue={c.ordem === i ? i : c.ordem} className={`${classeCampo} tabular-nums`} />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`nome_${c.categoria}`} className="text-xs font-semibold text-combina-text-muted">
                    Nome na vitrine (padrão: {nomes[c.categoria] ?? c.categoria})
                  </label>
                  <input id={`nome_${c.categoria}`} name={`nome_${c.categoria}`} maxLength={100} defaultValue={c.nomeExibicao ?? ''} placeholder={nomes[c.categoria] ?? c.categoria} className={classeCampo} />
                </div>
                <CaixaMarcar name={`ativa_${c.categoria}`} defaultChecked={c.ativa} rotulo="Ativa" />
              </li>
            ))}
          </ul>
          <p className="text-sm text-combina-text-muted">Categoria inativa some do marketplace e dos filtros. Os serviços já cadastrados não são apagados.</p>
        </>
      )}
    </FormAcao>
  );
}

export function FormDestaques({ destaques, candidatos }: { destaques: DestaqueHome[]; candidatos: Array<{ id: string; nome: string }> }) {
  return (
    <FormAcao acao={salvarDestaques} enviar="Salvar destaques" icone="check" rascunho={false}>
      {() => (
        <>
          {destaques.length === 0 ? (
            <p className="text-sm text-combina-text-muted">Nenhum destaque manual. A home mostra os fornecedores pela ordem padrão.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-combina-border-light rounded-2xl border border-combina-border-light">
              {destaques.map((d) => (
                <li key={d.perfilFornecedorId} className="grid items-center gap-3 p-3 sm:grid-cols-[1fr_12rem_auto] sm:p-4">
                  <input type="hidden" name="perfil" value={d.perfilFornecedorId} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-bold text-combina-dark">{d.perfilFornecedor.nomeComercial}</span>
                    <span className="text-sm text-combina-text-muted">{d.perfilFornecedor.cidade}/{d.perfilFornecedor.uf}</span>
                  </div>
                  <CampoData id={`ate_${d.perfilFornecedorId}`} name={`ate_${d.perfilFornecedorId}`} aria-label={`Válido até, ${d.perfilFornecedor.nomeComercial}`} defaultValue={d.validoAte ? paraInputData(d.validoAte) : ''} placeholder="Sem fim" />
                  <CaixaMarcar name={`ativo_${d.perfilFornecedorId}`} defaultChecked={d.ativo} rotulo="Ativo" />
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-combina-text-muted">Para tirar um destaque, desmarque “Ativo”. A ordem segue a lista.</p>
          {candidatos.length > 0 ? (
            <Selecao id="novo" rotulo="Adicionar fornecedor aprovado" vazio="Não adicionar agora" defaultValue="" opcoes={candidatos.map((c) => ({ valor: c.id, rotulo: c.nome }))} />
          ) : null}
        </>
      )}
    </FormAcao>
  );
}
