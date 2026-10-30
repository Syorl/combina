import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario, type Evento } from '../../../generated/prisma/client';
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarEventoDto } from '../dto/atualizar-evento.dto';
import { ConfirmarMudancaDataDto } from '../dto/confirmar-mudanca-data.dto';
import { CriarEventoDto } from '../dto/criar-evento.dto';
import { SalvarRascunhoEventoDto } from '../dto/salvar-rascunho-evento.dto';
import { SolicitarMudancaDataDto } from '../dto/solicitar-mudanca-data.dto';
import { EquipeService } from '../../equipe/service/equipe.service';
import { EventosService } from '../service/eventos.service';
import { MudancaDataService } from '../service/mudanca-data.service';

@Controller('eventos')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class EventosController {
  constructor(
    private readonly eventos: EventosService,
    private readonly equipe: EquipeService,
    private readonly mudancaData: MudancaDataService,
  ) {}

  @Post()
  criar(@Req() req: RequestAutenticada, @Body() dto: CriarEventoDto): Promise<Evento> {
    return this.eventos.criar(req.usuario.id, dto);
  }

  @Post('rascunho')
  @HttpCode(HttpStatus.OK)
  salvarRascunho(
    @Req() req: RequestAutenticada,
    @Body() dto: SalvarRascunhoEventoDto,
  ): Promise<Evento> {
    return this.eventos.salvarRascunho(req.usuario.id, dto);
  }

  @Get('rascunho/:id')
  buscarRascunho(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Evento> {
    return this.eventos.buscarRascunho(req.usuario.id, id);
  }

  @Post('rascunho/:id/publicar')
  @HttpCode(HttpStatus.OK)
  publicarRascunho(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Evento> {
    return this.eventos.publicarRascunho(req.usuario.id, id);
  }

  @Get()
  listar(@Req() req: RequestAutenticada, @Query() paginacao: PaginacaoDto): Promise<RespostaPaginada<Evento>> {
    return this.eventos.listar(req.usuario.id, paginacao);
  }

  /** Declarada antes de `:id` para não ser tomada como id. */
  @Get('equipe')
  listarDaEquipe(@Req() req: RequestAutenticada) {
    return this.equipe.listarEventosDaEquipe(req.usuario.id);
  }

  @Get(':id/dashboard')
  obterDashboard(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.eventos.obterDashboard(req.usuario.id, id);
  }

  @Get(':id')
  buscarPorId(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<Evento> {
    return this.eventos.buscarPorId(req.usuario.id, id);
  }

  @Patch(':id')
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarEventoDto,
  ): Promise<Evento> {
    return this.eventos.atualizar(req.usuario.id, id, dto);
  }

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<Evento> {
    return this.eventos.cancelar(req.usuario.id, id);
  }

  @Post(':id/solicitar-alteracao-data')
  solicitarAlteracaoData(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SolicitarMudancaDataDto,
  ) {
    return this.mudancaData.solicitarAlteracaoData(req.usuario.id, id, dto);
  }

  @Post(':id/confirmar-alteracao-data')
  @HttpCode(HttpStatus.OK)
  confirmarAlteracaoData(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmarMudancaDataDto,
  ) {
    return this.mudancaData.confirmarAlteracaoData(req.usuario.id, id, dto);
  }

  @Get(':id/solicitacao-mudanca-data')
  buscarSolicitacaoMudancaData(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.mudancaData.buscarSolicitacaoPendente(req.usuario.id, id);
  }
}
