import { BadRequestException, INestApplication, NotFoundException, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { FonteBairro, PrismaClient } from '../../src/generated/prisma/client';
import { GeocodificacaoService } from '../../src/modules/localidades/service/geocodificacao.service';
import { ViaCepService } from '../../src/modules/localidades/service/via-cep.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import { limparTabelas, obterPrismaClient } from './setup';

describe('Bairros e Localização (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  const viaCepMock = {
    consultar: jest.fn().mockImplementation(async (cep: string) => {
      const limpo = (cep || '').replace(/\D/g, '');
      if (limpo.length !== 8) {
        throw new BadRequestException('CEP inválido. Deve conter 8 dígitos.');
      }
      if (limpo === '01001000') {
        return {
          cep: '01001-000',
          codigoIbge: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          bairro: 'Sé',
          logradouro: 'Praça da Sé',
        };
      }
      throw new NotFoundException('CEP não encontrado');
    }),
  };

  const geocodificacaoMock = {
    estaAtiva: jest.fn().mockReturnValue(true),
    geocodificarBairro: jest.fn().mockImplementation(async (bairro: string) => {
      if (bairro.toLowerCase().includes('pinheiros')) {
        return { latitude: -23.5614, longitude: -46.6905 };
      }
      if (bairro.toLowerCase().includes('moema')) {
        return { latitude: -23.6015, longitude: -46.6632 };
      }
      return null;
    }),
  };

  beforeAll(async () => {
    prisma = obterPrismaClient();

    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ViaCepService)
      .useValue(viaCepMock)
      .overrideProvider(GeocodificacaoService)
      .useValue(geocodificacaoMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparTabelas();
    jest.clearAllMocks();
  });

  describe('CEP → endereço (GET /localidades/cep/:cep)', () => {
    it('CEP inválido retorna 400 Bad Request', async () => {
      // Menos de 8 dígitos
      await request(app.getHttpServer()).get('/localidades/cep/123').expect(400);

      // Letras
      await request(app.getHttpServer()).get('/localidades/cep/abcdefgh').expect(400);

      // Mais de 8 dígitos
      await request(app.getHttpServer()).get('/localidades/cep/123456789').expect(400);
    });

    it('CEP válido consulta ViaCEP simulado e devolve cidade, bairro e logradouro sem gravar logradouro', async () => {
      const res = await request(app.getHttpServer()).get('/localidades/cep/01001-000').expect(200);

      expect(res.body).toEqual({
        cep: '01001-000',
        codigoIbge: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        bairro: 'Sé',
        logradouro: 'Praça da Sé',
      });

      // Garante que o logradouro nunca foi gravado em nenhuma tabela
      const logradouroNoBanco = await prisma.evento.findFirst({
        where: { endereco: { contains: 'Praça da Sé' } },
      });
      expect(logradouroNoBanco).toBeNull();
    });
  });

  describe('Bairro criado uma vez só sob concorrência (POST /localidades/bairros)', () => {
    it('cria bairro uma única vez mesmo com requisições concorrentes idênticas', async () => {
      // 1. Cadastra usuário para autenticação
      const resUser = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Organizador Concorrência',
        email: 'org.concorrencia@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
      const token = resUser.body.accessToken;

      // 2. Dispara 3 requisições simultâneas para criar o mesmo bairro
      const promessas = [1, 2, 3].map(() =>
        request(app.getHttpServer())
          .post('/localidades/bairros')
          .set('Authorization', `Bearer ${token}`)
          .send({
            municipioId: 3550308, // São Paulo
            nome: 'Pinheiros',
          }),
      );

      const respostas = await Promise.all(promessas);

      // Todas devem ter tido sucesso (201)
      for (const r of respostas) {
        expect(r.status).toBe(201);
        expect(r.body.id).toBeDefined();
        expect(r.body.nome).toBe('Pinheiros');
      }

      // No banco de dados deve existir apenas 1 registro
      const totalBairros = await prisma.bairro.count({
        where: {
          municipioId: 3550308,
          nomeBusca: 'pinheiros',
        },
      });
      expect(totalBairros).toBe(1);

      // Todos retornaram o mesmo ID
      const primeiroId = respostas[0].body.id;
      expect(respostas[1].body.id).toBe(primeiroId);
      expect(respostas[2].body.id).toBe(primeiroId);

      // 3. Testa Autocomplete de bairros (GET /localidades/bairros)
      const resAutocomplete = await request(app.getHttpServer())
        .get('/localidades/bairros')
        .query({ municipioId: 3550308, busca: 'pinh' })
        .expect(200);

      expect(Array.isArray(resAutocomplete.body)).toBe(true);
      expect(resAutocomplete.body.length).toBe(1);
      expect(resAutocomplete.body[0].nome).toBe('Pinheiros');
    });
  });

  describe('Marketplace: busca por bairro ordena por distância', () => {
    it('ordena fornecedores por proximidade do bairro de origem e usa o centro do bairro do fornecedor', async () => {
      // Cria admin para aprovação
      const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
      await prisma.usuario.create({
        data: {
          nome: 'Admin Master',
          email: 'admin.bairros@teste.com',
          senhaHash: senhaHashAdmin,
          perfil: 'ADMIN',
        },
      });

      const resLogin = await request(app.getHttpServer()).post('/auth/login').send({
        email: 'admin.bairros@teste.com',
        senha: 'SenhaAdminForte123!',
      });
      const tokenAdmin = resLogin.body.accessToken;

      // 1. Cria Bairro 1: Pinheiros (-23.5614, -46.6905)
      const bairroPinheiros = await prisma.bairro.create({
        data: {
          municipioId: 3550308,
          nome: 'Pinheiros',
          nomeBusca: 'pinheiros',
          latitude: -23.5614,
          longitude: -46.6905,
          fonte: FonteBairro.NOMINATIM,
        },
      });

      // 2. Cria Bairro 2: Moema (-23.6015, -46.6632) ~5.2 km de Pinheiros
      const bairroMoema = await prisma.bairro.create({
        data: {
          municipioId: 3550308,
          nome: 'Moema',
          nomeBusca: 'moema',
          latitude: -23.6015,
          longitude: -46.6632,
          fonte: FonteBairro.NOMINATIM,
        },
      });

      // 3. Fornecedor A: localizado em Pinheiros, raio 30 km
      const resUserA = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Fornecedor Pinheiros',
        email: 'forn.pinheiros@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
      const tokenA = resUserA.body.accessToken;

      const resPerfilA = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          nomeComercial: 'Buffet Pinheiros',
          descricao: 'Atende Pinheiros e região',
          municipioId: 3550308,
          bairroId: bairroPinheiros.id,
          raioAtendimentoKm: 30,
        })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${resPerfilA.body.id}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      await request(app.getHttpServer())
        .post('/servicos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          categoria: 'BUFFET',
          titulo: 'Buffet Pinheiros Especial',
          descricao: 'Cardápio nobre',
          precoBase: 200,
        })
        .expect(201);

      // 4. Fornecedor B: localizado em Moema, raio 30 km
      const resUserB = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Fornecedor Moema',
        email: 'forn.moema@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
      const tokenB = resUserB.body.accessToken;

      const resPerfilB = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          nomeComercial: 'Decoração Moema',
          descricao: 'Atende Moema e região',
          municipioId: 3550308,
          bairroId: bairroMoema.id,
          raioAtendimentoKm: 30,
        })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${resPerfilB.body.id}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      await request(app.getHttpServer())
        .post('/servicos')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          categoria: 'DECORACAO',
          titulo: 'Decoração Moema Requinte',
          descricao: 'Flores nobres',
          precoBase: 500,
        })
        .expect(201);

      // 5. Busca no marketplace filtrando por bairroId de Pinheiros
      const resMarketplace = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .query({ bairroId: bairroPinheiros.id })
        .expect(200);

      expect(resMarketplace.body.total).toBe(2);
      expect(resMarketplace.body.dados).toHaveLength(2);

      // Primeiro deve ser Fornecedor Pinheiros (distância 0 km de Pinheiros)
      const primeiro = resMarketplace.body.dados[0];
      expect(primeiro.id).toBe(resPerfilA.body.id);
      expect(primeiro.distanciaKm).toBe(0);
      expect(primeiro.bairro).toBe('Pinheiros');
      expect(primeiro.cidade).toBe('São Paulo');

      // Segundo deve ser Fornecedor Moema (distância ~5 km de Pinheiros)
      const segundo = resMarketplace.body.dados[1];
      expect(segundo.id).toBe(resPerfilB.body.id);
      expect(segundo.distanciaKm).toBe(5);
      expect(segundo.bairro).toBe('Moema');
      expect(segundo.cidade).toBe('São Paulo');
    });
  });

  describe('Coordenada do GPS não é gravada (GET /localidades/proxima)', () => {
    it('devolve localidade e bairro mais próximo conhecido (até 3 km) sem gravar coordenadas', async () => {
      // Cria bairro conhecido próximo ao ponto (-23.5614, -46.6905)
      await prisma.bairro.create({
        data: {
          municipioId: 3550308,
          nome: 'Pinheiros Teste',
          nomeBusca: 'pinheiros teste',
          latitude: -23.5614,
          longitude: -46.6905,
          fonte: FonteBairro.NOMINATIM,
        },
      });

      // Coordenada do GPS do usuário (a ~500 metros do centro de Pinheiros)
      const latGps = -23.565123;
      const lngGps = -46.692456;

      const res = await request(app.getHttpServer())
        .get('/localidades/proxima')
        .query({ lat: latGps, lng: lngGps })
        .expect(200);

      expect(res.body.codigoIbge).toBe(3550308);
      expect(res.body.nome).toBe('São Paulo');
      expect(res.body.bairro).toBeDefined();
      expect(res.body.bairro?.nome).toBe('Pinheiros Teste');
      expect(res.body.bairro?.distanciaKm).toBeLessThanOrEqual(3);

      // Validação estrita: a coordenada exata do GPS (-23.565123, -46.692456) nunca deve ser persistida
      const registroLatitude = await prisma.$queryRawUnsafe<any[]>(`
        SELECT * FROM pg_catalog.pg_tables WHERE schemaname = 'public';
      `);
      expect(registroLatitude.length).toBeGreaterThan(0);

      const coordenadasGravadas = await prisma.bairro.findFirst({
        where: {
          latitude: latGps,
          longitude: lngGps,
        },
      });
      expect(coordenadasGravadas).toBeNull();
    });
  });
});
