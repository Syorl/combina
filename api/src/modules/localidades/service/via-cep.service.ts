import { BadRequestException, Injectable, NotFoundException, RequestTimeoutException } from '@nestjs/common';

export interface EnderecoCepResposta {
  cep: string;
  codigoIbge: number;
  cidade: string;
  uf: string;
  bairro: string;
  logradouro: string;
}

@Injectable()
export class ViaCepService {
  private readonly cache = new Map<string, { dado: EnderecoCepResposta; expiraEm: number }>();
  private readonly ttlMs = 24 * 60 * 60 * 1000;

  async consultar(cep: string): Promise<EnderecoCepResposta> {
    if (!cep || typeof cep !== 'string') {
      throw new BadRequestException('CEP inválido.');
    }

    const cepNumerico = cep.replace(/\D/g, '');
    if (cepNumerico.length !== 8) {
      throw new BadRequestException('CEP inválido. Deve conter 8 dígitos.');
    }

    const agora = Date.now();
    const emCache = this.cache.get(cepNumerico);
    if (emCache && emCache.expiraEm > agora) {
      return emCache.dado;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    try {
      const url = `https://viacep.com.br/ws/${cepNumerico}/json/`;
      const resposta = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!resposta.ok) {
        throw new NotFoundException('CEP não encontrado.');
      }

      const json = (await resposta.json()) as Record<string, any>;
      if (json.erro === true || json.erro === 'true') {
        throw new NotFoundException('CEP não encontrado.');
      }

      const resultado: EnderecoCepResposta = {
        cep: json.cep || `${cepNumerico.slice(0, 5)}-${cepNumerico.slice(5)}`,
        codigoIbge: Number(json.ibge),
        cidade: json.localidade,
        uf: json.uf,
        bairro: json.bairro || '',
        logradouro: json.logradouro || '',
      };

      this.cache.set(cepNumerico, { dado: resultado, expiraEm: agora + this.ttlMs });
      return resultado;
    } catch (err) {
      if (err instanceof NotFoundException || err instanceof BadRequestException) {
        throw err;
      }
      throw new RequestTimeoutException('Tempo limite ao consultar CEP excedido.');
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
