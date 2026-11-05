import { Injectable, NotFoundException } from '@nestjs/common';
import { AcaoAuditoria, AlvoDenuncia, PapelAvaliacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';

@Injectable()
export class AdminFichaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async obterFichaUsuario(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        telefone: true,
        bio: true,
        fotoUrl: true,
        versaoSessao: true,
        bloqueadoEm: true,
        motivoBloqueio: true,
        codigoIndicacao: true,
        aceiteTermosVersao: true,
        aceiteTermosEm: true,
        criadoEm: true,
        atualizadoEm: true,
        perfilFornecedor: {
          select: {
            id: true,
            nomeComercial: true,
          },
        },
      },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const [
      eventos,
      contratacoes,
      avaliacoesDadas,
      avaliacoesRecebidas,
      denunciasFeitas,
      denunciasRecebidas,
      ocorrencias,
      sessoesAtivas,
      auditoriaRecente,
    ] = await Promise.all([
      this.prisma.evento.findMany({
        where: { organizadorId: usuarioId },
        select: {
          id: true,
          nome: true,
          tipoEvento: true,
          data: true,
          cidade: true,
          uf: true,
          status: true,
          criadoEm: true,
          _count: {
            select: { contratacoes: true, tarefas: true },
          },
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.contratacao.findMany({
        where: {
          OR: [
            { evento: { organizadorId: usuarioId } },
            { perfilFornecedor: { usuarioId } },
          ],
        },
        select: {
          id: true,
          valor: true,
          status: true,
          sinalPagoEm: true,
          saldoPagoEm: true,
          repassadoEm: true,
          criadoEm: true,
          evento: {
            select: { id: true, nome: true, data: true },
          },
          perfilFornecedor: {
            select: { id: true, nomeComercial: true },
          },
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          OR: [
            { contratacao: { evento: { organizadorId: usuarioId } }, autor: PapelAvaliacao.ORGANIZADOR },
            { contratacao: { perfilFornecedor: { usuarioId } }, autor: PapelAvaliacao.FORNECEDOR },
          ],
        },
        select: {
          id: true,
          nota: true,
          comentario: true,
          revelada: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          OR: [
            { contratacao: { evento: { organizadorId: usuarioId } }, autor: PapelAvaliacao.FORNECEDOR },
            { contratacao: { perfilFornecedor: { usuarioId } }, autor: PapelAvaliacao.ORGANIZADOR },
          ],
        },
        select: {
          id: true,
          nota: true,
          comentario: true,
          revelada: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.denuncia.findMany({
        where: { denuncianteId: usuarioId },
        select: {
          id: true,
          alvo: true,
          alvoId: true,
          motivo: true,
          status: true,
          criadoEm: true,
          decididaEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.denuncia.findMany({
        where: {
          OR: [
            { alvoId: usuarioId },
            ...(usuario.perfilFornecedor ? [{ alvo: AlvoDenuncia.PERFIL_FORNECEDOR, alvoId: usuario.perfilFornecedor.id }] : []),
          ],
        },
        select: {
          id: true,
          alvo: true,
          alvoId: true,
          motivo: true,
          status: true,
          criadoEm: true,
          decididaEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.ocorrencia.findMany({
        where: {
          OR: [
            { autorId: usuarioId },
            { contratacao: { evento: { organizadorId: usuarioId } } },
            { contratacao: { perfilFornecedor: { usuarioId } } },
          ],
        },
        select: {
          id: true,
          protocolo: true,
          tipo: true,
          status: true,
          criadoEm: true,
          decididoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.sessaoUsuario.findMany({
        where: { usuarioId, revogadaEm: null },
        select: {
          id: true,
          dispositivo: true,
          ipMascarado: true,
          criadoEm: true,
          ultimaAtividadeEm: true,
        },
        orderBy: { ultimaAtividadeEm: 'desc' },
      }),
      this.prisma.registroAuditoria.findMany({
        where: {
          OR: [{ atorId: usuarioId }, { alvoId: usuarioId }],
        },
        select: {
          id: true,
          acao: true,
          alvoTipo: true,
          alvoId: true,
          ip: true,
          detalhes: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
        take: 20,
      }),
    ]);

    return {
      usuario,
      eventos,
      contratacoes,
      avaliacoesDadas,
      avaliacoesRecebidas,
      denuncias: {
        feitas: denunciasFeitas,
        recebidas: denunciasRecebidas,
      },
      ocorrencias,
      sessoesAtivas,
      auditoriaRecente,
      auditoria: auditoriaRecente,
    };
  }

  async obterFichaFornecedor(idOuUsuarioId: string) {
    const fornecedor = await this.prisma.perfilFornecedor.findFirst({
      where: {
        OR: [{ id: idOuUsuarioId }, { usuarioId: idOuUsuarioId }],
      },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true,
            email: true,
            telefone: true,
            bloqueadoEm: true,
            motivoBloqueio: true,
            criadoEm: true,
          },
        },
        servicos: {
          select: {
            id: true,
            categoria: true,
            titulo: true,
            precoBase: true,
            ativo: true,
          },
        },
        verificacao: {
          select: {
            status: true,
            cnpj: true,
            analisadoEm: true,
            motivoRejeicao: true,
          },
        },
      },
    });

    if (!fornecedor) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const perfilId = fornecedor.id;
    const usuarioId = fornecedor.usuarioId;

    const [
      contratacoes,
      avaliacoesRecebidas,
      avaliacoesDadas,
      denuncias,
      ocorrencias,
      sessoesAtivas,
      auditoriaRecente,
    ] = await Promise.all([
      this.prisma.contratacao.findMany({
        where: { perfilFornecedorId: perfilId },
        select: {
          id: true,
          valor: true,
          status: true,
          sinalPagoEm: true,
          saldoPagoEm: true,
          repassadoEm: true,
          criadoEm: true,
          evento: {
            select: {
              id: true,
              nome: true,
              data: true,
              cidade: true,
              uf: true,
              organizador: { select: { id: true, nome: true, email: true } },
            },
          },
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId: perfilId },
          autor: PapelAvaliacao.ORGANIZADOR,
        },
        select: {
          id: true,
          nota: true,
          comentario: true,
          revelada: true,
          ocultadaEm: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId: perfilId },
          autor: PapelAvaliacao.FORNECEDOR,
        },
        select: {
          id: true,
          nota: true,
          comentario: true,
          revelada: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.denuncia.findMany({
        where: {
          OR: [
            { alvo: AlvoDenuncia.PERFIL_FORNECEDOR, alvoId: perfilId },
            { alvoId: usuarioId },
          ],
        },
        select: {
          id: true,
          alvo: true,
          alvoId: true,
          motivo: true,
          status: true,
          criadoEm: true,
          decididaEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.ocorrencia.findMany({
        where: { contratacao: { perfilFornecedorId: perfilId } },
        select: {
          id: true,
          protocolo: true,
          tipo: true,
          status: true,
          criadoEm: true,
          decididoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
      }),
      this.prisma.sessaoUsuario.findMany({
        where: { usuarioId, revogadaEm: null },
        select: {
          id: true,
          dispositivo: true,
          ipMascarado: true,
          criadoEm: true,
          ultimaAtividadeEm: true,
        },
        orderBy: { ultimaAtividadeEm: 'desc' },
      }),
      this.prisma.registroAuditoria.findMany({
        where: {
          OR: [
            { atorId: usuarioId },
            { alvoId: perfilId },
            { alvoId: usuarioId },
          ],
        },
        select: {
          id: true,
          acao: true,
          alvoTipo: true,
          alvoId: true,
          ip: true,
          detalhes: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
        take: 20,
      }),
    ]);

    const totalNotas = avaliacoesRecebidas.reduce((s, a) => s + Number(a.nota), 0);
    const notaMedia = avaliacoesRecebidas.length > 0 ? Number((totalNotas / avaliacoesRecebidas.length).toFixed(2)) : null;

    const metricas = {
      totalContratacoes: contratacoes.length,
      contratacoesAtivas: contratacoes.filter((c) => c.status === 'ATIVA').length,
      totalAvaliacoes: avaliacoesRecebidas.length,
      notaMedia,
      totalOcorrencias: ocorrencias.length,
      totalDenuncias: denuncias.length,
    };

    return {
      fornecedor,
      perfil: fornecedor,
      servicos: fornecedor.servicos,
      metricas,
      contratacoes,
      avaliacoesRecebidas,
      avaliacoesDadas,
      denuncias,
      ocorrencias,
      sessoesAtivas,
      auditoriaRecente,
      auditoria: auditoriaRecente,
    };
  }

  async encerrarSessoesUsuario(usuarioId: string, adminId?: string): Promise<{ sucesso: boolean; sessoesEncerradas: number }> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const agora = new Date();
    const [resultadoRevogacao] = await this.prisma.$transaction([
      this.prisma.sessaoUsuario.updateMany({
        where: { usuarioId, revogadaEm: null },
        data: { revogadaEm: agora },
      }),
      this.prisma.usuario.update({
        where: { id: usuarioId },
        data: { versaoSessao: { increment: 1 } },
      }),
    ]);

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_SESSOES_ENCERRADAS,
      atorId: adminId,
      alvoTipo: 'usuario',
      alvoId: usuarioId,
      detalhes: {
        sessoesEncerradas: resultadoRevogacao.count,
        motivo: 'Encerramento administrativo de todas as sessões',
      },
    });

    return {
      sucesso: true,
      sessoesEncerradas: resultadoRevogacao.count,
    };
  }
}
