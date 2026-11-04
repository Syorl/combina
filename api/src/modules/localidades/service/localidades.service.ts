import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { FonteBairro, type Bairro, type Municipio } from '../../../generated/prisma/client';
import {
  LocalidadesRepository,
  type BairroResposta,
  type LocalidadeProximaResposta,
  type LocalidadeResposta,
} from '../repository/localidades.repository';
import { normalizarNomeBusca } from '../utils/localizacao.util';
import { GeocodificacaoService } from './geocodificacao.service';
import { ViaCepService, type EnderecoCepResposta } from './via-cep.service';

@Injectable()
export class LocalidadesService {
  private readonly logger = new Logger(LocalidadesService.name);

  constructor(
    private readonly localidadesRepo: LocalidadesRepository,
    private readonly viaCepService: ViaCepService,
    private readonly geocodificacaoService: GeocodificacaoService,
  ) {}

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

  async consultarCep(cep: string): Promise<EnderecoCepResposta> {
    return this.viaCepService.consultar(cep);
  }

  async buscarBairros(municipioId: number, busca?: string): Promise<BairroResposta[]> {
    return this.localidadesRepo.buscarBairros(municipioId, busca);
  }

  async buscarBairroPorId(bairroId: string): Promise<Bairro> {
    const bairro = await this.localidadesRepo.buscarBairroPorId(bairroId);
    if (!bairro) {
      throw new NotFoundException(`Bairro com id ${bairroId} não encontrado.`);
    }
    return bairro;
  }

  async obterOuCriarBairro(municipioId: number, nome: string): Promise<Bairro> {
    const nomeLimpo = nome?.trim();
    if (!nomeLimpo || nomeLimpo.length < 2) {
      throw new BadRequestException('Nome do bairro deve ter no mínimo 2 caracteres.');
    }

    const municipio = await this.buscarPorCodigo(municipioId);
    const nomeBusca = normalizarNomeBusca(nomeLimpo);

    const existente = await this.localidadesRepo.buscarBairroPorNomeBusca(municipioId, nomeBusca);
    if (existente) {
      return existente;
    }

    const geo = await this.geocodificacaoService.geocodificarBairro(
      nomeLimpo,
      municipio.nome,
      municipio.uf,
    );

    const geocodificacaoAtiva =
      typeof this.geocodificacaoService?.estaAtiva === 'function'
        ? this.geocodificacaoService.estaAtiva()
        : process.env.GEOCODIFICACAO_ATIVA !== 'false';

    if (geocodificacaoAtiva) {
      const existeNoViaCep =
        typeof this.viaCepService?.existeBairroEmCache === 'function'
          ? this.viaCepService.existeBairroEmCache(municipioId, nomeLimpo)
          : false;
      if (!geo && !existeNoViaCep) {
        throw new UnprocessableEntityException(
          'Bairro não reconhecido pelo Nominatim nem pela consulta de CEP para este município.',
        );
      }
    }

    let latitude = Number(municipio.latitude);
    let longitude = Number(municipio.longitude);
    let fonte: FonteBairro = FonteBairro.CIDADE;

    if (geo) {
      latitude = geo.latitude;
      longitude = geo.longitude;
      fonte = FonteBairro.NOMINATIM;
    }

    try {
      return await this.localidadesRepo.criarBairro({
        municipioId,
        nome: nomeLimpo,
        nomeBusca,
        latitude,
        longitude,
        fonte,
      });
    } catch (err: any) {
      // Trata concorrência: se outro processo acabou de criar o mesmo bairro
      if (err?.code === 'P2002') {
        const jaCriado = await this.localidadesRepo.buscarBairroPorNomeBusca(municipioId, nomeBusca);
        if (jaCriado) {
          return jaCriado;
        }
      }
      throw err;
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async reprocessarBairrosComFonteCidade(): Promise<void> {
    const pendentes = await this.localidadesRepo.buscarBairrosComFonteCidade(10);
    if (pendentes.length === 0) {
      return;
    }

    this.logger.log(`Reprocessando geocodificação de ${pendentes.length} bairros com fonte CIDADE.`);

    for (const b of pendentes) {
      try {
        const geo = await this.geocodificacaoService.geocodificarBairro(
          b.nome,
          b.municipio.nome,
          b.municipio.uf,
        );

        if (geo) {
          await this.localidadesRepo.atualizarCoordenadasEFonteBairro(
            b.id,
            geo.latitude,
            geo.longitude,
            FonteBairro.NOMINATIM,
          );
          this.logger.log(`Bairro ${b.nome} atualizado com coordenadas do Nominatim.`);
        }
      } catch (erro) {
        this.logger.warn(`Erro ao reprocessar coordenadas do bairro ${b.id}:`, erro);
      }
    }
  }
}
