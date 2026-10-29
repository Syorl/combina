import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PaginacaoDto, type RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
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

  @Get(':id')
  buscarPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ContratacaoComRelacoes> {
    return this.contratacoes.buscarPorId(req.usuario.id, id);
  }
}
