/** Janela deslizante em memória: no máximo `limite` envios por usuário a cada `janelaMs`. */
export class LimiteEnvio {
  private readonly envios = new Map<string, number[]>();

  constructor(
    private readonly limite = 20,
    private readonly janelaMs = 60_000,
  ) {}

  /** Registra o envio e devolve false se o usuário estourou o limite. */
  permitir(usuarioId: string, agora: number = Date.now()): boolean {
    const recentes = (this.envios.get(usuarioId) ?? []).filter((t) => agora - t < this.janelaMs);
    if (recentes.length >= this.limite) {
      this.envios.set(usuarioId, recentes);
      return false;
    }
    recentes.push(agora);
    this.envios.set(usuarioId, recentes);
    return true;
  }
}
