import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { PagarSaldoDto } from '../dto/pagar-saldo.dto';
import { PagarSinalDto } from '../dto/pagar-sinal.dto';
import { PedirSubstitutosDto } from '../dto/pedir-substitutos.dto';
import type { ContratacaoProjetada } from '../repository/contratacao.select';
import type { ContratacaoComRelacoes } from '../repository/contratacoes.repository';
import { ContratacoesService } from '../service/contratacoes.service';
import { ContratosService } from '../service/contratos.service';

@Controller('contratacoes')
@UseGuards(JwtAuthGuard)
export class ContratacoesController {
  constructor(
    private readonly contratacoes: ContratacoesService,
    private readonly contratosService: ContratosService,
  ) {}

  @Get()
  listar(
    @Req() req: RequestAutenticada,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<ContratacaoComRelacoes>> {
    return this.contratacoes.listar(req.usuario.id, req.usuario.perfil, paginacao);
  }

  @Get('meus-creditos')
  listarMeusCreditos(@Req() req: RequestAutenticada) {
    return this.contratacoes.listarMeusCreditos(req.usuario.id);
  }

  @Get(':id')
  buscarPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ContratacaoComRelacoes> {
    return this.contratacoes.buscarPorId(req.usuario.id, id);
  }

  @Post(':id/pagar-sinal')
  @HttpCode(HttpStatus.OK)
  pagarSinal(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PagarSinalDto,
  ): Promise<ContratacaoProjetada> {
    return this.contratacoes.pagarSinal(req.usuario.id, id, dto);
  }

  @Post(':id/pagar-saldo')
  @HttpCode(HttpStatus.OK)
  pagarSaldo(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PagarSaldoDto,
  ): Promise<ContratacaoProjetada> {
    return this.contratacoes.pagarSaldo(req.usuario.id, id, dto);
  }

  @Get(':id/substitutos')
  buscarSubstitutos(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.contratacoes.buscarSubstitutos(req.usuario.id, id);
  }

  @Post(':id/pedir-substitutos')
  @HttpCode(HttpStatus.CREATED)
  pedirSubstitutos(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PedirSubstitutosDto,
  ) {
    return this.contratacoes.pedirSubstitutos(req.usuario.id, id, dto);
  }

  @Get(':id/contrato.pdf')
  async baixarContratoPdf(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const pdfBuffer = await this.contratosService.gerarPdfBuffer(req.usuario.id, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="contrato-${id}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.end(pdfBuffer);
  }

  @Post(':id/contrato/aceitar')
  @HttpCode(HttpStatus.OK)
  aceitarContrato(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    // Usa req.ip (calculado pelo Express conforme TRUST_PROXY), nunca o X-Forwarded-For cru forjável.
    const ip = req.ip;
    const userAgent = req.headers['user-agent'];
    return this.contratosService.aceitarContrato(req.usuario.id, id, ip, userAgent);
  }

  @Get(':id/contrato')
  buscarContrato(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.contratosService.buscarContratoPorId(req.usuario.id, id);
  }
}
