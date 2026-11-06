import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  AcaoAuditoria,
  CategoriaAgora,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../../../generated/prisma/client';
import { AuditoriaService } from '../../../auditoria/service/auditoria.service';
import { escaparCampoCsv } from '../../../../shared/utils/csv.util';
import { AdvertirFornecedorAgoraDto } from '../dto/advertir-fornecedor-agora.dto';
import { AdminAgoraRepository } from '../repository/admin-agora.repository';
import { AgoraSocketService } from '../../socket/agora-socket.service';

export interface PainelAoVivoAgora {
  fornecedoresAbertos: Array<{
    id: string;
    nomeComercial: string;
    bairroNome: string | null;
    capacidade: number;
    pedidosEmAndamento: number;
    abertoAte: string | null;
  }>;
  pedidosHoje: {
    total: number;
    porStatus: Record<string, number>;
    recentes: Array<{
      id: string;
      codigoCurto: string;
      clienteNome: string;
      fornecedorNome: string;
      bairroNome: string | null;
      status: StatusPedidoAgora;
      total: string;
      criadoEm: string;
      minutosAguardando?: number;
      alertaAtraso?: boolean;
    }>;
  };
  pedidosAlerta: Array<{
    id: string;
    codigoCurto: string;
    clienteNome: string;
    fornecedorNome: string;
    criadoEm: string;
    minutosAguardando: number;
    total: string;
  }>;
  chamadosEmAndamento: Array<{
    id: string;
    descricao: string;
    clienteNome: string;
    bairroNome: string | null;
    criadoEm: string;
    expiraEm: string;
    totalRespostas: number;
  }>;
}

export interface MetricasAgora {
  pedidosPorHora: Array<{ hora: number; total: number }>;
  tempoMedioAceiteMin: number;
  taxaRecusaPct: number;
  taxaExpiracaoPct: number;
  taxaCancelamentoEmCimaDaHoraPct: number;
  categoriasMaisPedidas: Array<{
    categoria: CategoriaAgora;
    total: number;
    porcentagem: number;
  }>;
  mapaCalorBairros: Array<{
    bairroId: string;
    bairroNome: string;
    totalPedidos: number;
    faturamentoTotal: string;
    intensidade: number;
  }>;
}

export interface QualidadeAgora {
  fornecedoresAtencao: Array<{
    id: string;
    nomeComercial: string;
    bairroNome: string | null;
    totalPedidos: number;
    totalRecusas: number;
    totalExpiracoes: number;
    taxaProblemaPct: number;
    abertoAgora: boolean;
  }>;
  avaliacoesItensDenunciadas: Array<{
    id: string;
    itemNome: string;
    fornecedorNome: string;
    autorNome: string;
    nota: number;
    comentario: string | null;
    motivoDenuncia?: string;
    criadoEm: string;
    ocultada: boolean;
  }>;
  ofertasAtivas: Array<{
    id: string;
    titulo: string;
    fornecedorNome: string;
    precoPromocional: string | null;
    descontoPercentual: number | null;
    validaAte: string;
    minutosRestantes: number;
  }>;
}

@Injectable()
export class AdminAgoraService {
  constructor(
    private readonly repository: AdminAgoraRepository,
    private readonly auditoria: AuditoriaService,
    @Optional() private readonly socketService?: AgoraSocketService,
  ) {}

  async obterAoVivo(): Promise<PainelAoVivoAgora> {
    const agora = new Date();
    const inicioDoDia = new Date();
    inicioDoDia.setHours(0, 0, 0, 0);

    const [disponibilidades, pedidosHojeDb, chamadosDb] = await Promise.all([
      this.repository.obterFornecedoresAbertosAgora(agora),
      this.repository.obterPedidosHoje(inicioDoDia),
      this.repository.obterChamadosEmAndamento(agora),
    ]);

    const fornecedoresAbertos = (disponibilidades as any[]).map((d: any) => ({
      id: d.perfilFornecedor.id,
      nomeComercial: d.perfilFornecedor.nomeComercial,
      bairroNome: d.perfilFornecedor.bairro?.nome ?? null,
      capacidade: d.capacidadePedidosSimultaneos,
      pedidosEmAndamento: d.perfilFornecedor.pedidosAgora.length,
      abertoAte: d.abertoAte ? d.abertoAte.toISOString() : null,
    }));

    const porStatus: Record<string, number> = {
      [StatusPedidoAgora.AGUARDANDO]: 0,
      [StatusPedidoAgora.ACEITO]: 0,
      [StatusPedidoAgora.PREPARANDO]: 0,
      [StatusPedidoAgora.A_CAMINHO]: 0,
      [StatusPedidoAgora.PRONTO]: 0,
      [StatusPedidoAgora.CONCLUIDO]: 0,
      [StatusPedidoAgora.RECUSADO]: 0,
      [StatusPedidoAgora.EXPIRADO]: 0,
      [StatusPedidoAgora.CANCELADO]: 0,
    };

    const pedidosAlerta: PainelAoVivoAgora['pedidosAlerta'] = [];

    const recentes = (pedidosHojeDb as any[]).map((p: any) => {
      porStatus[p.status] = (porStatus[p.status] || 0) + 1;

      const minutosEspera = Math.round((agora.getTime() - p.criadoEm.getTime()) / (60 * 1000));
      const alerta = p.status === StatusPedidoAgora.AGUARDANDO && minutosEspera >= 5;

      const resumo = {
        id: p.id,
        codigoCurto: p.id.slice(0, 8).toUpperCase(),
        clienteNome: p.cliente.nome,
        fornecedorNome: p.perfilFornecedor.nomeComercial,
        bairroNome: p.bairro?.nome ?? null,
        status: p.status,
        total: p.total.toString(),
        criadoEm: p.criadoEm.toISOString(),
        minutosAguardando: minutosEspera,
        alertaAtraso: alerta,
      };

      if (alerta) {
        pedidosAlerta.push({
          id: p.id,
          codigoCurto: p.id.slice(0, 8).toUpperCase(),
          clienteNome: p.cliente.nome,
          fornecedorNome: p.perfilFornecedor.nomeComercial,
          criadoEm: p.criadoEm.toISOString(),
          minutosAguardando: minutosEspera,
          total: p.total.toString(),
        });
      }

      return resumo;
    });

    const chamadosEmAndamento = (chamadosDb as any[]).map((c: any) => ({
      id: c.id,
      descricao: c.descricao,
      clienteNome: c.cliente.nome,
      bairroNome: c.bairro?.nome ?? null,
      criadoEm: c.criadoEm.toISOString(),
      expiraEm: c.expiraEm.toISOString(),
      totalRespostas: c.respostas.length,
    }));

    return {
      fornecedoresAbertos,
      pedidosHoje: {
        total: pedidosHojeDb.length,
        porStatus,
        recentes,
      },
      pedidosAlerta,
      chamadosEmAndamento,
    };
  }

  async obterMetricas(): Promise<MetricasAgora> {
    const pedidos = await this.repository.obterTodosPedidosParaMetricas();

    // 1. Pedidos por hora do dia (0h a 23h)
    const horasMap: Record<number, number> = {};
    for (let h = 0; h < 24; h++) horasMap[h] = 0;

    let totalRecusados = 0;
    let totalExpirados = 0;
    let totalCanceladosCimaDaHora = 0;
    const temposAceiteMin: number[] = [];
    const contagemCategorias: Record<string, number> = {};
    const mapaBairrosDados: Record<
      string,
      { nome: string; total: number; faturamento: number }
    > = {};

    for (const p of pedidos) {
      const hora = p.criadoEm.getHours();
      horasMap[hora] = (horasMap[hora] || 0) + 1;

      if (p.status === StatusPedidoAgora.RECUSADO) totalRecusados++;
      if (p.status === StatusPedidoAgora.EXPIRADO) totalExpirados++;
      if (p.cancelamentoEmCimaDaHora) totalCanceladosCimaDaHora++;

      // Tempo de aceite
      const histAceito = (p.historico as any[]).find(
        (h: any) => h.statusNovo === StatusPedidoAgora.ACEITO,
      );
      if (histAceito) {
        const diffMin = (histAceito.criadoEm.getTime() - p.criadoEm.getTime()) / (60 * 1000);
        if (diffMin >= 0 && diffMin <= 60) {
          temposAceiteMin.push(diffMin);
        }
      }

      // Categorias mais pedidas
      for (const item of p.itens) {
        const cat = item.itemAgora?.categoria ?? CategoriaAgora.OUTROS;
        contagemCategorias[cat] = (contagemCategorias[cat] || 0) + item.quantidade;
      }

      // Mapa de calor por bairro
      if (p.bairro) {
        const bId = p.bairroId ?? p.bairro.id;
        if (!mapaBairrosDados[bId]) {
          mapaBairrosDados[bId] = {
            nome: p.bairro.nome,
            total: 0,
            faturamento: 0,
          };
        }
        mapaBairrosDados[bId].total += 1;
        mapaBairrosDados[bId].faturamento += Number(p.total);
      }
    }

    const totalPedidos = Math.max(1, pedidos.length);
    const taxaRecusaPct = Number(((totalRecusados / totalPedidos) * 100).toFixed(1));
    const taxaExpiracaoPct = Number(((totalExpirados / totalPedidos) * 100).toFixed(1));
    const taxaCancelamentoEmCimaDaHoraPct = Number(
      ((totalCanceladosCimaDaHora / totalPedidos) * 100).toFixed(1),
    );

    const tempoMedioAceiteMin =
      temposAceiteMin.length > 0
        ? Number(
            (
              temposAceiteMin.reduce((acc, v) => acc + v, 0) /
              temposAceiteMin.length
            ).toFixed(1),
          )
        : 2.5;

    // Categorias mais pedidas ordenadas
    const totalItens = Math.max(
      1,
      Object.values(contagemCategorias).reduce((acc, v) => acc + v, 0),
    );
    const categoriasMaisPedidas = Object.entries(contagemCategorias)
      .map(([cat, total]) => ({
        categoria: cat as CategoriaAgora,
        total,
        porcentagem: Number(((total / totalItens) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.total - a.total);

    // Mapa de calor por bairro
    let maxPedidosBairro = 1;
    for (const b of Object.values(mapaBairrosDados)) {
      if (b.total > maxPedidosBairro) maxPedidosBairro = b.total;
    }

    const mapaCalorBairros = Object.entries(mapaBairrosDados).map(([bId, dados]) => ({
      bairroId: bId,
      bairroNome: dados.nome,
      totalPedidos: dados.total,
      faturamentoTotal: dados.faturamento.toFixed(2),
      intensidade: Math.min(100, Math.round((dados.total / maxPedidosBairro) * 100)),
    }));

    const pedidosPorHora = Object.entries(horasMap).map(([h, tot]) => ({
      hora: Number(h),
      total: tot,
    }));

    return {
      pedidosPorHora,
      tempoMedioAceiteMin,
      taxaRecusaPct,
      taxaExpiracaoPct,
      taxaCancelamentoEmCimaDaHoraPct,
      categoriasMaisPedidas,
      mapaCalorBairros,
    };
  }

  async obterQualidade(): Promise<QualidadeAgora> {
    const agora = new Date();
    const [fornecedoresDb, avaliacoesDb, ofertasDb] = await Promise.all([
      this.repository.obterFornecedoresComContagens(),
      this.repository.obterAvaliacoesItensDenunciadas(),
      this.repository.obterOfertasAtivas(agora),
    ]);

    // Fornecedores com muitas recusas ou expirações
    const fornecedoresAtencao = (fornecedoresDb as any[])
      .map((f: any) => {
        const total = f.pedidosAgora.length;
        const totalRecusas = f.pedidosAgora.filter(
          (p: any) => p.status === StatusPedidoAgora.RECUSADO,
        ).length;
        const totalExpiracoes = f.pedidosAgora.filter(
          (p: any) => p.status === StatusPedidoAgora.EXPIRADO,
        ).length;
        const problemas = totalRecusas + totalExpiracoes;
        const taxaProblemaPct = total > 0 ? Number(((problemas / total) * 100).toFixed(1)) : 0;
        const abertoAgora = Boolean(
          f.disponibilidadeAgora?.aberto &&
            (!f.disponibilidadeAgora.abertoAte || f.disponibilidadeAgora.abertoAte > agora),
        );

        return {
          id: f.id,
          nomeComercial: f.nomeComercial,
          bairroNome: f.bairro?.nome ?? null,
          totalPedidos: total,
          totalRecusas,
          totalExpiracoes,
          taxaProblemaPct,
          abertoAgora,
        };
      })
      .filter((f: any) => f.totalPedidos >= 2 || f.totalRecusas > 0 || f.totalExpiracoes > 0)
      .sort((a: any, b: any) => b.taxaProblemaPct - a.taxaProblemaPct);

    // Avaliações de itens denunciadas
    const avaliacoesItensDenunciadas = (avaliacoesDb as any[]).map((av: any) => ({
      id: av.id,
      itemNome: av.itemAgora?.nome ?? 'Item Agora',
      fornecedorNome: av.itemAgora?.perfilFornecedor?.nomeComercial ?? 'Fornecedor',
      autorNome: av.autor.nome,
      nota: av.nota,
      comentario: av.comentario,
      motivoDenuncia: av.motivoDenuncia,
      criadoEm: av.criadoEm.toISOString(),
      ocultada: Boolean(av.ocultadaEm),
    }));

    // Ofertas ativas
    const ofertasAtivas = (ofertasDb as any[]).map((o: any) => {
      const minutosRestantes = Math.max(
        0,
        Math.round((o.validaAte.getTime() - agora.getTime()) / (60 * 1000)),
      );
      return {
        id: o.id,
        titulo: o.titulo,
        fornecedorNome: o.perfilFornecedor.nomeComercial,
        precoPromocional: o.precoPromocional ? o.precoPromocional.toString() : null,
        descontoPercentual: o.descontoPercentual,
        validaAte: o.validaAte.toISOString(),
        minutosRestantes,
      };
    });

    return {
      fornecedoresAtencao,
      avaliacoesItensDenunciadas,
      ofertasAtivas,
    };
  }

  async advertirFornecedor(
    adminId: string,
    perfilFornecedorId: string,
    dto: AdvertirFornecedorAgoraDto,
  ): Promise<{ mensagem: string }> {
    const fornecedor = await this.repository.buscarPerfilFornecedorPorId(perfilFornecedorId);
    if (!fornecedor) {
      throw new NotFoundException('Fornecedor não encontrado.');
    }

    const motivo = dto.motivo || 'Taxa de recusa ou expiração de pedidos acima do recomendado.';

    await this.repository.criarNotificacao({
      usuarioId: fornecedor.usuarioId,
      tipo: TipoNotificacao.MODERACAO_ADVERTENCIA,
      titulo: 'Advertência de desempenho no Combina Agora',
      mensagem: `A moderação registrou uma advertência para o seu perfil no Combina Agora: ${motivo}`,
      link: '/fornecedor/agora',
    });

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_AGORA_FORNECEDOR_ADVERTIDO,
      atorId: adminId,
      alvoTipo: 'PERFIL_FORNECEDOR_AGORA',
      alvoId: perfilFornecedorId,
      detalhes: { motivo },
    });

    return { mensagem: 'Advertência enviada ao fornecedor com sucesso.' };
  }

  async pausarFornecedor(
    adminId: string,
    perfilFornecedorId: string,
    motivo?: string,
  ): Promise<{ mensagem: string }> {
    const fornecedor = await this.repository.buscarPerfilFornecedorPorId(perfilFornecedorId);
    if (!fornecedor) {
      throw new NotFoundException('Fornecedor não encontrado.');
    }

    // 1. Pausa e fecha disponibilidade no Agora
    await this.repository.pausarFornecedorAgora(perfilFornecedorId);

    // 2. Notifica o fornecedor
    const mensagemNotif = motivo
      ? `Sua disponibilidade no Combina Agora foi pausada pela moderação. Motivo: ${motivo}`
      : 'Sua disponibilidade no Combina Agora foi pausada temporariamente pela moderação para averiguação de qualidade.';

    await this.repository.criarNotificacao({
      usuarioId: fornecedor.usuarioId,
      tipo: TipoNotificacao.MODERACAO_ADVERTENCIA,
      titulo: 'Modo Combina Agora pausado pela moderação',
      mensagem: mensagemNotif,
      link: '/fornecedor/agora',
    });

    // 3. Registra auditoria
    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_AGORA_FORNECEDOR_PAUSADO,
      atorId: adminId,
      alvoTipo: 'PERFIL_FORNECEDOR_AGORA',
      alvoId: perfilFornecedorId,
      detalhes: {
        nomeComercial: fornecedor.nomeComercial,
        motivo: motivo ?? 'Moderação preventiva',
      },
    });

    return { mensagem: 'Fornecedor pausado no Combina Agora com sucesso.' };
  }

  async encerrarOferta(
    adminId: string,
    ofertaId: string,
  ): Promise<{ mensagem: string }> {
    const oferta = await this.repository.buscarOfertaPorId(ofertaId);
    if (!oferta) {
      throw new NotFoundException('Oferta relâmpago não encontrada.');
    }

    await this.repository.encerrarOferta(ofertaId);

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_AGORA_OFERTA_ENCERRADA,
      atorId: adminId,
      alvoTipo: 'OFERTA_AGORA',
      alvoId: ofertaId,
      detalhes: { titulo: oferta.titulo },
    });

    return { mensagem: 'Oferta relâmpago encerrada com sucesso.' };
  }

  async ocultarAvaliacao(
    adminId: string,
    avaliacaoId: string,
  ): Promise<{ mensagem: string }> {
    const avaliacao = await this.repository.buscarAvaliacaoItemPorId(avaliacaoId);
    if (!avaliacao) {
      throw new NotFoundException('Avaliação de item não encontrada.');
    }

    await this.repository.ocultarAvaliacaoItem(avaliacaoId);

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_AGORA_AVALIACAO_OCULTADA,
      atorId: adminId,
      alvoTipo: 'AVALIACAO_ITEM_AGORA',
      alvoId: avaliacaoId,
    });

    return { mensagem: 'Avaliação ocultada com sucesso.' };
  }

  async exportarCsv(
    adminId: string,
    tipo: 'pedidos' | 'metricas' = 'pedidos',
  ): Promise<{ csv: string; nomeArquivo: string }> {
    const dataHoraIso = new Date().toISOString().replace(/[:.]/g, '-');

    if (tipo === 'metricas') {
      const metricas = await this.obterMetricas();
      const linhas: string[] = [];

      linhas.push('INDICADOR,VALOR');
      linhas.push(`${escaparCampoCsv('Tempo Médio de Aceite (min)')},${escaparCampoCsv(metricas.tempoMedioAceiteMin)}`);
      linhas.push(`${escaparCampoCsv('Taxa de Recusa (%)')},${escaparCampoCsv(metricas.taxaRecusaPct)}`);
      linhas.push(`${escaparCampoCsv('Taxa de Expiração (%)')},${escaparCampoCsv(metricas.taxaExpiracaoPct)}`);
      linhas.push(`${escaparCampoCsv('Taxa de Cancelamento em Cima da Hora (%)')},${escaparCampoCsv(metricas.taxaCancelamentoEmCimaDaHoraPct)}`);

      linhas.push('');
      linhas.push('HORA,TOTAL_PEDIDOS');
      for (const h of metricas.pedidosPorHora) {
        linhas.push(`${escaparCampoCsv(`${h.hora}h`)},${escaparCampoCsv(h.total)}`);
      }

      linhas.push('');
      linhas.push('BAIRRO,TOTAL_PEDIDOS,FATURAMENTO_TOTAL,INTENSIDADE_CALOR_PCT');
      for (const b of metricas.mapaCalorBairros) {
        linhas.push(
          `${escaparCampoCsv(b.bairroNome)},${escaparCampoCsv(b.totalPedidos)},${escaparCampoCsv(b.faturamentoTotal)},${escaparCampoCsv(b.intensidade)}`,
        );
      }

      await this.auditoria.registrar({
        acao: AcaoAuditoria.ADMIN_AGORA_EXPORTACAO_CSV,
        atorId: adminId,
        alvoTipo: 'METRICAS_AGORA',
        detalhes: { tipo: 'metricas' },
      });

      return {
        csv: `\uFEFF${linhas.join('\r\n')}`,
        nomeArquivo: `agora-metricas-${dataHoraIso}.csv`,
      };
    }

    // Exportação de pedidos
    const pedidos = await this.repository.obterPedidosCompletosParaCsv();
    const linhas: string[] = [];

    linhas.push(
      'ID,CODIGO,CLIENTE,EMAIL_CLIENTE,FORNECEDOR,BAIRRO,STATUS,MODO,TOTAL,ITENS,CRIADO_EM',
    );

    for (const p of pedidos) {
      const itensFormatados = (p.itens as any[])
        .map((i: any) => `${i.quantidade}x ${i.nome}`)
        .join('; ');

      linhas.push(
        [
          escaparCampoCsv(p.id),
          escaparCampoCsv(p.id.slice(0, 8).toUpperCase()),
          escaparCampoCsv(p.cliente.nome),
          escaparCampoCsv(p.cliente.email),
          escaparCampoCsv(p.perfilFornecedor.nomeComercial),
          escaparCampoCsv(p.bairro?.nome ?? 'Não informado'),
          escaparCampoCsv(p.status),
          escaparCampoCsv(p.modo),
          escaparCampoCsv(p.total.toString()),
          escaparCampoCsv(itensFormatados),
          escaparCampoCsv(p.criadoEm.toISOString()),
        ].join(','),
      );
    }

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_AGORA_EXPORTACAO_CSV,
      atorId: adminId,
      alvoTipo: 'PEDIDOS_AGORA',
      detalhes: { totalPedidos: pedidos.length },
    });

    return {
      csv: `\uFEFF${linhas.join('\r\n')}`,
      nomeArquivo: `agora-pedidos-${dataHoraIso}.csv`,
    };
  }
}
