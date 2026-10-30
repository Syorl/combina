import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { ExcluirContaDto } from '../dto/excluir-conta.dto';
import { ContaService } from '../service/conta.service';

@Controller('conta')
@UseGuards(JwtAuthGuard)
export class ContaController {
  constructor(private readonly contaService: ContaService) {}

  @Post('exportar-dados')
  @HttpCode(HttpStatus.OK)
  exportarDados(@Req() req: RequestAutenticada) {
    return this.contaService.exportarDados(req.usuario.id);
  }

  @Post('excluir')
  @HttpCode(HttpStatus.OK)
  excluirConta(@Req() req: RequestAutenticada, @Body() dto: ExcluirContaDto) {
    return this.contaService.excluirConta(req.usuario.id, dto);
  }
}
