import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { EntrarGrupoDto } from './dto/entrar-grupo.dto';
import { PresencaGrupoDto } from './dto/presenca-grupo.dto';
import { VotoGrupoDto } from './dto/voto-grupo.dto';
import { GruposService } from './grupos.service';

@Controller('agora/convite')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class ConvitePublicoController {
  constructor(private readonly gruposService: GruposService) {}

  @Get(':codigo')
  async obterConvite(
    @Param('codigo') codigo: string,
    @Headers('x-participante') tokenParticipante?: string,
  ) {
    return this.gruposService.obterConvitePublico(codigo.trim(), tokenParticipante);
  }

  @Post(':codigo/entrar')
  @HttpCode(HttpStatus.CREATED)
  async entrar(
    @Param('codigo') codigo: string,
    @Body() dto: EntrarGrupoDto,
  ) {
    return this.gruposService.entrarGrupoConvite(codigo.trim(), dto.apelido);
  }

  @Post(':codigo/voto')
  @HttpCode(HttpStatus.OK)
  async votar(
    @Param('codigo') codigo: string,
    @Headers('x-participante') tokenParticipante: string,
    @Body() dto: VotoGrupoDto,
  ) {
    return this.gruposService.registrarVoto(
      codigo.trim(),
      tokenParticipante,
      dto.opcao,
    );
  }

  @Post(':codigo/presenca')
  @HttpCode(HttpStatus.OK)
  async presenca(
    @Param('codigo') codigo: string,
    @Headers('x-participante') tokenParticipante: string,
    @Body() dto: PresencaGrupoDto,
  ) {
    return this.gruposService.registrarPresenca(
      codigo.trim(),
      tokenParticipante,
      dto.resposta,
      dto.preferencia,
    );
  }
}
