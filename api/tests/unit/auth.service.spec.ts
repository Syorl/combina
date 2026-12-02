import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Usuario } from '../../src/generated/prisma/client';
import { AuthService } from '../../src/modules/auth/service/auth.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import { hashToken } from '../../src/shared/utils/token';

async function criarUsuario(senha = 'senha-original'): Promise<Usuario> {
  return {
    id: '7b0c1c5e-1f7a-4a52-9c39-2f1b8e4e0a11',
    nome: 'Ana',
    email: 'ana@exemplo.com',
    senhaHash: await gerarHashSenha(senha),
    perfil: 'ORGANIZADOR',
    versaoSessao: 0,
    bloqueadoEm: null,
    motivoBloqueio: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };
}

function montar() {
  const usuarios = { buscarPorEmail: jest.fn(), buscarPorId: jest.fn(), criar: jest.fn() };
  const tokens = { substituir: jest.fn(), buscarValido: jest.fn(), consumirETrocarSenha: jest.fn() };
  const mail = { enviar: jest.fn() };
  const jwt = new JwtService({ secret: 'segredo-de-teste' });
  const config = new ConfigService({ FRONT_URL: 'http://front.test' });
  const auditoria = { registrar: jest.fn().mockResolvedValue(undefined) };
  const prisma = { sessaoUsuario: { create: jest.fn().mockResolvedValue({ id: 'sessao-teste' }), updateMany: jest.fn().mockResolvedValue({ count: 0 }) } };
  const service = new AuthService(usuarios as never, tokens as never, jwt, mail as never, config, auditoria as never, prisma as never);
  return { service, usuarios, tokens, mail, jwt, auditoria };
}

describe('AuthService', () => {
  describe('cadastrar', () => {
    it('cria o usuário com senha em hash e devolve sessão', async () => {
      const { service, usuarios, jwt } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(null);
      usuarios.criar.mockImplementation(async (dados) => ({ ...(await criarUsuario()), ...dados }));

      const sessao = await service.cadastrar({
        nome: 'Ana',
        email: 'ana@exemplo.com',
        senha: 'senha-original',
        perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });

      const dados = usuarios.criar.mock.calls[0][0];
      expect(dados.senhaHash).toMatch(/^scrypt\$/);
      expect(dados).not.toHaveProperty('senha');
      expect(sessao.usuario).not.toHaveProperty('senhaHash');
      expect(jwt.verify(sessao.accessToken)).toMatchObject({ perfil: 'ORGANIZADOR' });
    });

    it('recusa e-mail já cadastrado', async () => {
      const { service, usuarios } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(await criarUsuario());

      await expect(
        service.cadastrar({
          nome: 'Ana',
          email: 'ana@exemplo.com',
          senha: 'senha-original',
          perfil: 'FORNECEDOR',
          aceiteTermosVersao: '1.0',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa cadastro sem aceite dos termos', async () => {
      const { service, usuarios } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(null);

      await expect(
        service.cadastrar({
          nome: 'Ana',
          email: 'ana@exemplo.com',
          senha: 'senha-original',
          perfil: 'ORGANIZADOR',
          aceiteTermosVersao: '',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('login', () => {
    it('autentica com a senha correta', async () => {
      const { service, usuarios } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(await criarUsuario());

      const sessao = await service.login({ email: 'ana@exemplo.com', senha: 'senha-original' });

      expect(sessao.usuario.email).toBe('ana@exemplo.com');
    });

    it('com "Manter conectado" o token vale 30 dias; sem, fica na validade padrão', async () => {
      const { service, usuarios, jwt } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(await criarUsuario());

      const lembrando = await service.login({ email: 'ana@exemplo.com', senha: 'senha-original', lembrar: true });
      const normal = await service.login({ email: 'ana@exemplo.com', senha: 'senha-original' });

      const { iat, exp } = jwt.verify<{ iat: number; exp: number }>(lembrando.accessToken);
      expect(exp - iat).toBe(30 * 24 * 3600);
      // O JwtService de teste não tem validade padrão: sem "lembrar", nada de 30 dias.
      expect(jwt.verify<{ exp?: number }>(normal.accessToken).exp).toBeUndefined();
    });

    it('recusa senha errada e e-mail inexistente com o mesmo erro', async () => {
      const { service, usuarios } = montar();
      usuarios.buscarPorEmail.mockResolvedValueOnce(await criarUsuario()).mockResolvedValueOnce(null);

      await expect(service.login({ email: 'ana@exemplo.com', senha: 'errada' })).rejects.toThrow(
        new UnauthorizedException('E-mail ou senha inválidos'),
      );
      await expect(service.login({ email: 'nao@existe.com', senha: 'errada' })).rejects.toThrow(
        new UnauthorizedException('E-mail ou senha inválidos'),
      );
    });
  });

  describe('solicitarRecuperacao', () => {
    it('guarda só o hash do token e envia o token em claro por e-mail', async () => {
      const { service, usuarios, tokens, mail } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(await criarUsuario());

      await service.solicitarRecuperacao('ana@exemplo.com');

      const tokenEnviado = /token=([\w-]+)/.exec(mail.enviar.mock.calls[0][0].texto)?.[1];
      expect(tokenEnviado).toBeDefined();
      expect(tokens.substituir).toHaveBeenCalledWith(expect.any(String), hashToken(tokenEnviado!), expect.any(Date));
    });

    it('não faz nada (nem falha) para e-mail desconhecido', async () => {
      const { service, usuarios, tokens, mail } = montar();
      usuarios.buscarPorEmail.mockResolvedValue(null);

      await expect(service.solicitarRecuperacao('nao@existe.com')).resolves.toBeUndefined();
      expect(tokens.substituir).not.toHaveBeenCalled();
      expect(mail.enviar).not.toHaveBeenCalled();
    });
  });

  describe('redefinirSenha', () => {
    it('recusa token inválido ou expirado', async () => {
      const { service, tokens } = montar();
      tokens.buscarValido.mockResolvedValue(null);

      await expect(
        service.redefinirSenha({ token: 'x'.repeat(43), novaSenha: 'nova-senha-123' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa quando o token foi consumido por outra requisição', async () => {
      const { service, tokens } = montar();
      tokens.buscarValido.mockResolvedValue({ id: 't1', usuarioId: 'u1' });
      tokens.consumirETrocarSenha.mockResolvedValue(false);

      await expect(
        service.redefinirSenha({ token: 'x'.repeat(43), novaSenha: 'nova-senha-123' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
