import { Injectable, Logger } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface EventoSocketAgora {
  tipo: 'pedido' | 'chamado' | 'grupo';
  acao: string;
  id: string;
  codigo?: string;
  destinatarios?: string[]; // IDs de usuários
  dados: Record<string, unknown>;
}

@Injectable()
export class AgoraSocketService {
  private readonly logger = new Logger(AgoraSocketService.name);

  readonly eventos$ = new Subject<EventoSocketAgora>();

  emitirChamado(
    chamadoId: string,
    acao: 'novo' | 'respondido' | 'atendido' | 'cancelado' | 'expirado',
    dados: Record<string, unknown>,
    destinatarios?: string[],
  ): void {
    this.logger.debug(`Emitindo evento agora:chamado [${acao}] para chamado ${chamadoId}`);
    this.eventos$.next({
      tipo: 'chamado',
      acao,
      id: chamadoId,
      destinatarios,
      dados,
    });
  }

  emitirGrupo(
    grupoId: string,
    codigo: string,
    acao: 'participante_entrou' | 'voto' | 'presenca' | 'divisao_atualizada',
    dados: Record<string, unknown>,
    destinatarios?: string[],
  ): void {
    this.logger.debug(`Emitindo evento agora:grupo [${acao}] para grupo ${codigo}`);
    this.eventos$.next({
      tipo: 'grupo',
      acao,
      id: grupoId,
      codigo,
      destinatarios,
      dados,
    });
  }

  emitirPedido(
    pedidoId: string,
    acao: 'criado' | 'aceito' | 'recusado' | 'avancado' | 'cancelado' | 'concluido',
    dados: Record<string, unknown>,
    destinatarios?: string[],
  ): void {
    this.logger.debug(`Emitindo evento agora:pedido [${acao}] para pedido ${pedidoId}`);
    this.eventos$.next({
      tipo: 'pedido',
      acao,
      id: pedidoId,
      destinatarios,
      dados,
    });
  }
}
