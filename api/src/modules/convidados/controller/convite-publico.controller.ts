import { Body, Controller, Get, HttpCode, HttpStatus, Injectable, NotFoundException, Param, PipeTransform, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AcessoConviteDto, ResponderConviteDto } from '../dto/convidados.dto';
import { ConvidadosService } from '../service/convidados.service';

/** Código público do convite (22 caracteres base64url = 128 bits; os antigos de 12 continuam valendo); qualquer outra coisa é "não existe". */
@Injectable()
class CodigoConvitePipe implements PipeTransform<string, string> {
  transform(valor: string): string {
    if (typeof valor !== 'string' || !/^[A-Za-z0-9_-]{8,32}$/.test(valor)) throw new NotFoundException('Convite não encontrado');
    return valor;
  }
}

/**
 * Convite digital, sem login. O token do convidado vai no corpo do POST (não na URL da API, para não cair em logs).
 * Nada de contato, grupo ou dados de outros convidados sai daqui.
 */
@Controller('publico/convites/:codigo')
export class ConvitePublicoController {
  constructor(private readonly convidados: ConvidadosService) {}

  /** Dados do convite para a página e o Open Graph (sem endereço completo). */
  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  obter(@Param('codigo', CodigoConvitePipe) codigo: string) {
    return this.convidados.conviteDoEvento(codigo);
  }

  @Post('acesso')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  acessar(@Param('codigo', CodigoConvitePipe) codigo: string, @Body() dto: AcessoConviteDto) {
    return this.convidados.acessar(codigo, dto.token);
  }

  @Post('resposta')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  responder(@Param('codigo', CodigoConvitePipe) codigo: string, @Body() dto: ResponderConviteDto) {
    return this.convidados.responder(codigo, dto);
  }
}
