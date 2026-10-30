import { Injectable } from '@nestjs/common';
import { Prisma, type Municipio } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { normalizarNomeBusca } from '../utils/localizacao.util';

export interface LocalidadeResposta {
  codigoIbge: number;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
  capital: boolean;
}

export interface LocalidadeProximaResposta extends LocalidadeResposta {
  distanciaKm: number;
}

@Injectable()
export class LocalidadesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorTermo(termo: string, limite = 10): Promise<LocalidadeResposta[]> {
    const buscaNorm = normalizarNomeBusca(termo);
    const patternContains = `%${buscaNorm}%`;
    const patternStarts = `${buscaNorm}%`;

    const resultados = await this.prisma.$queryRaw<
      Array<{
        codigoIbge: number;
        nome: string;
        uf: string;
        latitude: Prisma.Decimal;
        longitude: Prisma.Decimal;
        capital: boolean;
      }>
    >(Prisma.sql`
      SELECT
        codigo_ibge AS "codigoIbge",
        nome,
        uf,
        latitude,
        longitude,
        capital
      FROM "municipios"
      WHERE nome_busca LIKE ${patternContains}
      ORDER BY
        capital DESC,
        CASE WHEN nome_busca LIKE ${patternStarts} THEN 0 ELSE 1 END,
        nome ASC
      LIMIT ${limite};
    `);

    return resultados.map((r) => ({
      codigoIbge: r.codigoIbge,
      nome: r.nome,
      uf: r.uf,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      capital: r.capital,
    }));
  }

  async buscarMaisProxima(lat: number, lng: number): Promise<LocalidadeProximaResposta | null> {
    const resultados = await this.prisma.$queryRaw<
      Array<{
        codigoIbge: number;
        nome: string;
        uf: string;
        latitude: Prisma.Decimal;
        longitude: Prisma.Decimal;
        capital: boolean;
        distanciaKm: number;
      }>
    >(Prisma.sql`
      SELECT
        codigo_ibge AS "codigoIbge",
        nome,
        uf,
        latitude,
        longitude,
        capital,
        ROUND(
          6371 * 2 * ASIN(SQRT(
            POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
            COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
            POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
          ))
        )::INTEGER AS "distanciaKm"
      FROM "municipios"
      ORDER BY
        6371 * 2 * ASIN(SQRT(
          POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
          COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
          POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
        )) ASC
      LIMIT 1;
    `);

    if (resultados.length === 0) {
      return null;
    }

    const r = resultados[0];
    return {
      codigoIbge: r.codigoIbge,
      nome: r.nome,
      uf: r.uf,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      capital: r.capital,
      distanciaKm: Number(r.distanciaKm),
    };
  }

  async buscarPorCodigo(codigoIbge: number): Promise<Municipio | null> {
    return this.prisma.municipio.findUnique({
      where: { codigoIbge },
    });
  }
}
