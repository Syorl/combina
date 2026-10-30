import { Injectable } from '@nestjs/common';
import type { TokenRecuperacaoSenha } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class TokensRecuperacaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Emite um novo token e invalida os pendentes, para que só o link mais recente funcione. */
  async substituir(usuarioId: string, tokenHash: string, expiraEm: Date): Promise<void> {
    const agora = new Date();
    await this.prisma.$transaction([
      this.prisma.tokenRecuperacaoSenha.updateMany({
        where: { usuarioId, usadoEm: null },
        data: { usadoEm: agora },
      }),
      this.prisma.tokenRecuperacaoSenha.create({ data: { usuarioId, tokenHash, expiraEm } }),
    ]);
  }

  buscarValido(tokenHash: string): Promise<TokenRecuperacaoSenha | null> {
    return this.prisma.tokenRecuperacaoSenha.findFirst({
      where: { tokenHash, usadoEm: null, expiraEm: { gt: new Date() } },
    });
  }

  /**
   * Consome o token e troca a senha atomicamente. Retorna `false` se o token já tiver
   * sido usado nesse meio-tempo (duas requisições concorrentes com o mesmo link).
   */
  async consumirETrocarSenha(token: TokenRecuperacaoSenha, senhaHash: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const agora = new Date();
      const { count } = await tx.tokenRecuperacaoSenha.updateMany({
        where: { id: token.id, usadoEm: null },
        data: { usadoEm: agora },
      });
      if (count === 0) {
        return false;
      }
      // Trocar a senha derruba todas as sessões anteriores (versão da sessão).
      await tx.usuario.update({ where: { id: token.usuarioId }, data: { senhaHash, versaoSessao: { increment: 1 } } });
      await tx.tokenRecuperacaoSenha.updateMany({
        where: { usuarioId: token.usuarioId, usadoEm: null },
        data: { usadoEm: agora },
      });
      return true;
    });
  }
}
