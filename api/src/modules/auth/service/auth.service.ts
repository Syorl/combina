import { BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, type Usuario } from '../../../generated/prisma/client';
import { ipAtual } from '../../../shared/contexto/contexto-requisicao';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { mascararIp, resumirDispositivo } from '../../../shared/utils/dispositivo';
import { AuditoriaService, hashEmail } from '../../auditoria/service/auditoria.service';
import { MailService } from '../../../shared/mail/mail.service';
import { gerarHashSenha, verificarSenha } from '../../../shared/utils/senha';
import { gerarTokenAleatorio, hashToken } from '../../../shared/utils/token';
import { UsuariosRepository } from '../../usuarios/repository/usuarios.repository';
import { AlterarSenhaDto } from '../dto/alterar-senha.dto';
import { CadastroDto } from '../dto/cadastro.dto';
import { LoginDto } from '../dto/login.dto';
import { RedefinirSenhaDto } from '../dto/redefinir-senha.dto';
import { TokensRecuperacaoRepository } from '../repository/tokens-recuperacao.repository';

const VALIDADE_TOKEN_RECUPERACAO_MS = 30 * 60 * 1000;
const VALIDADE_TROCA_EMAIL_MS = 60 * 60 * 1000;

/** Dados do aparelho que fez a requisição (só o resumo vira registro). */
export interface ContextoLogin {
  userAgent?: string;
}

export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  perfil: string;
}

export interface Sessao {
  accessToken: string;
  usuario: UsuarioPublico;
}

function paraPublico(usuario: Usuario): UsuarioPublico {
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  // Comparado quando o e-mail não existe, para o tempo de resposta do login não revelar contas.
  private readonly hashFicticio = gerarHashSenha(gerarTokenAleatorio());

  constructor(
    private readonly usuarios: UsuariosRepository,
    private readonly tokens: TokensRecuperacaoRepository,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly auditoria: AuditoriaService,
    private readonly prisma: PrismaService,
  ) {}

  async cadastrar(dto: CadastroDto, contexto?: ContextoLogin): Promise<Sessao> {
    if (!dto.aceiteTermosVersao || typeof dto.aceiteTermosVersao !== 'string' || dto.aceiteTermosVersao.trim() === '') {
      throw new BadRequestException('Aceite dos termos é obrigatório');
    }
    if (await this.usuarios.buscarPorEmail(dto.email)) {
      throw new ConflictException('E-mail já cadastrado');
    }
    let indicadorId: string | null = null;
    if (dto.codigoIndicacao) {
      const indicador = await this.prisma.usuario.findUnique({
        where: { codigoIndicacao: dto.codigoIndicacao },
        select: { id: true, email: true },
      });
      if (!indicador) {
        throw new BadRequestException('Código de indicação inválido');
      }
      if (indicador.email === dto.email) {
        throw new BadRequestException('Autoindicação não é permitida');
      }
      indicadorId = indicador.id;
    }
    try {
      const usuario = await this.usuarios.criar({
        nome: dto.nome,
        email: dto.email,
        senhaHash: await gerarHashSenha(dto.senha),
        perfil: dto.perfil,
        aceiteTermosVersao: dto.aceiteTermosVersao.trim(),
        aceiteTermosEm: new Date(),
      });
      if (indicadorId) {
        await this.prisma.indicacao.create({
          data: {
            indicadorId,
            indicadoId: usuario.id,
            codigoUsado: dto.codigoIndicacao!,
            creditoConcedido: false,
          },
        });
      }
      await this.auditoria.registrar({
        acao: 'CADASTRO',
        atorId: usuario.id,
        alvoTipo: 'usuario',
        alvoId: usuario.id,
        detalhes: { perfil: usuario.perfil },
      });
      return this.criarSessao(usuario, contexto);
    } catch (erro) {
      // Dois cadastros simultâneos com o mesmo e-mail: o índice único decide.
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        throw new ConflictException('E-mail já cadastrado');
      }
      throw erro;
    }
  }

  async login(dto: LoginDto, contexto?: ContextoLogin): Promise<Sessao> {
    const usuario = await this.usuarios.buscarPorEmail(dto.email);
    const senhaConfere = await verificarSenha(dto.senha, usuario?.senhaHash ?? (await this.hashFicticio));
    if (!usuario || !senhaConfere || usuario.bloqueadoEm) {
      // Mesma resposta para conta inexistente, senha errada e conta bloqueada; o motivo real só vai para a auditoria.
      await this.auditoria.registrar({
        acao: 'LOGIN_FALHA',
        atorId: usuario?.id ?? null,
        detalhes: {
          emailHash: hashEmail(dto.email),
          motivo: !usuario ? 'conta_inexistente' : usuario.bloqueadoEm ? 'conta_bloqueada' : 'senha_incorreta',
        },
      });
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    await this.auditoria.registrar({ acao: 'LOGIN_OK', atorId: usuario.id, alvoTipo: 'usuario', alvoId: usuario.id });
    return this.criarSessao(usuario, contexto, dto.lembrar === true);
  }

  /** Sempre termina sem erro, exista ou não a conta, para não permitir descobrir e-mails cadastrados. */
  async solicitarRecuperacao(email: string): Promise<void> {
    const usuario = await this.usuarios.buscarPorEmail(email);
    await this.auditoria.registrar({
      acao: 'RECUPERACAO_SOLICITADA',
      atorId: usuario?.id ?? null,
      detalhes: { emailHash: hashEmail(email), contaExiste: Boolean(usuario) },
    });
    if (!usuario) {
      return;
    }
    const token = gerarTokenAleatorio();
    await this.tokens.substituir(usuario.id, hashToken(token), new Date(Date.now() + VALIDADE_TOKEN_RECUPERACAO_MS));

    const frontUrl = this.config.get<string>('FRONT_URL', 'http://localhost:3000');
    const link = `${frontUrl}/auth/redefinir-senha?token=${token}`;
    try {
      await this.mail.enviar({
        para: usuario.email,
        assunto: 'Recuperação de senha',
        texto: `Olá, ${usuario.nome}. Para criar uma nova senha, acesse: ${link}\nO link expira em 30 minutos.`,
      });
    } catch (erro) {
      // O usuário pode pedir de novo; a falha não é exposta para manter a resposta uniforme.
      this.logger.error(`Falha ao enviar e-mail de recuperação para usuario=${usuario.id}`, (erro as Error).stack);
    }
  }

  async redefinirSenha(dto: RedefinirSenhaDto): Promise<void> {
    const token = await this.tokens.buscarValido(hashToken(dto.token));
    const trocou = token && (await this.tokens.consumirETrocarSenha(token, await gerarHashSenha(dto.novaSenha)));
    if (!trocou) {
      throw new BadRequestException('Link de recuperação inválido ou expirado');
    }
    await this.encerrarTodasAsSessoes(token.usuarioId);
    await this.auditoria.registrar({
      acao: 'RECUPERACAO_CONCLUIDA',
      atorId: token.usuarioId,
      alvoTipo: 'usuario',
      alvoId: token.usuarioId,
    });
  }

  async alterarSenha(usuarioId: string, dto: AlterarSenhaDto, contexto?: ContextoLogin): Promise<Sessao> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario || !(await verificarSenha(dto.senhaAtual, usuario.senhaHash))) {
      throw new BadRequestException('Senha atual incorreta');
    }
    const atualizado = await this.usuarios.atualizarSenha(usuarioId, await gerarHashSenha(dto.novaSenha));
    await this.encerrarTodasAsSessoes(usuarioId);
    await this.auditoria.registrar({ acao: 'SENHA_ALTERADA', atorId: usuarioId, alvoTipo: 'usuario', alvoId: usuarioId });
    return this.criarSessao(atualizado, contexto);
  }

  async perfil(usuarioId: string): Promise<UsuarioPublico> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) {
      throw new UnauthorizedException('Usuário não encontrado');
    }
    return paraPublico(usuario);
  }

  /**
   * Troca de e-mail em duas etapas: pede a senha, manda o link para o e-mail NOVO e só troca ao confirmar. Responde igual
   * quando o e-mail já pertence a outra conta (não revela contas) e nunca troca sem o link.
   */
  async solicitarTrocaEmail(usuarioId: string, novoEmailBruto: string, senha: string): Promise<void> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario || !(await verificarSenha(senha, usuario.senhaHash))) {
      throw new BadRequestException('Senha incorreta');
    }
    const novoEmail = novoEmailBruto.trim().toLowerCase();
    if (novoEmail === usuario.email) {
      throw new BadRequestException('Esse já é o seu e-mail');
    }
    await this.auditoria.registrar({ acao: 'EMAIL_TROCA_SOLICITADA', atorId: usuarioId, alvoTipo: 'usuario', alvoId: usuarioId, detalhes: { emailHash: hashEmail(novoEmail) } });
    if (await this.usuarios.buscarPorEmail(novoEmail)) {
      return;
    }
    const token = gerarTokenAleatorio();
    await this.prisma.$transaction([
      this.prisma.trocaEmail.deleteMany({ where: { usuarioId, usadoEm: null } }),
      this.prisma.trocaEmail.create({ data: { usuarioId, novoEmail, tokenHash: hashToken(token), expiraEm: new Date(Date.now() + VALIDADE_TROCA_EMAIL_MS) } }),
    ]);
    const frontUrl = this.config.get<string>('FRONT_URL', 'http://localhost:3000');
    try {
      await this.mail.enviar({
        para: novoEmail,
        assunto: 'Confirme o seu novo e-mail',
        texto: `Olá, ${usuario.nome}. Para usar este endereço no Combina, confirme: ${frontUrl}/conta/confirmar-email?token=${token}\nO link expira em 1 hora. Se não foi você, ignore: nada muda.`,
      });
    } catch (erro) {
      this.logger.error(`Falha ao enviar confirmação de troca de e-mail usuario=${usuarioId}`, (erro as Error).stack);
    }
  }

  /** Só vale para quem está logado na conta dona do pedido (o link sozinho, em outra conta, não faz nada). */
  async confirmarTrocaEmail(usuarioId: string, token: string, contexto?: ContextoLogin): Promise<Sessao> {
    const pedido = await this.prisma.trocaEmail.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!pedido || pedido.usadoEm || pedido.expiraEm < new Date() || pedido.usuarioId !== usuarioId) {
      throw new BadRequestException('Link de confirmação inválido ou expirado');
    }
    const anterior = await this.usuarios.buscarPorId(usuarioId);
    let atualizado: Usuario;
    try {
      atualizado = await this.prisma.$transaction(async (tx) => {
        await tx.trocaEmail.update({ where: { id: pedido.id }, data: { usadoEm: new Date() } });
        return tx.usuario.update({ where: { id: usuarioId }, data: { email: pedido.novoEmail, versaoSessao: { increment: 1 } } });
      });
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        throw new ConflictException('Este e-mail já está em uso por outra conta');
      }
      throw erro;
    }
    await this.encerrarTodasAsSessoes(usuarioId);
    await this.auditoria.registrar({ acao: 'EMAIL_ALTERADO', atorId: usuarioId, alvoTipo: 'usuario', alvoId: usuarioId });
    if (anterior) {
      try {
        await this.mail.enviar({ para: anterior.email, assunto: 'O e-mail da sua conta foi alterado', texto: `O e-mail da sua conta no Combina foi trocado para ${atualizado.email}. Se não foi você, redefina a senha e fale com o suporte.` });
      } catch (erro) {
        this.logger.error(`Falha ao avisar o e-mail antigo usuario=${usuarioId}`, (erro as Error).stack);
      }
    }
    return this.criarSessao(atualizado, contexto);
  }

  private async encerrarTodasAsSessoes(usuarioId: string): Promise<void> {
    await this.prisma.sessaoUsuario.updateMany({ where: { usuarioId, revogadaEm: null }, data: { revogadaEm: new Date() } });
  }

  private async criarSessao(usuario: Usuario, contexto?: ContextoLogin, lembrar = false): Promise<Sessao> {
    const sessao = await this.prisma.sessaoUsuario.create({
      data: { usuarioId: usuario.id, dispositivo: resumirDispositivo(contexto?.userAgent), ipMascarado: mascararIp(ipAtual()) },
      select: { id: true },
    });
    // "Manter conectado" estende só a validade; a sessão continua revogável (sid + versaoSessao).
    const accessToken = await this.jwt.signAsync(
      { sub: usuario.id, perfil: usuario.perfil, v: usuario.versaoSessao, sid: sessao.id },
      lembrar ? { expiresIn: '30d' } : undefined,
    );
    return { accessToken, usuario: paraPublico(usuario) };
  }
}
