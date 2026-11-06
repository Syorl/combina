import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarCupomDto, CriarCupomDto, SalvarFidelidadeDto, ValidarCupomDto } from '../dto/cupons.dto';
import { CuponsService } from '../service/cupons.service';
import { FidelidadeService } from '../service/fidelidade.service';

/** Cupons do fornecedor. O perfil da loja vem sempre do JWT, nunca do corpo. */
@Controller('cupons/fornecedor')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class CuponsFornecedorController {
  constructor(private readonly cupons: CuponsService) {}

  @Post()
  criar(@Req() req: RequestAutenticada, @Body() dto: CriarCupomDto) {
    return this.cupons.criar(req.usuario.id, dto);
  }

  @Get()
  listar(@Req() req: RequestAutenticada) {
    return this.cupons.listarDoFornecedor(req.usuario.id);
  }

  @Patch(':id')
  atualizar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarCupomDto) {
    return this.cupons.atualizar(req.usuario.id, id, dto);
  }
}

/** Cupons do cliente (organizador): prévia no carrinho/aceite e os cupons que ganhou. */
@Controller('cupons')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class CuponsClienteController {
  constructor(private readonly cupons: CuponsService) {}

  // Poucas tentativas por minuto: cupom privado não se adivinha.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('validar')
  @HttpCode(HttpStatus.OK)
  validar(@Req() req: RequestAutenticada, @Body() dto: ValidarCupomDto) {
    return this.cupons.validar(req.usuario.id, dto);
  }

  @Get('meus')
  meus(@Req() req: RequestAutenticada) {
    return this.cupons.meusCupons(req.usuario.id);
  }
}

@Controller('admin/cupons')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class CuponsAdminController {
  constructor(private readonly cupons: CuponsService) {}

  @Get()
  listar(@Query() q: PaginacaoDto) {
    return this.cupons.listarParaAdmin(q.pagina ?? 1, q.porPagina ?? 10);
  }

  @Post(':id/desativar')
  @HttpCode(HttpStatus.OK)
  desativar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.cupons.desativarPorAdmin(req.usuario.id, id);
  }
}

@Controller('fidelidade')
@UseGuards(JwtAuthGuard)
export class FidelidadeController {
  constructor(private readonly fidelidade: FidelidadeService) {}

  @Get('fornecedor')
  @UseGuards(PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  regra(@Req() req: RequestAutenticada) {
    return this.fidelidade.regraDoFornecedor(req.usuario.id);
  }

  @Post('fornecedor')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PerfisGuard)
  @Perfis(PerfilUsuario.FORNECEDOR)
  salvar(@Req() req: RequestAutenticada, @Body() dto: SalvarFidelidadeDto) {
    return this.fidelidade.salvarRegra(req.usuario.id, dto);
  }

  /** Selos do cliente logado numa loja; `null` se a loja não tem cartão. */
  @Get('fornecedores/:perfilId')
  @UseGuards(PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  async cartao(@Req() req: RequestAutenticada, @Param('perfilId', ParseUUIDPipe) perfilId: string) {
    return (await this.fidelidade.cartaoDoCliente(req.usuario.id, perfilId)) ?? { ativo: false };
  }
}
