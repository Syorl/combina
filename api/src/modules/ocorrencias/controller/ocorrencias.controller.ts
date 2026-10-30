import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { CriarOcorrenciaDto } from '../dto/criar-ocorrencia.dto';
import { ResponderOcorrenciaDto } from '../dto/responder-ocorrencia.dto';
import { OcorrenciasService } from '../service/ocorrencias.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class OcorrenciasController {
  constructor(private readonly ocorrencias: OcorrenciasService) {}

  @Post('contratacoes/:id/ocorrencias')
  @HttpCode(HttpStatus.CREATED)
  abrir(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CriarOcorrenciaDto,
  ) {
    return this.ocorrencias.abrirOcorrencia(req.usuario.id, id, dto);
  }

  @Post('ocorrencias/:id/resposta')
  @HttpCode(HttpStatus.OK)
  responder(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResponderOcorrenciaDto,
  ) {
    return this.ocorrencias.responderOcorrencia(req.usuario.id, id, dto);
  }

  @Get('ocorrencias/:id')
  buscarPorId(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ocorrencias.buscarPorId(req.usuario.id, id);
  }
}
