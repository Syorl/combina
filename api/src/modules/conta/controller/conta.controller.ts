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
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AceitarTermosDto } from '../dto/aceitar-termos.dto';
import { AtualizarPerfilDto } from '../dto/atualizar-perfil.dto';
import {
  AtualizarPreferenciasNotificacaoDto,
  ItemPreferenciaNotificacaoDto,
} from '../dto/atualizar-preferencias-notificacao.dto';
import { NaoPerturbeDto } from '../dto/nao-perturbe.dto';
import { NaoPerturbeService } from '../../notificacoes/service/nao-perturbe.service';
import { ExcluirContaDto } from '../dto/excluir-conta.dto';
import { FiltroRecibosDto } from '../dto/filtro-recibos.dto';
import { ContaService } from '../service/conta.service';
import { FotoPerfilService, TAMANHO_MAXIMO_FOTO_PERFIL } from '../service/foto-perfil.service';
import { IndicacaoService } from '../service/indicacao.service';

@Controller('conta')
@UseGuards(JwtAuthGuard)
export class ContaController {
  constructor(
    private readonly contaService: ContaService,
    private readonly fotoPerfil: FotoPerfilService,
    private readonly indicacaoService: IndicacaoService,
    private readonly naoPerturbe: NaoPerturbeService,
  ) {}

  @Get()
  obterPerfil(@Req() req: RequestAutenticada) {
    return this.contaService.obterPerfil(req.usuario.id);
  }

  @Post('aceitar-termos')
  @HttpCode(HttpStatus.OK)
  aceitarTermos(@Req() req: RequestAutenticada, @Body() dto?: AceitarTermosDto) {
    return this.contaService.aceitarTermos(req.usuario.id, dto?.versao);
  }

  /** Foto de perfil (multipart, campo `arquivo`, até 2 MB): reprocessada, sem EXIF, recortada em quadrado. */
  @Post('foto')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('arquivo', { storage: memoryStorage(), limits: { fileSize: TAMANHO_MAXIMO_FOTO_PERFIL, files: 1, fields: 0, parts: 2 } }),
  )
  enviarFoto(@Req() req: RequestAutenticada, @UploadedFile() arquivo: Express.Multer.File | undefined) {
    return this.fotoPerfil.enviar(req.usuario.id, arquivo);
  }

  @Delete('foto')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removerFoto(@Req() req: RequestAutenticada): Promise<void> {
    await this.fotoPerfil.remover(req.usuario.id);
  }

  @Get('sessoes')
  listarSessoes(@Req() req: RequestAutenticada) {
    return this.contaService.listarSessoes(req.usuario.id, req.usuario.sessaoId);
  }

  @Post('sessoes/encerrar-outras')
  @HttpCode(HttpStatus.OK)
  encerrarOutras(@Req() req: RequestAutenticada) {
    return this.contaService.encerrarOutrasSessoes(req.usuario.id, req.usuario.sessaoId);
  }

  @Delete('sessoes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async encerrarSessao(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.contaService.encerrarSessao(req.usuario.id, id);
  }

  @Get('acessos')
  listarAcessos(@Req() req: RequestAutenticada) {
    return this.contaService.listarAcessos(req.usuario.id);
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

  @Get('nao-perturbe')
  obterNaoPerturbe(@Req() req: RequestAutenticada) {
    return this.naoPerturbe.obter(req.usuario.id);
  }

  @Put('nao-perturbe')
  @HttpCode(HttpStatus.OK)
  salvarNaoPerturbe(@Req() req: RequestAutenticada, @Body() dto: NaoPerturbeDto) {
    return this.naoPerturbe.salvar(req.usuario.id, dto);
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

  @Get('indicacao')
  obterIndicacao(@Req() req: RequestAutenticada) {
    return this.indicacaoService.obterIndicacao(req.usuario.id);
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
