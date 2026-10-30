import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import {
  JwtAuthGuard,
  type RequestAutenticada,
} from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarGastoManualDto } from '../dto/atualizar-gasto-manual.dto';
import { CriarGastoManualDto } from '../dto/criar-gasto-manual.dto';
import { DefinirOrcamentoDto } from '../dto/definir-orcamento.dto';
import {
  GastoManualProjetado,
} from '../repository/orcamento.repository';
import {
  OrcamentoService,
  ResumoOrcamento,
} from '../service/orcamento.service';

@Controller('eventos/:eventoId')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class OrcamentoController {
  constructor(private readonly orcamentoService: OrcamentoService) {}

  @Put('orcamento')
  definir(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Body() dto: DefinirOrcamentoDto,
  ): Promise<ResumoOrcamento> {
    return this.orcamentoService.definirOrcamento(req.usuario.id, eventoId, dto);
  }

  @Get('orcamento')
  obter(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
  ): Promise<ResumoOrcamento> {
    return this.orcamentoService.obterOrcamento(req.usuario.id, eventoId);
  }

  @Post('gastos')
  criarGasto(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Body() dto: CriarGastoManualDto,
  ): Promise<GastoManualProjetado> {
    return this.orcamentoService.criarGasto(req.usuario.id, eventoId, dto);
  }

  @Get('gastos')
  listarGastos(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
  ): Promise<GastoManualProjetado[]> {
    return this.orcamentoService.listarGastos(req.usuario.id, eventoId);
  }

  @Patch('gastos/:gastoId')
  atualizarGasto(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('gastoId', ParseUUIDPipe) gastoId: string,
    @Body() dto: AtualizarGastoManualDto,
  ): Promise<GastoManualProjetado> {
    return this.orcamentoService.atualizarGasto(
      req.usuario.id,
      eventoId,
      gastoId,
      dto,
    );
  }

  @Delete('gastos/:gastoId')
  @HttpCode(HttpStatus.OK)
  excluirGasto(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('gastoId', ParseUUIDPipe) gastoId: string,
  ): Promise<{ id: string }> {
    return this.orcamentoService.excluirGasto(req.usuario.id, eventoId, gastoId);
  }
}
