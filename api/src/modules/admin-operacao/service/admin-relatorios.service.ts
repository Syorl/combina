import { BadRequestException, Injectable } from '@nestjs/common';
import { AcaoAuditoria } from '../../../generated/prisma/client';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { AdminOperacaoRepository } from '../repository/admin-operacao.repository';
import {
  converterPeriodoParaDataInicio,
  formatarDecimalCsv,
  gerarCsvComBom,
} from '../utils/admin-operacao.util';

@Injectable()
export class AdminRelatoriosService {
  constructor(
    private readonly repo: AdminOperacaoRepository,
    private readonly auditoria: AuditoriaService,
  ) {}

  async exportarCsv(
    tipo: 'contratacoes' | 'financeiro' | 'usuarios' | 'fornecedores',
    periodoParam?: string,
    adminId?: string,
  ): Promise<{ csv: string; nomeArquivo: string }> {
    const { dataInicio, rotulo } = converterPeriodoParaDataInicio(periodoParam);
    const dataHojeIso = new Date().toISOString().slice(0, 10);

    let csv = '';
    let nomeArquivo = '';

    switch (tipo) {
      case 'contratacoes': {
        const dados = await this.repo.buscarTodasContratacoesRelatorio(dataInicio);
        const cabecalhos = [
          'ID Contratação',
          'Data Criação',
          'Evento',
          'Data Evento',
          'Organizador',
          'Email Organizador',
          'Fornecedor',
          'CNPJ Fornecedor',
          'Valor Total',
          'Valor Sinal',
          'Saldo Restante',
          'Status',
          'Sinal Pago Em',
          'Saldo Pago Em',
          'Repassado Em',
          'Sinais de Risco',
        ];

        const linhas = dados.map((c) => {
          const riscos: string[] = [];
          if (c.ocorrencias && c.ocorrencias.length > 0) riscos.push('DISPUTA_ABERTA');
          if (Number(c.saldoRestante) > 0 && c.saldoVenceEm && c.saldoVenceEm < new Date() && !c.saldoPagoEm) {
            riscos.push('SALDO_VENCIDO');
          }
          if (c.perfilFornecedor.statusAprovacao === 'SUSPENSO') riscos.push('FORNECEDOR_SUSPENSO');

          return [
            c.id,
            c.criadoEm.toISOString(),
            c.evento.nome,
            c.evento.data ? c.evento.data.toISOString().slice(0, 10) : 'A definir',
            c.evento.organizador.nome,
            c.evento.organizador.email,
            c.perfilFornecedor.nomeComercial,
            c.perfilFornecedor.verificacao?.cnpj ?? 'Não informado',
            formatarDecimalCsv(c.valor),
            formatarDecimalCsv(c.valorSinal),
            formatarDecimalCsv(c.saldoRestante),
            c.status,
            c.sinalPagoEm ? c.sinalPagoEm.toISOString() : '',
            c.saldoPagoEm ? c.saldoPagoEm.toISOString() : '',
            c.repassadoEm ? c.repassadoEm.toISOString() : '',
            riscos.join('|') || 'NENHUM',
          ];
        });

        csv = gerarCsvComBom(cabecalhos, linhas);
        nomeArquivo = `relatorio-contratacoes-${rotulo}-${dataHojeIso}.csv`;
        break;
      }

      case 'financeiro': {
        const dados = await this.repo.buscarTodosMovimentosRelatorio(dataInicio);
        const cabecalhos = [
          'ID Movimento',
          'Data',
          'Tipo',
          'Contratação',
          'Evento',
          'Organizador',
          'Fornecedor',
          'Valor',
          'Status',
          'Forma Pagamento',
          'Recibo',
          'Repassado Em',
        ];

        const linhas = dados.map((m) => [
          m.id,
          (m.repassadoEm ?? m.criadoEm).toISOString(),
          m.repassadoEm ? 'REPASSE' : m.status === 'REEMBOLSADO' ? 'REEMBOLSO' : m.tipo,
          m.contratacaoId,
          m.contratacao.evento.nome,
          m.contratacao.evento.organizador.nome,
          m.contratacao.perfilFornecedor.nomeComercial,
          formatarDecimalCsv(m.valor),
          m.status,
          m.forma ?? 'NÃO INFORMADO',
          m.recibo ?? '',
          m.repassadoEm ? m.repassadoEm.toISOString() : '',
        ]);

        csv = gerarCsvComBom(cabecalhos, linhas);
        nomeArquivo = `relatorio-financeiro-${rotulo}-${dataHojeIso}.csv`;
        break;
      }

      case 'usuarios': {
        const dados = await this.repo.buscarTodosUsuariosRelatorio(dataInicio);
        const cabecalhos = [
          'ID Usuário',
          'Nome',
          'Email',
          'Perfil',
          'Criado Em',
          'Bloqueado',
          'Motivo Bloqueio',
          'Telefone',
          'Total Eventos',
        ];

        const linhas = dados.map((u) => [
          u.id,
          u.nome,
          u.email,
          u.perfil,
          u.criadoEm.toISOString(),
          u.bloqueadoEm ? 'SIM' : 'NÃO',
          u.motivoBloqueio ?? '',
          u.telefone ?? '',
          u._count.eventos,
        ]);

        csv = gerarCsvComBom(cabecalhos, linhas);
        nomeArquivo = `relatorio-usuarios-${rotulo}-${dataHojeIso}.csv`;
        break;
      }

      case 'fornecedores': {
        const dados = await this.repo.buscarTodosFornecedoresRelatorio(dataInicio);
        const cabecalhos = [
          'ID Fornecedor',
          'Nome Comercial',
          'Email',
          'Telefone',
          'Cidade',
          'UF',
          'Bairro',
          'Status Aprovação',
          'Verificado',
          'Responde Rápido',
          'Nota Média',
          'Total Avaliações',
          'Total Contratações',
          'Criado Em',
        ];

        const linhas = dados.map((f) => {
          const notas = f.contratacoes.flatMap((c) => c.avaliacoes.map((a) => Number(a.nota)));
          const totalAvaliacoes = notas.length;
          const notaMedia = totalAvaliacoes > 0 ? notas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes : null;

          return [
            f.id,
            f.nomeComercial,
            f.usuario?.email ?? '',
            f.telefone ?? '',
            f.cidade,
            f.uf,
            f.bairro?.nome ?? '',
            f.statusAprovacao,
            f.verificado ? 'SIM' : 'NÃO',
            (f as any).respondeRapido ? 'SIM' : 'NÃO',
            formatarDecimalCsv(notaMedia),
            totalAvaliacoes,
            f._count.contratacoes,
            f.criadoEm.toISOString(),
          ];
        });

        csv = gerarCsvComBom(cabecalhos, linhas);
        nomeArquivo = `relatorio-fornecedores-${rotulo}-${dataHojeIso}.csv`;
        break;
      }

      default:
        throw new BadRequestException(`Tipo de relatório "${tipo}" não é suportado.`);
    }

    // Registro na auditoria
    await this.auditoria.registrar({
      acao: 'DADOS_EXPORTADOS' as AcaoAuditoria,
      atorId: adminId,
      alvoTipo: 'relatorio',
      detalhes: {
        tipo,
        periodo: rotulo,
        nomeArquivo,
      },
    });

    return { csv, nomeArquivo };
  }
}
