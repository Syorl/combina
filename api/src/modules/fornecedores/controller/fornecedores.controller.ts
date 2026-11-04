import { Throttle } from '@nestjs/throttler';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario, SituacaoRespostaMudancaData, type PerfilFornecedor } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { JwtOpcionalGuard } from '../../../shared/guards/jwt-opcional.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarPerfilFornecedorDto } from '../dto/atualizar-perfil-fornecedor.dto';
import { ConsultaDisponibilidadeDto } from '../dto/consulta-disponibilidade.dto';
import { FiltroExtratoFinanceiroDto } from '../dto/extrato-financeiro.dto';
import { FiltroMarketplaceDto } from '../dto/filtro-marketplace.dto';
import { FiltroMetricasFornecedorDto } from '../dto/filtro-metricas-fornecedor.dto';
import { SolicitarVerificacaoDto } from '../dto/solicitar-verificacao.dto';
import { ResponderMudancaDataDto } from '../../eventos/dto/responder-mudanca-data.dto';
import { MudancaDataService } from '../../eventos/service/mudanca-data.service';
import type { FornecedorPublico } from '../repository/fornecedores.repository';
import { AgendaFornecedorService } from '../service/agenda-fornecedor.service';
import { FinanceiroFornecedorService } from '../service/financeiro-fornecedor.service';
import { FornecedoresService } from '../service/fornecedores.service';
import { MetricasFornecedorService } from '../service/metricas-fornecedor.service';
import { PacotesFornecedorService } from '../service/pacotes-fornecedor.service';
import { VerificacaoFornecedorService } from '../service/verificacao-fornecedor.service';

@Controller('fornecedores')
export class FornecedoresController {
  constructor(
    private readonly fornecedores: FornecedoresService,
    private readonly agenda: AgendaFornecedorService,
    private readonly mudancaData: MudancaDataService,
    private readonly financeiro: FinanceiroFornecedorService,
    private readonly metricas: MetricasFornecedorService,
    private readonly verificacao: VerificacaoFornecedorService,
    private readonly pacotes: PacotesFornecedorService,
  ) {}

  @Put('meu-perfil')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  atualizarMeuPerfil(
    @Req() req: RequestAutenticada,
    @Body() dto: AtualizarPerfilFornecedorDto,
  ): Promise<PerfilFornecedor> {
    return this.fornecedores.atualizarMeuPerfil(req.usuario.id, dto);
  }

  @Get('meu-perfil')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  buscarMeuPerfil(@Req() req: RequestAutenticada): Promise<PerfilFornecedor> {
    return this.fornecedores.buscarMeuPerfil(req.usuario.id);
  }

  @Get('financeiro')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  obterResumoFinanceiro(@Req() req: RequestAutenticada) {
    return this.financeiro.obterResumo(req.usuario.id);
  }

  @Get('financeiro/extrato')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  listarExtratoFinanceiro(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroExtratoFinanceiroDto,
  ) {
    return this.financeiro.listarExtrato(req.usuario.id, filtro);
  }

  @Get('me/metricas')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  obterMinhasMetricas(
    @Req() req: RequestAutenticada,
    @Query() query: FiltroMetricasFornecedorDto,
  ) {
    const periodo = query.periodo || query.dias || '30d';
    return this.metricas.obterMetricas(req.usuario.id, periodo);
  }

  @Get('metricas')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  obterMetricas(
    @Req() req: RequestAutenticada,
    @Query() query: FiltroMetricasFornecedorDto,
  ) {
    const periodo = query.periodo || query.dias || '30d';
    return this.metricas.obterMetricas(req.usuario.id, periodo);
  }

  @Get('verificacao')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  obterStatusVerificacao(@Req() req: RequestAutenticada) {
    return this.verificacao.obterStatus(req.usuario.id);
  }

  @Post('verificacao')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  solicitarVerificacao(
    @Req() req: RequestAutenticada,
    @Body() dto: SolicitarVerificacaoDto,
  ) {
    return this.verificacao.solicitar(req.usuario.id, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  listarMarketplace(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroMarketplaceDto,
  ): Promise<RespostaPaginada<FornecedorPublico>> {
    return this.fornecedores.listarMarketplace(filtro, req.usuario?.id);
  }

  @Get(':id/disponibilidade')
  verificarDisponibilidade(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConsultaDisponibilidadeDto,
  ) {
    if (query.mes) {
      return this.agenda.obterDisponibilidadePublicaMes(id, query.mes);
    }
    if (query.data) {
      return this.agenda.verificarDisponibilidade(id, new Date(query.data));
    }
    const mesAtual = new Date().toISOString().slice(0, 7);
    return this.agenda.obterDisponibilidadePublicaMes(id, mesAtual);
  }

  @Get(':id/pacotes')
  listarPacotesPublicos(@Param('id', ParseUUIDPipe) id: string) {
    return this.pacotes.listarPublicos(id);
  }

  @Post(':id/visitas')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtOpcionalGuard)
  registrarVisitas(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.metricas.registrarVisita(id, req.usuario?.id);
  }

  @Post(':id/visita')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtOpcionalGuard)
  registrarVisita(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.metricas.registrarVisita(id, req.usuario?.id);
  }

  @Post(':id/visualizacoes')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtOpcionalGuard)
  registrarVisualizacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.metricas.registrarVisita(id, req.usuario?.id);
  }

  @Get('pedidos-mudanca-data')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  listarPedidosMudancaData(
    @Req() req: RequestAutenticada,
    @Query('situacao') situacao?: SituacaoRespostaMudancaData,
  ) {
    return this.mudancaData.listarPedidosPorFornecedor(req.usuario.id, situacao);
  }

  @Get('pedidos-mudanca-data/:id')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  buscarPedidoMudancaDataPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.mudancaData.buscarPedidoPorId(req.usuario.id, id);
  }

  @Post('pedidos-mudanca-data/:id/responder')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  responderMudancaData(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResponderMudancaDataDto,
  ) {
    return this.mudancaData.responder(req.usuario.id, id, dto);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  buscarPublicoPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<FornecedorPublico> {
    return this.fornecedores.buscarPublicoPorId(id, req.usuario?.id);
  }
}
