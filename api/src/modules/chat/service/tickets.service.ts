import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const VALIDADE_TICKET_MS = 60_000;

export interface UsuarioSocket {
  id: string;
  perfil: string;
  /** Versão da sessão na hora da conexão; se mudar (senha trocada, bloqueio), a conexão deixa de valer. */
  versao: number;
}

const hashDe = (ticket: string): string => createHash('sha256').update(ticket).digest('hex');

/**
 * Ticket de uso único para conectar no WebSocket sem expor o JWT ao navegador.
 * O ticket em claro só existe na resposta; no banco fica o SHA-256.
 */
@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async emitir(usuarioId: string, agora: Date = new Date()): Promise<{ ticket: string; expiraEm: Date }> {
    const ticket = randomBytes(32).toString('base64url');
    const expiraEm = new Date(agora.getTime() + VALIDADE_TICKET_MS);
    await this.prisma.ticketSocket.create({ data: { usuarioId, tokenHash: hashDe(ticket), expiraEm } });
    // Limpeza oportunista de tickets vencidos há mais de uma hora.
    await this.prisma.ticketSocket.deleteMany({ where: { expiraEm: { lt: new Date(agora.getTime() - 3_600_000) } } });
    return { ticket, expiraEm };
  }

  /** Consome o ticket de forma atômica: só o primeiro uso, e só antes de expirar, devolve o usuário. */
  async consumir(ticket: string, agora: Date = new Date()): Promise<UsuarioSocket | null> {
    if (typeof ticket !== 'string' || ticket.length < 20 || ticket.length > 100) return null;
    const tokenHash = hashDe(ticket);
    const consumido = await this.prisma.ticketSocket.updateMany({
      where: { tokenHash, usadoEm: null, expiraEm: { gt: agora } },
      data: { usadoEm: agora },
    });
    if (consumido.count !== 1) return null;
    const registro = await this.prisma.ticketSocket.findUnique({
      where: { tokenHash },
      select: { usuario: { select: { id: true, perfil: true, versaoSessao: true, bloqueadoEm: true } } },
    });
    const u = registro?.usuario;
    if (!u || u.bloqueadoEm) return null;
    return { id: u.id, perfil: u.perfil, versao: u.versaoSessao };
  }

  /** A conexão continua válida enquanto a conta existir, não estiver bloqueada e a versão da sessão for a mesma. */
  async sessaoValida(usuario: UsuarioSocket): Promise<boolean> {
    const atual = await this.prisma.usuario.findUnique({
      where: { id: usuario.id },
      select: { versaoSessao: true, bloqueadoEm: true },
    });
    return Boolean(atual && !atual.bloqueadoEm && atual.versaoSessao === usuario.versao);
  }
}
