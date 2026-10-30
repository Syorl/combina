import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import type { ContratacaoProjetada } from '../../contratacoes/repository/contratacao.select';
import { CancelarContratacaoDto } from '../dto/cancelar-contratacao.dto';
import { CancelamentosService } from '../service/cancelamentos.service';

@Controller('contratacoes')
@UseGuards(JwtAuthGuard)
export class CancelamentosController {
  constructor(private readonly cancelamentos: CancelamentosService) {}

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelarContratacaoDto,
  ): Promise<ContratacaoProjetada> {
    return this.cancelamentos.cancelar(req.usuario.id, id, dto);
  }
}
