import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarPerfilDto } from '../dto/atualizar-perfil.dto';
import {
  AtualizarPreferenciasNotificacaoDto,
  ItemPreferenciaNotificacaoDto,
} from '../dto/atualizar-preferencias-notificacao.dto';
import { ExcluirContaDto } from '../dto/excluir-conta.dto';
import { FiltroRecibosDto } from '../dto/filtro-recibos.dto';
import { ContaService } from '../service/conta.service';

@Controller('conta')
@UseGuards(JwtAuthGuard)
export class ContaController {
  constructor(private readonly contaService: ContaService) {}

  @Get()
  obterPerfil(@Req() req: RequestAutenticada) {
    return this.contaService.obterPerfil(req.usuario.id);
  }

  @Patch('perfil')
  atualizarPerfil(@Req() req: RequestAutenticada, @Body() dto: AtualizarPerfilDto) {
    return this.contaService.atualizarPerfil(req.usuario.id, dto);
  }

  @Get('preferencias-notificacao')
  obterPreferenciasNotificacao(@Req() req: RequestAutenticada) {
    return this.contaService.obterPreferenciasNotificacao(req.usuario.id);
  }

  @Put('preferencias-notificacao')
  @HttpCode(HttpStatus.OK)
  atualizarPreferenciasNotificacao(
    @Req() req: RequestAutenticada,
    @Body() body: AtualizarPreferenciasNotificacaoDto | ItemPreferenciaNotificacaoDto[],
  ) {
    const lista = Array.isArray(body) ? body : body.preferencias;
    return this.contaService.atualizarPreferenciasNotificacao(req.usuario.id, lista);
  }

  @Get('recibos')
  @UseGuards(PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  listarRecibos(@Req() req: RequestAutenticada, @Query() filtro: FiltroRecibosDto) {
    return this.contaService.listarRecibos(req.usuario.id, filtro);
  }

  @Get('creditos')
  @UseGuards(PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  obterCreditos(@Req() req: RequestAutenticada) {
    return this.contaService.obterCreditos(req.usuario.id);
  }

  @Post('exportar-dados')
  @HttpCode(HttpStatus.OK)
  exportarDados(@Req() req: RequestAutenticada) {
    return this.contaService.exportarDados(req.usuario.id);
  }

  @Post('excluir')
  @HttpCode(HttpStatus.OK)
  excluirConta(@Req() req: RequestAutenticada, @Body() dto: ExcluirContaDto) {
    return this.contaService.excluirConta(req.usuario.id, dto);
  }
}
