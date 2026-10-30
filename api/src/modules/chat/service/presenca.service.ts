import { Injectable } from '@nestjs/common';

/**
 * Quem está conectado em cada conversa (em memória, por instância da API).
 * Usado só para decidir se vale notificar; com várias instâncias seria preciso um adaptador compartilhado (ex.: Redis).
 */
@Injectable()
export class PresencaService {
  private readonly salas = new Map<string, Map<string, number>>();

  entrar(sala: string, usuarioId: string): void {
    const usuarios = this.salas.get(sala) ?? new Map<string, number>();
    usuarios.set(usuarioId, (usuarios.get(usuarioId) ?? 0) + 1);
    this.salas.set(sala, usuarios);
  }

  sair(sala: string, usuarioId: string): void {
    const usuarios = this.salas.get(sala);
    const restantes = (usuarios?.get(usuarioId) ?? 0) - 1;
    if (!usuarios) return;
    if (restantes > 0) usuarios.set(usuarioId, restantes);
    else usuarios.delete(usuarioId);
    if (usuarios.size === 0) this.salas.delete(sala);
  }

  estaConectado(sala: string, usuarioId: string): boolean {
    return (this.salas.get(sala)?.get(usuarioId) ?? 0) > 0;
  }
}

export const salaDaConversa = (solicitacaoId: string): string => `conversa:${solicitacaoId}`;
