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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import {
  AtualizarCategoriasDto,
  AtualizarDestaquesHomeDto,
} from '../dto/admin-catalogo.dto';
import { CriarComunicadoDto, FiltroComunicadosDto } from '../dto/admin-comunicados.dto';
import { AtualizarConfiguracoesDto } from '../dto/admin-configuracoes.dto';
import { FiltroLgpdDto } from '../dto/admin-lgpd.dto';
import { AdminCatalogoService } from '../service/admin-catalogo.service';
import { AdminComunicadosService } from '../service/admin-comunicados.service';
import { AdminLgpdService } from '../service/admin-lgpd.service';
import { AdminSaudeService } from '../service/admin-saude.service';
import { ConfiguracoesPlataformaService } from '../service/configuracoes-plataforma.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminGestaoController {
  constructor(
    private readonly configuracoesService: ConfiguracoesPlataformaService,
    private readonly comunicadosService: AdminComunicadosService,
    private readonly catalogoService: AdminCatalogoService,
    private readonly lgpdService: AdminLgpdService,
    private readonly saudeService: AdminSaudeService,
  ) {}

  // 1. Configurações da plataforma
  @Get('configuracoes')
  obterConfiguracoes() {
    return this.configuracoesService.obterConfiguracoes();
  }

  @Put('configuracoes')
  @HttpCode(HttpStatus.OK)
  atualizarConfiguracoes(
    @Req() req: RequestAutenticada,
    @Body() dto: AtualizarConfiguracoesDto,
  ) {
    return this.configuracoesService.atualizarConfiguracoes(dto, req.usuario.id);
  }

  // 2. Comunicados
  @Post('comunicados')
  @HttpCode(HttpStatus.CREATED)
  criarComunicado(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarComunicadoDto,
  ) {
    return this.comunicadosService.criar(dto, req.usuario.id);
  }

  @Get('comunicados')
  listarComunicados(@Query() filtro: FiltroComunicadosDto) {
    return this.comunicadosService.listar(filtro);
  }

  @Delete('comunicados/:id')
  @HttpCode(HttpStatus.OK)
  cancelarComunicado(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.comunicadosService.cancelar(id, req.usuario.id);
  }

  // 3. Catálogo: Categorias
  @Get('catalogo/categorias')
  obterCategorias() {
    return this.catalogoService.obterCategorias();
  }

  @Put('catalogo/categorias')
  @HttpCode(HttpStatus.OK)
  atualizarCategorias(
    @Req() req: RequestAutenticada,
    @Body() dto: AtualizarCategoriasDto,
  ) {
    return this.catalogoService.atualizarCategorias(dto, req.usuario.id);
  }

  // 4. Catálogo: Destaques da Home
  @Get('catalogo/destaques')
  obterDestaques() {
    return this.catalogoService.obterDestaques();
  }

  @Put('catalogo/destaques')
  @HttpCode(HttpStatus.OK)
  atualizarDestaques(
    @Req() req: RequestAutenticada,
    @Body() dto: AtualizarDestaquesHomeDto,
  ) {
    return this.catalogoService.atualizarDestaques(dto, req.usuario.id);
  }

  // 5. LGPD
  @Get('lgpd')
  listarLgpd(@Query() filtro: FiltroLgpdDto) {
    return this.lgpdService.listar(filtro);
  }

  // 6. Saúde do Sistema
  @Get('saude')
  obterSaude() {
    return this.saudeService.obterSaude();
  }
}
