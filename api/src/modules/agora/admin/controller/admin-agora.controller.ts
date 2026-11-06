import {
  Body,
  Controller,
  Get,
  Header,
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
import { PerfilUsuario } from '../../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../../shared/guards/perfis.guard';
import { AdvertirFornecedorAgoraDto } from '../dto/advertir-fornecedor-agora.dto';
import { ExportarAgoraFiltroDto } from '../dto/exportar-agora-filtro.dto';
import {
  AdminAgoraService,
  type MetricasAgora,
  type PainelAoVivoAgora,
  type QualidadeAgora,
} from '../service/admin-agora.service';

@Controller('admin/agora')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminAgoraController {
  constructor(private readonly adminAgoraService: AdminAgoraService) {}

  @Get('ao-vivo')
  obterAoVivo(): Promise<PainelAoVivoAgora> {
    return this.adminAgoraService.obterAoVivo();
  }

  @Get('metricas')
  obterMetricas(): Promise<MetricasAgora> {
    return this.adminAgoraService.obterMetricas();
  }

  @Get('qualidade')
  obterQualidade(): Promise<QualidadeAgora> {
    return this.adminAgoraService.obterQualidade();
  }

  @Post('fornecedores/:id/advertir')
  @HttpCode(HttpStatus.OK)
  advertirFornecedor(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdvertirFornecedorAgoraDto,
  ): Promise<{ mensagem: string }> {
    return this.adminAgoraService.advertirFornecedor(req.usuario.id, id, dto);
  }

  @Post('fornecedores/:id/pausar')
  @HttpCode(HttpStatus.OK)
  pausarFornecedor(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto?: AdvertirFornecedorAgoraDto,
  ): Promise<{ mensagem: string }> {
    return this.adminAgoraService.pausarFornecedor(req.usuario.id, id, dto?.motivo);
  }

  @Post('ofertas/:id/encerrar')
  @HttpCode(HttpStatus.OK)
  encerrarOferta(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ mensagem: string }> {
    return this.adminAgoraService.encerrarOferta(req.usuario.id, id);
  }

  @Post('avaliacoes/:id/ocultar')
  @HttpCode(HttpStatus.OK)
  ocultarAvaliacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ mensagem: string }> {
    return this.adminAgoraService.ocultarAvaliacao(req.usuario.id, id);
  }

  @Get('exportar')
  async exportar(
    @Req() req: RequestAutenticada,
    @Query() filtro: ExportarAgoraFiltroDto,
    @Res() res: Response,
  ): Promise<void> {
    const { csv, nomeArquivo } = await this.adminAgoraService.exportarCsv(
      req.usuario.id,
      filtro.tipo,
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
    res.status(HttpStatus.OK).send(csv);
  }
}
