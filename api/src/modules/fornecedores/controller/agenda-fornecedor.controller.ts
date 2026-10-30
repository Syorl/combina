import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { BloquearAgendaDto } from '../dto/bloquear-agenda.dto';
import { ConsultaAgendaMesDto } from '../dto/consulta-agenda-mes.dto';
import { DisponivelHojeDto } from '../dto/disponivel-hoje.dto';
import { AgendaFornecedorService } from '../service/agenda-fornecedor.service';

@Controller('fornecedores/agenda')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class AgendaFornecedorController {
  constructor(private readonly agenda: AgendaFornecedorService) {}

  @Get()
  obterAgendaMes(
    @Req() req: RequestAutenticada,
    @Query() query: ConsultaAgendaMesDto,
  ) {
    return this.agenda.obterAgendaMes(req.usuario.id, query.mes);
  }

  @Post(['bloqueios', 'bloquear'])
  bloquearData(
    @Req() req: RequestAutenticada,
    @Body() dto: BloquearAgendaDto,
  ) {
    return this.agenda.bloquearData(req.usuario.id, dto);
  }

  @Delete('bloqueios/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async desbloquearData(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.agenda.desbloquearData(req.usuario.id, id);
  }

  @Patch('disponivel-hoje')
  alternarDisponivelHoje(
    @Req() req: RequestAutenticada,
    @Body() dto: DisponivelHojeDto,
  ) {
    return this.agenda.alternarDisponivelHoje(req.usuario.id, dto.disponivelHoje);
  }
}
