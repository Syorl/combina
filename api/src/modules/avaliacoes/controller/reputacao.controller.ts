import { Controller, Get, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import {
  ReputacaoService,
  type ReputacaoPropriaResposta,
  type ReputacaoResposta,
} from '../service/reputacao.service';

@Controller()
export class ReputacaoController {
  constructor(private readonly reputacao: ReputacaoService) {}

  @Get('usuarios/:id/reputacao')
  @UseGuards(JwtAuthGuard)
  obterReputacaoUsuario(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReputacaoResposta | ReputacaoPropriaResposta> {
    return this.reputacao.obterReputacaoUsuario(
      { id: req.usuario.id, perfil: req.usuario.perfil as PerfilUsuario },
      id,
    );
  }

  @Get('fornecedores/:id/reputacao')
  obterReputacaoFornecedor(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReputacaoResposta> {
    return this.reputacao.obterReputacaoFornecedorPublica(id);
  }
}
