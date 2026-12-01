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
import { AtualizarStatusDiaDDto } from '../dto/atualizar-status-dia-d.dto';
import { DiaDService } from '../service/dia-d.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class DiaDController {
  constructor(private readonly diaDService: DiaDService) {}

  @Get('eventos/:id/dia-d')
  obterPainelDiaD(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.diaDService.obterPainelDiaD(req.usuario.id, id);
  }

  @Get('contratacoes/:id/dia-d')
  obterStatusContratacao(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.diaDService.obterStatusContratacao(req.usuario.id, id);
  }

  @Post('contratacoes/:id/dia-d/status')
  @HttpCode(HttpStatus.OK)
  atualizarStatus(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarStatusDiaDDto,
  ) {
    return this.diaDService.atualizarStatusContratacao(req.usuario.id, id, dto);
  }
}
