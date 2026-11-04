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
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario, type Denuncia } from '../../../generated/prisma/client';
import { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import {
  JwtAuthGuard,
  type RequestAutenticada,
} from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { DecidirDenunciaDto } from '../dto/decidir-denuncia.dto';
import { FiltroDenunciasAdminDto } from '../dto/filtro-denuncias-admin.dto';
import { FiltroFilaAdminDto } from '../dto/filtro-fila-admin.dto';
import { FiltroMetricasAdminDto } from '../dto/filtro-metricas-admin.dto';
import { DecidirVerificacaoDto } from '../../fornecedores/dto/decidir-verificacao.dto';
import { VerificacaoFornecedorService } from '../../fornecedores/service/verificacao-fornecedor.service';
import { MetricasAdminResultado, ResumoAdmin } from '../repository/moderacao.repository';
import {
  ItemDenunciaAdmin,
  ModeracaoService,
} from '../service/moderacao.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class ModeracaoController {
  constructor(
    private readonly moderacaoService: ModeracaoService,
    private readonly verificacaoService: VerificacaoFornecedorService,
  ) {}

  @Get('fila')
  obterFila(@Query() filtros: FiltroFilaAdminDto) {
    return this.moderacaoService.obterFilaUnificada(filtros);
  }

  @Post('verificacoes/:id/decidir')
  @HttpCode(HttpStatus.OK)
  decidirVerificacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecidirVerificacaoDto,
  ) {
    return this.verificacaoService.decidir(id, req.usuario.id, dto);
  }

  @Get('denuncias')
  listarDenuncias(
    @Query() filtros: FiltroDenunciasAdminDto,
  ): Promise<RespostaPaginada<ItemDenunciaAdmin>> {
    return this.moderacaoService.listarDenuncias(filtros);
  }

  @Post('denuncias/:id/decidir')
  @HttpCode(HttpStatus.OK)
  decidir(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecidirDenunciaDto,
  ): Promise<Denuncia> {
    return this.moderacaoService.decidirDenuncia(req.usuario.id, id, dto);
  }

  @Post('moderacao/avaliacoes/:id/restaurar')
  @HttpCode(HttpStatus.OK)
  restaurarAvaliacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    return this.moderacaoService.restaurarAvaliacao(id, req.usuario.id);
  }

  @Post('moderacao/mensagens/:id/restaurar')
  @HttpCode(HttpStatus.OK)
  restaurarMensagem(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    return this.moderacaoService.restaurarMensagem(id, req.usuario.id);
  }

  @Get('resumo')
  obterResumo(): Promise<ResumoAdmin> {
    return this.moderacaoService.obterResumo();
  }

  @Get('metricas')
  obterMetricas(@Query() filtro: FiltroMetricasAdminDto): Promise<MetricasAdminResultado> {
    const periodo = filtro.periodo || filtro.dias || '30d';
    return this.moderacaoService.obterMetricas(periodo);
  }
}
