import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import PDFDocument from 'pdfkit';
import {
  AcaoAuditoria,
  TipoNotificacao,
  type Contrato,
  type Prisma,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { anonimizarIp, truncarUserAgent } from '../utils/anonimizar-ip.util';

@Injectable()
export class ContratosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  gerarTermosCanonicos(dados: {
    numero: string;
    organizadorNome: string;
    organizadorEmail: string;
    fornecedorNome: string;
    fornecedorEmail: string;
    fornecedorCnpj?: string | null;
    eventoNome: string;
    eventoData: Date | null;
    eventoLocal: string;
    servicoDescricao: string;
    valorTotal: number;
    valorSinal: number;
    percentualSinal: number;
    saldoRestante: number;
  }): { termos: string; hashSha256: string } {
    const dataFormatada = dados.eventoData
      ? dados.eventoData.toISOString().slice(0, 10)
      : 'A definir';

    const cnpjFormatado = dados.fornecedorCnpj ?? 'Não informado';

    const termos = [
      `INSTRUMENTO PARTICULAR DE PRESTAÇÃO DE SERVIÇOS PARA EVENTOS - CONTRATO Nº ${dados.numero}`,
      '',
      '1. DAS PARTES',
      `CONTRATANTE: ${dados.organizadorNome.trim()} (e-mail: ${dados.organizadorEmail.trim()}).`,
      `CONTRATADA: ${dados.fornecedorNome.trim()} (e-mail: ${dados.fornecedorEmail.trim()}, CNPJ: ${cnpjFormatado}).`,
      '',
      '2. DO OBJETO E DO EVENTO',
      `2.1. O presente instrumento tem por objeto a prestação de serviços para o evento "${dados.eventoNome.trim()}", a realizar-se em ${dataFormatada}, na localidade de ${dados.eventoLocal.trim()}.`,
      `2.2. Descrição detalhada dos serviços: ${dados.servicoDescricao.trim()}.`,
      '',
      '3. DO PREÇO E DAS CONDIÇÕES DE PAGAMENTO',
      `3.1. Pela prestação dos serviços contratados, o CONTRATANTE pagará o valor total de R$ ${dados.valorTotal.toFixed(2)}.`,
      `3.2. SINAL / PRÉ-RESERVA: Pagamento inicial de R$ ${dados.valorSinal.toFixed(2)} (${dados.percentualSinal}% do valor total), mantido sob custódia pela plataforma Combina até a prestação dos serviços.`,
      `3.3. SALDO RESTANTE: R$ ${dados.saldoRestante.toFixed(2)}, com quitação conforme os prazos e condições pactuados.`,
      '',
      '4. DA POLÍTICA DE CANCELAMENTO E REEMBOLSO',
      '4.1. Cancelamento solicitado pelo CONTRATANTE com 7 (sete) ou mais dias de antecedência da data do evento confere direito a reembolso de 100% dos valores pagos.',
      '4.2. Cancelamento solicitado pelo CONTRATANTE com menos de 7 (sete) dias de antecedência da data do evento confere direito a reembolso de 50% dos valores pagos.',
      '4.3. Cancelamento motivado pela CONTRATADA implica em reembolso de 100% dos valores pagos ao CONTRATANTE a qualquer momento, além de registro de penalidade no perfil da CONTRATADA.',
      '4.4. Não é permitido o cancelamento de contratações após a realização da data do evento.',
      '',
      '5. DO ACEITE ELETRÔNICO E DA INTEGRIDADE',
      '5.1. As partes celebram este contrato em meio estritamente eletrônico na plataforma Combina, com carimbo de data/hora, endereço IP e identificador criptográfico SHA-256.',
      '5.2. O presente contrato torna-se imutável e irretratável a partir do primeiro aceite eletrônico registrado.',
    ].join('\n');

    const hashSha256 = crypto.createHash('sha256').update(termos, 'utf8').digest('hex');

    return { termos, hashSha256 };
  }

  async criarContratoParaContratacao(
    contratacaoId: string,
    txClient?: Prisma.TransactionClient,
  ): Promise<Contrato> {
    const prisma = txClient ?? this.prisma;

    const contratacao = await prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: {
          include: {
            organizador: true,
          },
        },
        perfilFornecedor: {
          include: {
            usuario: true,
            verificacao: true,
          },
        },
        proposta: true,
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const numero = `CT-${ano}${mes}-${contratacao.id.slice(0, 8).toUpperCase()}`;

    const { termos, hashSha256 } = this.gerarTermosCanonicos({
      numero,
      organizadorNome: contratacao.evento.organizador.nome,
      organizadorEmail: contratacao.evento.organizador.email,
      fornecedorNome: contratacao.perfilFornecedor.nomeComercial,
      fornecedorEmail: contratacao.perfilFornecedor.usuario.email,
      fornecedorCnpj: contratacao.perfilFornecedor.verificacao?.cnpj ?? null,
      eventoNome: contratacao.evento.nome,
      eventoData: contratacao.evento.data,
      eventoLocal: `${contratacao.evento.cidade}/${contratacao.evento.uf}`,
      servicoDescricao: contratacao.proposta.descricao,
      valorTotal: Number(contratacao.valor),
      valorSinal: Number(contratacao.valorSinal),
      percentualSinal: contratacao.percentualSinal,
      saldoRestante: Number(contratacao.saldoRestante),
    });

    return prisma.contrato.upsert({
      where: { contratacaoId },
      update: {}, // imutável se já existir
      create: {
        contratacaoId,
        numero,
        hashSha256,
        termos,
      },
    });
  }

  async obterOuCriarContrato(contratacaoId: string): Promise<Contrato> {
    const existente = await this.prisma.contrato.findUnique({
      where: { contratacaoId },
    });
    if (existente) {
      return existente;
    }
    return this.criarContratoParaContratacao(contratacaoId);
  }

  private async validarAcessoPartesOuFalhar(usuarioId: string, contratacaoId: string) {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: { select: { organizadorId: true, nome: true } },
        perfilFornecedor: { select: { usuarioId: true, nomeComercial: true } },
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const ehOrganizador = contratacao.evento.organizadorId === usuarioId;
    const ehFornecedor = contratacao.perfilFornecedor.usuarioId === usuarioId;

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Contratação não encontrada');
    }

    return { contratacao, ehOrganizador, ehFornecedor };
  }

  async buscarContratoPorId(usuarioId: string, contratacaoId: string) {
    const { contratacao, ehOrganizador, ehFornecedor } = await this.validarAcessoPartesOuFalhar(
      usuarioId,
      contratacaoId,
    );

    const contrato = await this.obterOuCriarContrato(contratacaoId);

    return {
      id: contrato.id,
      contratacaoId: contrato.contratacaoId,
      numero: contrato.numero,
      hashSha256: contrato.hashSha256,
      termos: contrato.termos,
      aceiteOrganizadorEm: contrato.aceiteOrganizadorEm,
      aceiteOrganizadorIp: contrato.aceiteOrganizadorIp,
      aceiteOrganizadorUserAgent: contrato.aceiteOrganizadorUserAgent,
      aceiteFornecedorEm: contrato.aceiteFornecedorEm,
      aceiteFornecedorIp: contrato.aceiteFornecedorIp,
      aceiteFornecedorUserAgent: contrato.aceiteFornecedorUserAgent,
      criadoEm: contrato.criadoEm,
      meuAceite: ehOrganizador ? contrato.aceiteOrganizadorEm !== null : contrato.aceiteFornecedorEm !== null,
    };
  }

  async aceitarContrato(
    usuarioId: string,
    contratacaoId: string,
    ipBruto?: string | string[] | null,
    userAgentBruto?: string | null,
  ): Promise<Contrato> {
    const { contratacao, ehOrganizador, ehFornecedor } = await this.validarAcessoPartesOuFalhar(
      usuarioId,
      contratacaoId,
    );

    const contrato = await this.obterOuCriarContrato(contratacaoId);

    if (ehOrganizador && contrato.aceiteOrganizadorEm) {
      throw new ConflictException('Você já aceitou este contrato');
    }

    if (ehFornecedor && contrato.aceiteFornecedorEm) {
      throw new ConflictException('Você já aceitou este contrato');
    }

    const agora = new Date();
    const ip = anonimizarIp(ipBruto);
    const userAgent = truncarUserAgent(userAgentBruto);

    const dataUpdate: Prisma.ContratoUpdateInput = ehOrganizador
      ? {
          aceiteOrganizadorEm: agora,
          aceiteOrganizadorIp: ip,
          aceiteOrganizadorUserAgent: userAgent,
        }
      : {
          aceiteFornecedorEm: agora,
          aceiteFornecedorIp: ip,
          aceiteFornecedorUserAgent: userAgent,
        };

    const contratoAtualizado = await this.prisma.contrato.update({
      where: { id: contrato.id },
      data: dataUpdate,
    });

    await this.auditoria.registrar({
      acao: 'CONTRATO_ACEITO' as AcaoAuditoria,
      atorId: usuarioId,
      alvoTipo: 'contrato',
      alvoId: contrato.id,
      detalhes: {
        contratacaoId,
        papel: ehOrganizador ? 'ORGANIZADOR' : 'FORNECEDOR',
        numeroContrato: contrato.numero,
        hashSha256: contrato.hashSha256,
        ip,
      },
    });

    const destinoNotificacao = ehOrganizador
      ? contratacao.perfilFornecedor.usuarioId
      : contratacao.evento.organizadorId;

    await this.notificacoes.notificar({
      usuarioId: destinoNotificacao,
      tipo: 'CONTRATO_ACEITO' as TipoNotificacao,
      titulo: 'Contrato aceito',
      mensagem: `${ehOrganizador ? 'O organizador' : 'O fornecedor'} aceitou eletronicamente o contrato Nº ${contrato.numero}.`,
      link: `/contratacoes/${contratacaoId}`,
    });

    return contratoAtualizado;
  }

  async gerarPdfBuffer(usuarioId: string, contratacaoId: string): Promise<Buffer> {
    await this.validarAcessoPartesOuFalhar(usuarioId, contratacaoId);

    const contrato = await this.obterOuCriarContrato(contratacaoId);

    return new Promise<Buffer>((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: 40,
          info: {
            Title: `Contrato ${contrato.numero}`,
            Author: 'Combina Plataforma de Eventos',
            Subject: 'Contrato de Prestação de Serviços',
          },
        });

        const buffers: Buffer[] = [];
        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', (err) => reject(err));

        // Cabeçalho institucional
        doc
          .fillColor('#1E293B')
          .fontSize(18)
          .font('Helvetica-Bold')
          .text('COMBINA — PLATAFORMA DE EVENTOS', { align: 'center' });

        doc
          .fontSize(11)
          .font('Helvetica')
          .fillColor('#64748B')
          .text('Instrumento Particular de Prestação de Serviços para Eventos', {
            align: 'center',
          });

        doc.moveDown(0.5);
        doc
          .strokeColor('#CBD5E1')
          .lineWidth(1)
          .moveTo(40, doc.y)
          .lineTo(555, doc.y)
          .stroke();

        doc.moveDown(1);

        // Identificação e Integridade
        doc
          .fillColor('#0F172A')
          .fontSize(10)
          .font('Helvetica-Bold')
          .text(`CONTRATO Nº: ${contrato.numero}`);

        doc
          .fillColor('#475569')
          .fontSize(8)
          .font('Courier')
          .text(`HASH SHA-256: ${contrato.hashSha256}`);

        doc.moveDown(1);

        // Conteúdo dos termos
        doc
          .fillColor('#1E293B')
          .fontSize(9)
          .font('Helvetica')
          .text(contrato.termos, {
            align: 'justify',
            lineGap: 2.5,
          });

        doc.moveDown(1.5);

        // Bloco de Assinaturas Eletrônicas
        doc
          .strokeColor('#CBD5E1')
          .lineWidth(1)
          .moveTo(40, doc.y)
          .lineTo(555, doc.y)
          .stroke();

        doc.moveDown(1);

        doc
          .fillColor('#0F172A')
          .fontSize(11)
          .font('Helvetica-Bold')
          .text('REGISTRO DE ACEITES ELETRÔNICOS', { align: 'center' });

        doc.moveDown(0.5);

        const yAssinaturas = doc.y;

        // Coluna Contratante
        doc
          .fontSize(9)
          .font('Helvetica-Bold')
          .fillColor('#1E293B')
          .text('Pelo CONTRATANTE (Organizador):', 50, yAssinaturas);

        if (contrato.aceiteOrganizadorEm) {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#059669')
            .text(`[✓] ACEITO ELETRONICAMENTE`, 50, yAssinaturas + 15)
            .fillColor('#334155')
            .text(
              `Data: ${contrato.aceiteOrganizadorEm.toISOString().replace('T', ' ').slice(0, 19)} UTC`,
              50,
              yAssinaturas + 27,
            )
            .text(`IP: ${contrato.aceiteOrganizadorIp ?? 'xxx'}`, 50, yAssinaturas + 39)
            .text(
              `Dispositivo: ${(contrato.aceiteOrganizadorUserAgent ?? 'N/D').slice(0, 40)}`,
              50,
              yAssinaturas + 51,
            );
        } else {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#DC2626')
            .text('[ ] Aguardando aceite eletrônico', 50, yAssinaturas + 15);
        }

        // Coluna Contratada
        doc
          .fontSize(9)
          .font('Helvetica-Bold')
          .fillColor('#1E293B')
          .text('Pela CONTRATADA (Fornecedor):', 310, yAssinaturas);

        if (contrato.aceiteFornecedorEm) {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#059669')
            .text(`[✓] ACEITO ELETRONICAMENTE`, 310, yAssinaturas + 15)
            .fillColor('#334155')
            .text(
              `Data: ${contrato.aceiteFornecedorEm.toISOString().replace('T', ' ').slice(0, 19)} UTC`,
              310,
              yAssinaturas + 27,
            )
            .text(`IP: ${contrato.aceiteFornecedorIp ?? 'xxx'}`, 310, yAssinaturas + 39)
            .text(
              `Dispositivo: ${(contrato.aceiteFornecedorUserAgent ?? 'N/D').slice(0, 40)}`,
              310,
              yAssinaturas + 51,
            );
        } else {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#DC2626')
            .text('[ ] Aguardando aceite eletrônico', 310, yAssinaturas + 15);
        }

        doc.moveDown(5);

        doc
          .fillColor('#94A3B8')
          .fontSize(7)
          .font('Helvetica')
          .text(
            'Documento gerado e autenticado pela plataforma Combina nos termos da legislação brasileira vigente.',
            40,
            780,
            { align: 'center', width: 515 },
          );

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}
