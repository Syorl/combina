import {
  Body,
  Controller,
  Delete,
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
import { PerfilUsuario, type Solicitacao } from '../../../generated/prisma/client';
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { CriarSolicitacaoDto } from '../dto/criar-solicitacao.dto';
import { FiltroSolicitacoesEnviadasDto } from '../dto/filtro-solicitacoes-enviadas.dto';
import { RecusarSolicitacaoDto } from '../dto/recusar-solicitacao.dto';
import type { SolicitacaoComRelacoes } from '../repository/solicitacoes.repository';
import { SolicitacoesService, type SolicitacaoDetalhe, type SolicitacaoParaFornecedor } from '../service/solicitacoes.service';

@Controller('solicitacoes')
export class SolicitacoesController {
  constructor(private readonly solicitacoes: SolicitacoesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  criar(@Req() req: RequestAutenticada, @Body() dto: CriarSolicitacaoDto): Promise<Solicitacao> {
    return this.solicitacoes.criar(req.usuario.id, dto);
  }

  @Get('enviadas')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  listarEnviadas(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroSolicitacoesEnviadasDto,
  ): Promise<RespostaPaginada<SolicitacaoComRelacoes>> {
    return this.solicitacoes.listarEnviadas(req.usuario.id, filtro);
  }

  @Get('recebidas')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  listarRecebidas(
    @Req() req: RequestAutenticada,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<SolicitacaoParaFornecedor>> {
    return this.solicitacoes.listarRecebidas(req.usuario.id, paginacao);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  buscarPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SolicitacaoDetalhe> {
    return this.solicitacoes.buscarPorId(req.usuario.id, id);
  }

  @Get(':id/silenciar')
  @UseGuards(JwtAuthGuard)
  obterEstadoSilenciada(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ silenciada: boolean }> {
    return this.solicitacoes.obterEstadoSilenciada(req.usuario.id, id);
  }

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  cancelar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<Solicitacao> {
    return this.solicitacoes.cancelar(req.usuario.id, id);
  }

  @Post(':id/recusar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  recusar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecusarSolicitacaoDto,
  ): Promise<Solicitacao> {
    return this.solicitacoes.recusar(req.usuario.id, id, dto?.motivo);
  }

  @Post(':id/silenciar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  silenciar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ silenciada: boolean }> {
    return this.solicitacoes.silenciar(req.usuario.id, id);
  }

  @Delete(':id/silenciar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  desilenciar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ silenciada: boolean }> {
    return this.solicitacoes.desilenciar(req.usuario.id, id);
  }
}
