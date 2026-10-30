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
import { PerfilUsuario, type PerfilFornecedor } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarPerfilFornecedorDto } from '../dto/atualizar-perfil-fornecedor.dto';
import { ConsultaDisponibilidadeDto } from '../dto/consulta-disponibilidade.dto';
import { FiltroMarketplaceDto } from '../dto/filtro-marketplace.dto';
import { ResponderMudancaDataDto } from '../../eventos/dto/responder-mudanca-data.dto';
import { MudancaDataService } from '../../eventos/service/mudanca-data.service';
import type { FornecedorPublico } from '../repository/fornecedores.repository';
import { AgendaFornecedorService } from '../service/agenda-fornecedor.service';
import { FornecedoresService } from '../service/fornecedores.service';

@Controller('fornecedores')
export class FornecedoresController {
  constructor(
    private readonly fornecedores: FornecedoresService,
    private readonly agenda: AgendaFornecedorService,
    private readonly mudancaData: MudancaDataService,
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

  @Get()
  @UseGuards(JwtAuthGuard)
  listarMarketplace(@Query() filtro: FiltroMarketplaceDto): Promise<RespostaPaginada<FornecedorPublico>> {
    return this.fornecedores.listarMarketplace(filtro);
  }

  @Get(':id/disponibilidade')
  verificarDisponibilidade(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConsultaDisponibilidadeDto,
  ) {
    return this.agenda.verificarDisponibilidade(id, new Date(query.data));
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  buscarPublicoPorId(@Param('id', ParseUUIDPipe) id: string): Promise<FornecedorPublico> {
    return this.fornecedores.buscarPublicoPorId(id);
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
}
