import { Injectable } from '@nestjs/common';

@Injectable()
export class NominatimLimitadorService {
  private intervaloMinimoMs: number = 1000;
  private proximoDisponivel: number = 0;
  private cadeiaExecucoes: Promise<unknown> = Promise.resolve();

  definirIntervaloMinimo(intervaloMs: number): void {
    this.intervaloMinimoMs = intervaloMs;
  }

  obterIntervaloMinimo(): number {
    return this.intervaloMinimoMs;
  }

  async executarComLimite<T>(tarefa: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.cadeiaExecucoes = this.cadeiaExecucoes
        .then(async () => {
          const agora = Date.now();
          const espera = Math.max(0, this.proximoDisponivel - agora);
          this.proximoDisponivel = Math.max(agora, this.proximoDisponivel) + this.intervaloMinimoMs;

          if (espera > 0) {
            await new Promise((r) => setTimeout(r, espera));
          }

          try {
            const resultado = await tarefa();
            resolve(resultado);
          } catch (erro) {
            reject(erro);
          }
        })
        .catch((erro) => {
          reject(erro);
        });
    });
  }
}
