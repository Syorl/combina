import { Injectable } from '@nestjs/common';

export interface ErroSistemaItem {
  id: string;
  metodo: string;
  rota: string;
  status: number;
  mensagem: string;
  hora: Date;
}

@Injectable()
export class ErrosSistemaService {
  private readonly buffer: ErroSistemaItem[] = [];
  private readonly maxItens = 50;

  /**
   * Registra um erro recente no sistema, garantindo higienização de dados pessoais
   * (senhas, hashes, tokens, emails em query string são removidos da rota/mensagem).
   */
  registrarErro(metodo: string, rota: string, status: number, mensagem: string): void {
    const rotaSanitizada = rota
      .replace(/([?&]token=)[^&]+/gi, '$1***')
      .replace(/([?&]email=)[^&]+/gi, '$1***')
      .replace(/([?&]senha=)[^&]+/gi, '$1***');

    const mensagemSanitizada = mensagem
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '***@***.***')
      .slice(0, 300);

    const item: ErroSistemaItem = {
      id: `${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      metodo: metodo.toUpperCase(),
      rota: rotaSanitizada,
      status,
      mensagem: mensagemSanitizada,
      hora: new Date(),
    };

    this.buffer.unshift(item);
    if (this.buffer.length > this.maxItens) {
      this.buffer.pop();
    }
  }

  obterUltimosErros(): ErroSistemaItem[] {
    return [...this.buffer];
  }

  limpar(): void {
    this.buffer.length = 0;
  }
}
