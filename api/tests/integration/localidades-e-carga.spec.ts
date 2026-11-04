import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import { executarSeedDemo } from '../../src/scripts/seed-demo';

describe('Localidades e Carga de Exemplo (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokenAdmin: string;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: async () => ({
          totalHits: 0,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Master',
        email: 'admin.localidades@teste.com',
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });

    const resLogin = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'admin.localidades@teste.com',
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLogin.body.accessToken;
  });

  describe('GET /localidades', () => {
    it('deve buscar localidades por termo, priorizando capitais e retornando latitude e longitude', async () => {
      const res = await request(app.getHttpServer())
        .get('/localidades')
        .query({ busca: 'salv' })
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body.length).toBeLessThanOrEqual(10);

      // Salvador é a capital e deve vir primeiro
      const primeiro = res.body[0];
      expect(primeiro.nome).toBe('Salvador');
      expect(primeiro.uf).toBe('BA');
      expect(primeiro.capital).toBe(true);
      expect(primeiro.latitude).toBeDefined();
      expect(primeiro.longitude).toBeDefined();
    });

    it('deve rejeitar busca com menos de 3 caracteres com 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .get('/localidades')
        .query({ busca: 'sa' })
        .expect(400);
    });
  });

  describe('GET /localidades/proxima', () => {
    it('deve retornar a localidade mais próxima e a distância em km para coordenadas no Brasil', async () => {
      // Coordenadas aproximadas do centro de Salvador
      const res = await request(app.getHttpServer())
        .get('/localidades/proxima')
        .query({ lat: -12.9718, lng: -38.5011 })
        .expect(200);

      expect(res.body.nome).toBe('Salvador');
      expect(res.body.uf).toBe('BA');
      expect(res.body.codigoIbge).toBe(2927408);
      expect(res.body.distanciaKm).toBeDefined();
      expect(res.body.distanciaKm).toBeLessThanOrEqual(5);
    });

    it('deve rejeitar coordenadas fora do território brasileiro com 400 Bad Request', async () => {
      // Coordenadas de Paris
      await request(app.getHttpServer())
        .get('/localidades/proxima')
        .query({ lat: 48.8566, lng: 2.3522 })
        .expect(400);
    });
  });

  describe('Marketplace com filtro de raio e ordenação por distância', () => {
    it('fornecedor com raio de 30 km em Lauro de Freitas aparece na busca por Salvador (~21 km) e com raio de 15 km não aparece', async () => {
      // 1. Cria Fornecedor A: Lauro de Freitas (2919207), raio 30 km
      const resUserA = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Fornecedor Lauro 30km',
        email: 'forn.lauro30@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
      const tokenA = resUserA.body.accessToken;

      const resPerfilA = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          nomeComercial: 'Buffet Lauro 30km',
          descricao: 'Atende Salvador e Lauro',
          municipioId: 2919207,
          raioAtendimentoKm: 30,
          bairro: 'Vilas do Atlântico',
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
          titulo: 'Buffet Regional',
          descricao: 'Cardápio baiano',
          precoBase: 150,
        })
        .expect(201);

      // 2. Cria Fornecedor B: Lauro de Freitas (2919207), raio 15 km (não alcança Salvador a ~21 km)
      const resUserB = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Fornecedor Lauro 15km',
        email: 'forn.lauro15@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
      const tokenB = resUserB.body.accessToken;

      const resPerfilB = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          nomeComercial: 'Decoração Lauro 15km',
          descricao: 'Atende apenas Lauro',
          municipioId: 2919207,
          raioAtendimentoKm: 15,
          bairro: 'Buraquinho',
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
          titulo: 'Flores Locais',
          descricao: 'Decoração floral',
          precoBase: 300,
        })
        .expect(201);

      // 3. Cria Fornecedor C: Salvador (2927408), raio 30 km (distância 0 km para Salvador)
      const resUserC = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Fornecedor Salvador',
        email: 'forn.salvador@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
      const tokenC = resUserC.body.accessToken;

      const resPerfilC = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenC}`)
        .send({
          nomeComercial: 'Fotografia Salvador',
          descricao: 'Fotos em Salvador',
          municipioId: 2927408,
          raioAtendimentoKm: 30,
          bairro: 'Barra',
        })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${resPerfilC.body.id}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      await request(app.getHttpServer())
        .post('/servicos')
        .set('Authorization', `Bearer ${tokenC}`)
        .send({
          categoria: 'FOTOGRAFIA',
          titulo: 'Ensaio Casamento',
          descricao: 'Cobertura fotográfica',
          precoBase: 800,
        })
        .expect(201);

      // 4. Consulta o marketplace filtrando pelo município Salvador (2927408)
      const resMarketplace = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .query({ municipioId: 2927408 })
        .expect(200);

      expect(resMarketplace.body.total).toBe(2);
      expect(resMarketplace.body.dados).toHaveLength(2);

      // Primeiro deve ser Salvador (distância 0 km)
      const primeiro = resMarketplace.body.dados[0];
      expect(primeiro.id).toBe(resPerfilC.body.id);
      expect(primeiro.distanciaKm).toBe(0);
      expect(primeiro.latitude).toBeDefined();
      expect(primeiro.longitude).toBeDefined();

      // Segundo deve ser Lauro 30km (distância ~21 km)
      const segundo = resMarketplace.body.dados[1];
      expect(segundo.id).toBe(resPerfilA.body.id);
      expect(segundo.distanciaKm).toBeGreaterThanOrEqual(20);
      expect(segundo.distanciaKm).toBeLessThanOrEqual(23);

      // Lauro 15km NÃO deve estar na lista pois 21 km > 15 km de raio
      const idsRetornados = resMarketplace.body.dados.map((f: any) => f.id);
      expect(idsRetornados).not.toContain(resPerfilB.body.id);
    });
  });

  describe('Carga de Demonstração (seed:demo)', () => {
    it('deve recusar execução quando NODE_ENV for production', async () => {
      const nodeEnvOriginal = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        await expect(executarSeedDemo()).rejects.toThrow('production');
      } finally {
        process.env.NODE_ENV = nodeEnvOriginal;
      }
    });
  });
});
