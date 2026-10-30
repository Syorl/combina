import {
  Body,
  Controller,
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
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { PagarSaldoDto } from '../dto/pagar-saldo.dto';
import { PagarSinalDto } from '../dto/pagar-sinal.dto';
import { PedirSubstitutosDto } from '../dto/pedir-substitutos.dto';
import type { ContratacaoProjetada } from '../repository/contratacao.select';
import type { ContratacaoComRelacoes } from '../repository/contratacoes.repository';
import { ContratacoesService } from '../service/contratacoes.service';

@Controller('contratacoes')
@UseGuards(JwtAuthGuard)
export class ContratacoesController {
  constructor(private readonly contratacoes: ContratacoesService) {}

  @Get()
  listar(
    @Req() req: RequestAutenticada,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<ContratacaoComRelacoes>> {
    return this.contratacoes.listar(req.usuario.id, req.usuario.perfil, paginacao);
  }

  @Get('meus-creditos')
  listarMeusCreditos(@Req() req: RequestAutenticada) {
    return this.contratacoes.listarMeusCreditos(req.usuario.id);
  }

  @Get(':id')
  buscarPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ContratacaoComRelacoes> {
    return this.contratacoes.buscarPorId(req.usuario.id, id);
  }

  @Post(':id/pagar-sinal')
  @HttpCode(HttpStatus.OK)
  pagarSinal(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PagarSinalDto,
  ): Promise<ContratacaoProjetada> {
    return this.contratacoes.pagarSinal(req.usuario.id, id, dto);
  }

  @Post(':id/pagar-saldo')
  @HttpCode(HttpStatus.OK)
  pagarSaldo(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PagarSaldoDto,
  ): Promise<ContratacaoProjetada> {
    return this.contratacoes.pagarSaldo(req.usuario.id, id, dto);
  }

  @Get(':id/substitutos')
  buscarSubstitutos(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.contratacoes.buscarSubstitutos(req.usuario.id, id);
  }

  @Post(':id/pedir-substitutos')
  @HttpCode(HttpStatus.CREATED)
  pedirSubstitutos(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PedirSubstitutosDto,
  ) {
    return this.contratacoes.pedirSubstitutos(req.usuario.id, id, dto);
  }
}
