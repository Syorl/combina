import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { VERSAO_TERMOS_ATUAL } from '../../src/config/termos.config';

export interface DadosCadastroHelper {
  nome: string;
  email: string;
  senha?: string;
  perfil: 'ORGANIZADOR' | 'FORNECEDOR' | string;
  aceiteTermosVersao?: string;
  codigoIndicacao?: string;
}

/**
 * Helper comum de cadastro para testes de integração.
 * Garante o envio de aceiteTermosVersao com a versão atual dos termos por padrão.
 */
export async function cadastrarUsuario(
  app: INestApplication,
  dados: DadosCadastroHelper,
) {
  return request(app.getHttpServer())
    .post('/auth/cadastro')
    .send({
      senha: 'SenhaValida123!',
      aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
      ...dados,
    });
}
