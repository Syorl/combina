import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NominatimLimitadorService } from './nominatim-limitador.service';

export interface CoordenadasBairro {
  latitude: number;
  longitude: number;
}

@Injectable()
export class GeocodificacaoService {
  constructor(
    private readonly config: ConfigService,
    private readonly limitador: NominatimLimitadorService,
  ) {}

  estaAtiva(): boolean {
    const ativa = this.config.get<string | boolean>('GEOCODIFICACAO_ATIVA', true);
    if (typeof ativa === 'boolean') {
      return ativa;
    }
    return ativa !== 'false' && ativa !== '0';
  }

  async geocodificarBairro(
    bairro: string,
    cidade: string,
    uf: string,
  ): Promise<CoordenadasBairro | null> {
    if (!this.estaAtiva()) {
      return null;
    }

    return this.limitador.executarComLimite(async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      try {
        const query = `${bairro.trim()}, ${cidade.trim()}, ${uf.trim()}`;
        const url = new URL('https://nominatim.openstreetmap.org/search');
        url.searchParams.set('q', query);
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('countrycodes', 'br');
        url.searchParams.set('limit', '1');

        const resposta = await fetch(url.toString(), {
          headers: {
            'User-Agent': 'Combina/1.0 (contato@combina.app)',
            'Accept': 'application/json',
          },
          signal: controller.signal,
        });

        if (!resposta.ok) {
          return null;
        }

        const dados = (await resposta.json()) as Array<{ lat: string; lon: string }>;
        if (!Array.isArray(dados) || dados.length === 0 || !dados[0]?.lat || !dados[0]?.lon) {
          return null;
        }

        const lat = parseFloat(dados[0].lat);
        const lon = parseFloat(dados[0].lon);

        if (isNaN(lat) || isNaN(lon)) {
          return null;
        }

        return { latitude: lat, longitude: lon };
      } catch {
        return null;
      } finally {
        clearTimeout(timeoutId);
      }
    });
  }
}
