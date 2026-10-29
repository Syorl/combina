import { SetMetadata } from '@nestjs/common';

export const CHAVE_PERFIS = 'perfis';

/** Restringe a rota aos perfis informados (usar junto com `JwtAuthGuard` e `PerfisGuard`). */
export const Perfis = (...perfis: string[]) => SetMetadata(CHAVE_PERFIS, perfis);
