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
import { PerfilUsuario, StatusOcorrencia } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { DecidirOcorrenciaDto } from '../dto/decidir-ocorrencia.dto';
import { OcorrenciasService } from '../service/ocorrencias.service';

@Controller('admin/ocorrencias')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminOcorrenciasController {
  constructor(private readonly ocorrencias: OcorrenciasService) {}

  @Get()
  listar(
    @Query('status') status?: StatusOcorrencia,
    @Query('pagina') pagina?: string,
    @Query('porPagina') porPagina?: string,
  ) {
    const p = pagina ? Number(pagina) : 1;
    const pp = porPagina ? Number(porPagina) : 20;
    return this.ocorrencias.listarAdmin(status, p, pp);
  }

  @Post(':id/decidir')
  @HttpCode(HttpStatus.OK)
  decidir(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecidirOcorrenciaDto,
  ) {
    return this.ocorrencias.decidirOcorrencia(req.usuario.id, id, dto);
  }
}
