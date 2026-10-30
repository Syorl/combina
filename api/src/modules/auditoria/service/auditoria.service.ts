import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma, type AcaoAuditoria } from '../../../generated/prisma/client';
import { ipAtual } from '../../../shared/contexto/contexto-requisicao';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface DadosAuditoria {
  acao: AcaoAuditoria;
  /** Quem fez; ausente quando não há conta (ex.: login com e-mail inexistente). */
  atorId?: string | null;
  alvoTipo?: string;
  alvoId?: string;
  /** Padrão: IP da requisição atual. */
  ip?: string;
  /** JSON pequeno. Chaves sensíveis são descartadas (ver `sanearDetalhes`). */
  detalhes?: Record<string, unknown>;
}

const CHAVES_PROIBIDAS = /senha|password|token|hash|segredo|secret|texto|mensagem|authorization|cookie/i;
const MAX_STRING = 200;
const MAX_BYTES = 1024;

/** Hash do e-mail normalizado: permite correlacionar tentativas sem guardar o e-mail em claro. */
export function hashEmail(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

/**
 * Última barreira contra vazamento: remove chaves de senha, token, hash ou texto de mensagem,
 * encurta strings e limita o tamanho total. Quem chama deve passar só o necessário; isto é rede de segurança.
 */
export function sanearDetalhes(detalhes?: Record<string, unknown>): Prisma.InputJsonValue | undefined {
  if (!detalhes) return undefined;
  const limpo: Record<string, string | number | boolean | null> = {};
  for (const [chave, valor] of Object.entries(detalhes)) {
    // `emailHash` é permitido de propósito: é o hash do e-mail tentado, não de uma senha.
    if (CHAVES_PROIBIDAS.test(chave) && chave !== 'emailHash') continue;
    if (typeof valor === 'string') limpo[chave] = valor.slice(0, MAX_STRING);
    else if (typeof valor === 'number' || typeof valor === 'boolean' || valor === null) limpo[chave] = valor;
  }
  if (Object.keys(limpo).length === 0) return undefined;
  return Buffer.byteLength(JSON.stringify(limpo)) > MAX_BYTES ? { truncado: true } : limpo;
}

/**
 * Registro de auditoria imutável (só INSERT; o banco recusa UPDATE/DELETE).
 *
 * - `registrar`: nunca lança; falha ao gravar é logada e a ação do usuário segue. Use fora de transações.
 * - `registrarEm(tx, ...)`: grava dentro da transação da ação e lança em caso de erro (a ação e o registro
 *   são atômicos). Use onde já existe `$transaction`.
 *
 * Para registrar uma nova ação (ex.: decisão de denúncia, f5-01): adicione o valor em `AcaoAuditoria` no schema
 * (já existe `ADMIN_DENUNCIA_DECIDIDA`) e chame `await this.auditoria.registrar({ acao, atorId: adminId, alvoTipo, alvoId })`.
 * Nunca ponha senha, token, hash de senha nem texto de mensagem em `detalhes`.
 */
@Injectable()
export class AuditoriaService {
  private readonly logger = new Logger(AuditoriaService.name);

  constructor(private readonly prisma: PrismaService) {}

  async registrar(dados: DadosAuditoria): Promise<void> {
    try {
      await this.gravar(this.prisma, dados);
    } catch (erro) {
      this.logger.error(`Falha ao gravar auditoria acao=${dados.acao}`, (erro as Error).stack);
    }
  }

  registrarEm(tx: Prisma.TransactionClient, dados: DadosAuditoria): Promise<void> {
    return this.gravar(tx, dados);
  }

  private async gravar(cliente: Prisma.TransactionClient | PrismaService, dados: DadosAuditoria): Promise<void> {
    await cliente.registroAuditoria.create({
      data: {
        acao: dados.acao,
        atorId: dados.atorId ?? null,
        alvoTipo: dados.alvoTipo ?? null,
        alvoId: dados.alvoId ?? null,
        ip: (dados.ip ?? ipAtual() ?? null)?.slice(0, 45) ?? null,
        detalhes: sanearDetalhes(dados.detalhes),
      },
    });
  }
}
