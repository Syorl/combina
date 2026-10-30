import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

interface Contexto {
  ip?: string;
}

const armazenamento = new AsyncLocalStorage<Contexto>();

/** Guarda o IP da requisição (já resolvido pelo `trust proxy`) para quem precisar registrar, como a auditoria. */
export function contextoRequisicao(req: Request, _res: Response, next: NextFunction): void {
  armazenamento.run({ ip: req.ip }, next);
}

export function ipAtual(): string | undefined {
  return armazenamento.getStore()?.ip;
}
