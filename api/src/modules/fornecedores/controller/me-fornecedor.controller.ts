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
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarPacoteDto } from '../dto/atualizar-pacote.dto';
import { BloquearAgendaDto } from '../dto/bloquear-agenda.dto';
import { CriarPacoteDto } from '../dto/criar-pacote.dto';
import { SolicitarVerificacaoDto } from '../dto/solicitar-verificacao.dto';
import { AgendaFornecedorService } from '../service/agenda-fornecedor.service';
import { PacotesFornecedorService } from '../service/pacotes-fornecedor.service';
import { VerificacaoFornecedorService } from '../service/verificacao-fornecedor.service';

@Controller('fornecedores/me')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class MeFornecedorController {
  constructor(
    private readonly agenda: AgendaFornecedorService,
    private readonly pacotes: PacotesFornecedorService,
    private readonly verificacao: VerificacaoFornecedorService,
  ) {}

  // ===================== AGENDA =====================

  @Get('agenda')
  listarAgenda(@Req() req: RequestAutenticada) {
    return this.agenda.listarBloqueios(req.usuario.id);
  }

  @Post('agenda')
  @HttpCode(HttpStatus.CREATED)
  bloquearAgenda(
    @Req() req: RequestAutenticada,
    @Body() dto: BloquearAgendaDto,
  ) {
    return this.agenda.bloquearData(req.usuario.id, dto);
  }

  @Delete('agenda/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removerBloqueioAgenda(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.agenda.desbloquearData(req.usuario.id, id);
  }

  // ===================== PACOTES =====================

  @Get('pacotes')
  listarPacotes(@Req() req: RequestAutenticada) {
    return this.pacotes.listarPorFornecedor(req.usuario.id);
  }

  @Post('pacotes')
  @HttpCode(HttpStatus.CREATED)
  criarPacote(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarPacoteDto,
  ) {
    return this.pacotes.criar(req.usuario.id, dto);
  }

  @Get('pacotes/:id')
  buscarPacotePorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pacotes.buscarPorId(req.usuario.id, id);
  }

  @Put('pacotes/:id')
  atualizarPacote(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarPacoteDto,
  ) {
    return this.pacotes.atualizar(req.usuario.id, id, dto);
  }

  @Delete('pacotes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removerPacote(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.pacotes.remover(req.usuario.id, id);
  }

  // ===================== VERIFICAÇÃO =====================

  @Get('verificacao')
  obterStatusVerificacao(@Req() req: RequestAutenticada) {
    return this.verificacao.obterStatus(req.usuario.id);
  }

  @Post('verificacao')
  @HttpCode(HttpStatus.OK)
  solicitarVerificacao(
    @Req() req: RequestAutenticada,
    @Body() dto: SolicitarVerificacaoDto,
  ) {
    return this.verificacao.solicitar(req.usuario.id, dto);
  }
}
