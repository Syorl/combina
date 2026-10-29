import { SetMetadata } from '@nestjs/common';
import type { PerfilUsuario } from '../../generated/prisma/client';

export const CHAVE_PERFIS = 'perfis';

/** Restringe a rota aos perfis informados (usar junto com `JwtAuthGuard` e `PerfisGuard`). */
export const Perfis = (...perfis: PerfilUsuario[]) => SetMetadata(CHAVE_PERFIS, perfis);
