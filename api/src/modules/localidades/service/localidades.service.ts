import { Injectable, NotFoundException } from '@nestjs/common';
import {
  LocalidadesRepository,
  type LocalidadeProximaResposta,
  type LocalidadeResposta,
} from '../repository/localidades.repository';
import type { Municipio } from '../../../generated/prisma/client';

@Injectable()
export class LocalidadesService {
  constructor(private readonly localidadesRepo: LocalidadesRepository) {}

  async buscar(termo: string): Promise<LocalidadeResposta[]> {
    if (!termo || termo.trim().length < 3) {
      return [];
    }
    return this.localidadesRepo.buscarPorTermo(termo.trim(), 10);
  }

  async buscarMaisProxima(lat: number, lng: number): Promise<LocalidadeProximaResposta> {
    const localidade = await this.localidadesRepo.buscarMaisProxima(lat, lng);
    if (!localidade) {
      throw new NotFoundException('Nenhuma localidade encontrada.');
    }
    return localidade;
  }

  async buscarPorCodigo(codigoIbge: number): Promise<Municipio> {
    const municipio = await this.localidadesRepo.buscarPorCodigo(codigoIbge);
    if (!municipio) {
      throw new NotFoundException(`Município com código IBGE ${codigoIbge} não encontrado.`);
    }
    return municipio;
  }
}
