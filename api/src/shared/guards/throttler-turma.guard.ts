import { createHash, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import { fatorInterno, fatorUsuario, limiteGlobal } from '../../config/throttle';

export const CABECALHO_INTERNO = 'x-combina-interno';

const hash = (valor: string): string => createHash('sha256').update(valor).digest('hex').slice(0, 32);

/** Rotas de auth que recebem credencial (POST /auth/*): ganham o teto próprio por IP e a chave por conta. */
export function ehRotaDeAuth(req: { method?: string; path?: string; originalUrl?: string }): boolean {
  const caminho = (req.path ?? req.originalUrl ?? '').split('?')[0];
  return req.method === 'POST' && caminho.startsWith('/auth/');
}

/** O pedido veio do servidor do front, com o segredo compartilhado só na rede interna do compose? */
export function ehPedidoInterno(req: { headers?: Record<string, unknown> } | undefined, segredo = process.env.INTERNO_SEGREDO): boolean {
  if (!segredo) return false;
  // No WebSocket do chat o "request" não tem cabeçalhos HTTP: nunca é pedido interno.
  const enviado = req?.headers?.[CABECALHO_INTERNO];
  if (typeof enviado !== 'string') return false;
  const a = Buffer.from(enviado);
  const b = Buffer.from(segredo);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Chave do limite por conta: e-mail normalizado (login, cadastro, recuperar), senão o token do corpo (redefinir senha),
 * senão o token da sessão (rotas logadas de auth), senão só o IP. Tudo vira hash: nada pessoal vai para a memória do limitador
 * nem para log.
 */
export function chaveDaConta(req: { ip?: string; body?: unknown; headers: Record<string, unknown> }): string {
  const ip = req.ip ?? 'sem-ip';
  const corpo = (req.body ?? {}) as { email?: unknown; token?: unknown };
  if (typeof corpo.email === 'string' && corpo.email.trim() !== '') return `${ip}|e:${hash(corpo.email.trim().toLowerCase())}`;
  if (typeof corpo.token === 'string' && corpo.token !== '') return `${ip}|t:${hash(corpo.token)}`;
  const autorizacao = req.headers.authorization;
  if (typeof autorizacao === 'string' && autorizacao !== '') return `${ip}|s:${hash(autorizacao)}`;
  return ip;
}

/**
 * Limitador para turma na mesma rede (mesmo IP público):
 * - `default`: por IP; nas rotas POST /auth/* a chave é IP + conta, então colegas não se afetam e quem erra a senha
 *   de uma conta continua limitado;
 * - `auth-ip`: teto por IP só nas rotas de auth (varredura de e-mails);
 * - pedidos do servidor do front (segredo interno) ganham o limite de cada rota multiplicado, pois toda a renderização
 *   no servidor sai do mesmo IP de container.
 */
@Injectable()
export class ThrottlerTurmaGuard extends ThrottlerGuard {
  @Optional() @Inject(JwtService) private readonly jwt?: JwtService;

  /** Usuário do token, só se a assinatura for válida (token falso não ganha balde novo: cai no IP). */
  private async usuarioDoToken(req: Record<string, any>): Promise<string | null> {
    const [tipo, token] = String(req.headers?.authorization ?? '').split(' ');
    if (!this.jwt || tipo !== 'Bearer' || !token) return null;
    try {
      const { sub } = await this.jwt.verifyAsync<{ sub?: string }>(token);
      return typeof sub === 'string' ? sub : null;
    } catch {
      return null;
    }
  }

  protected override async getTracker(req: Record<string, any>): Promise<string> {
    if (ehPedidoInterno(req as { headers: Record<string, unknown> })) return 'front-interno';
    const ip = await super.getTracker(req);
    // Logado: o balde é da pessoa, não do IP (a turma inteira no mesmo Wi-Fi não divide o limite de conversas e chat).
    if (!ehRotaDeAuth(req)) {
      const usuario = await this.usuarioDoToken(req);
      if (usuario) return `u:${usuario}`;
    }
    return ehRotaDeAuth(req) ? chaveDaConta({ ...req, ip, headers: req.headers } as Parameters<typeof chaveDaConta>[0]) : ip;
  }

  protected override async handleRequest(props: ThrottlerRequest): Promise<boolean> {
    const { req } = this.getRequestResponse(props.context);
    if (ehPedidoInterno(req as { headers: Record<string, unknown> })) return super.handleRequest({ ...props, limit: props.limit * fatorInterno() });
    // Teto por IP só nas rotas de auth: o tracker do `auth-ip` é o IP puro.
    if (props.throttler.name === 'auth-ip') {
      const ip = (await super.getTracker(req)) as string;
      return super.handleRequest({ ...props, getTracker: async () => ip });
    }
    // Logado, em rota sem limite próprio: o balde da pessoa é maior (uma tela faz 10-20 chamadas à API).
    if (props.throttler.name === 'default' && props.limit === limiteGlobal() && !ehRotaDeAuth(req) && (await this.usuarioDoToken(req))) {
      return super.handleRequest({ ...props, limit: props.limit * fatorUsuario() });
    }
    return super.handleRequest(props);
  }

  /** `auth-ip` só vale em POST /auth/*; nas demais rotas é ignorado. */
  static pularAuthIp(context: ExecutionContext): boolean {
    return !ehRotaDeAuth(context.switchToHttp().getRequest());
  }
}
