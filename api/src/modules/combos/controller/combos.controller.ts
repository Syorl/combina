import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarComboDto, ConvidarParceiroDto, CriarComboDto, FiltroCombosDto, ItemComboDto, SolicitarComboDto } from '../dto/combos.dto';
import { CombosService } from '../service/combos.service';

/** Fornecedor: sempre o próprio perfil (vem do JWT), nunca um id do corpo. */
@Controller('fornecedor/combos')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class CombosFornecedorController {
  constructor(private readonly combos: CombosService) {}

  @Get()
  listar(@Req() req: RequestAutenticada) {
    return this.combos.listarMeus(req.usuario.id);
  }

  @Post()
  criar(@Req() req: RequestAutenticada, @Body() dto: CriarComboDto) {
    return this.combos.criar(req.usuario.id, dto);
  }

  @Patch(':id')
  atualizar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarComboDto) {
    return this.combos.atualizar(req.usuario.id, id, dto);
  }

  @Post(':id/aceitar')
  @HttpCode(HttpStatus.OK)
  aceitar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ItemComboDto) {
    return this.combos.aceitar(req.usuario.id, id, dto);
  }

  @Post(':id/recusar')
  @HttpCode(HttpStatus.OK)
  recusar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.combos.recusar(req.usuario.id, id);
  }

  @Post(':id/sair')
  @HttpCode(HttpStatus.OK)
  sair(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.combos.sair(req.usuario.id, id);
  }

  @Post(':id/convidar')
  @HttpCode(HttpStatus.OK)
  convidar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ConvidarParceiroDto) {
    return this.combos.convidar(req.usuario.id, id, dto.perfilFornecedorId);
  }

  @Post(':id/encerrar')
  @HttpCode(HttpStatus.OK)
  encerrar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.combos.encerrar(req.usuario.id, id);
  }
}

/** Vitrine de combos (público) e pedido de orçamento do combo (organizador). */
@Controller('combos')
export class CombosController {
  constructor(private readonly combos: CombosService) {}

  @Get()
  listar(@Query() filtro: FiltroCombosDto) {
    return this.combos.listarPublicos(filtro);
  }

  @Get(':id')
  buscar(@Param('id', ParseUUIDPipe) id: string) {
    return this.combos.buscarPublico(id);
  }

  @Post(':id/solicitar')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  solicitar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SolicitarComboDto) {
    return this.combos.solicitar(req.usuario.id, id, dto);
  }
}
