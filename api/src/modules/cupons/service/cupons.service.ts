import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Logger } from '@nestjs/common';
import { Cupom, EscopoCupom, Prisma, StatusProposta, TipoDescontoCupom } from '../../../generated/prisma/client';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { AtualizarCupomDto, CriarCupomDto, ValidarCupomDto } from '../dto/cupons.dto';
import { CuponsRepository } from '../repository/cupons.repository';
import { calcularDesconto, dec, gerarCodigo, MSG_CUPOM_INVALIDO, normalizarCodigo } from '../utils/cupom.util';

export type ContextoCupom = 'AGORA' | 'PROPOSTAS';

export interface CupomResposta {
  id: string;
  codigo: string;
  tipo: TipoDescontoCupom;
  valor: string;
  minimoPedido: string | null;
  validoAte: Date | null;
  limiteTotal: number | null;
  limitePorCliente: number | null;
  escopo: EscopoCupom;
  ativo: boolean;
  desativadoPeloAdmin: boolean;
  usos: number;
  descontoDado: string;
}

export interface PreviaCupom {
  codigo: string;
  desconto: string;
  base: string;
  total: string;
  descricao: string;
}

const escopoVale = (escopo: EscopoCupom, contexto: ContextoCupom) => escopo === EscopoCupom.AMBOS || escopo === (contexto as EscopoCupom);

function descricaoDoCupom(c: Pick<Cupom, 'tipo' | 'valor'>): string {
  return c.tipo === TipoDescontoCupom.PERCENTUAL ? `${new Prisma.Decimal(c.valor).toFixed(0)}% de desconto` : `R$ ${dec(c.valor).replace('.', ',')} de desconto`;
}

@Injectable()
export class CuponsService {
  private readonly logger = new Logger(CuponsService.name);

  constructor(
    private readonly repo: CuponsRepository,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ------------------------------------------------------------------ Fornecedor

  private async perfilOuErro(usuarioId: string) {
    const perfil = await this.repo.perfilDoUsuario(usuarioId);
    if (!perfil) throw new NotFoundException('Crie o perfil da sua loja antes de criar cupons.');
    return perfil;
  }

  private projetar(c: Cupom, descontoDado?: Prisma.Decimal): CupomResposta {
    return {
      id: c.id,
      codigo: c.codigo,
      tipo: c.tipo,
      valor: dec(c.valor),
      minimoPedido: c.minimoPedido ? dec(c.minimoPedido) : null,
      validoAte: c.validoAte,
      limiteTotal: c.limiteTotal,
      limitePorCliente: c.limitePorCliente,
      escopo: c.escopo,
      ativo: c.ativo && !c.desativadoPorAdminEm,
      desativadoPeloAdmin: c.desativadoPorAdminEm !== null,
      usos: c.usosTotais,
      descontoDado: dec(descontoDado ?? 0),
    };
  }

  async criar(usuarioId: string, dto: CriarCupomDto): Promise<CupomResposta> {
    const perfil = await this.perfilOuErro(usuarioId);
    const valor = new Prisma.Decimal(dto.valor);
    if (valor.lte(0)) throw new BadRequestException('O desconto deve ser maior que zero.');
    if (dto.tipo === TipoDescontoCupom.PERCENTUAL && valor.gt(90)) throw new BadRequestException('O desconto percentual vai até 90%.');
    const validoAte = dto.validoAte ? new Date(dto.validoAte) : null;
    if (validoAte && validoAte.getTime() <= Date.now()) throw new BadRequestException('A validade deve ser futura.');

    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const codigo = dto.codigo ?? gerarCodigo();
      try {
        const criado = await this.repo.criar({
          perfilFornecedorId: perfil.id,
          codigo,
          tipo: dto.tipo,
          valor,
          minimoPedido: dto.minimoPedido ? new Prisma.Decimal(dto.minimoPedido) : null,
          validoAte,
          limiteTotal: dto.limiteTotal ?? null,
          limitePorCliente: dto.limitePorCliente ?? null,
          escopo: dto.escopo,
        });
        return this.projetar(criado);
      } catch (erro) {
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
          // Código escolhido pelo fornecedor já existe: avisa; gerado: tenta outro.
          if (dto.codigo) throw new ConflictException('Esse código já está em uso. Escolha outro.');
          continue;
        }
        throw erro;
      }
    }
    throw new ConflictException('Não foi possível gerar um código. Tente novamente.');
  }

  async listarDoFornecedor(usuarioId: string): Promise<CupomResposta[]> {
    const perfil = await this.perfilOuErro(usuarioId);
    const cupons = await this.repo.listarDoFornecedor(perfil.id);
    const descontos = await this.repo.descontoPorCupom(cupons.map((c) => c.id));
    return cupons.map((c) => this.projetar(c, descontos.get(c.id)));
  }

  async atualizar(usuarioId: string, id: string, dto: AtualizarCupomDto): Promise<CupomResposta> {
    const perfil = await this.perfilOuErro(usuarioId);
    const cupom = await this.repo.buscarDoFornecedor(id, perfil.id);
    if (!cupom) throw new NotFoundException('Cupom não encontrado.');
    if (dto.ativo === true && cupom.desativadoPorAdminEm) throw new ForbiddenException('Este cupom foi desativado pela administração.');
    if (dto.limiteTotal !== undefined && dto.limiteTotal < cupom.usosTotais) throw new BadRequestException('O limite não pode ser menor que os usos já feitos.');
    const validoAte = dto.validoAte ? new Date(dto.validoAte) : undefined;
    if (validoAte && validoAte.getTime() <= Date.now()) throw new BadRequestException('A validade deve ser futura.');
    const atualizado = await this.repo.atualizar(id, { ativo: dto.ativo, validoAte, limiteTotal: dto.limiteTotal });
    return this.projetar(atualizado);
  }

  // ------------------------------------------------------------------ Cliente

  async meusCupons(usuarioId: string): Promise<CupomResposta[]> {
    return (await this.repo.meusCupons(usuarioId)).filter((c) => c.limiteTotal === null || c.usosTotais < c.limiteTotal).map((c) => this.projetar(c));
  }

  /**
   * Prévia do desconto (carrinho do Agora ou aceite de proposta). Não registra uso. Qualquer motivo de recusa devolve a
   * mesma mensagem, para ninguém descobrir cupons por tentativa; só o mínimo do pedido é dito (e só para cupom válido).
   */
  async validar(usuarioId: string, dto: ValidarCupomDto): Promise<PreviaCupom> {
    let base: Prisma.Decimal;
    let perfilFornecedorId: string;
    if (dto.contexto === 'AGORA') {
      if (!dto.perfilFornecedorId || !dto.subtotal) throw new BadRequestException('Informe o fornecedor e o subtotal do carrinho.');
      base = new Prisma.Decimal(dto.subtotal);
      perfilFornecedorId = dto.perfilFornecedorId;
    } else {
      if (!dto.propostaId) throw new BadRequestException('Informe a proposta.');
      const proposta = await this.repo.propostaDoOrganizador(dto.propostaId, usuarioId);
      if (!proposta || proposta.status !== StatusProposta.ENVIADA || proposta.validaAte < new Date()) throw new NotFoundException('Proposta não encontrada.');
      base = proposta.valor;
      perfilFornecedorId = proposta.solicitacao.perfilFornecedorId;
    }
    const cupom = await this.repo.buscarPorCodigo(normalizarCodigo(dto.codigo));
    const usosDoUsuario = cupom ? await this.repo.contarUsosDoUsuario(cupom.id, usuarioId) : 0;
    const desconto = this.conferir(cupom, usuarioId, dto.contexto, perfilFornecedorId, base, usosDoUsuario);
    return { codigo: cupom!.codigo, desconto: dec(desconto), base: dec(base), total: dec(base.sub(desconto)), descricao: descricaoDoCupom(cupom!) };
  }

  /** Regras do cupom, sem efeitos colaterais. Lança a mensagem genérica em qualquer falha. */
  private conferir(cupom: Cupom | null, usuarioId: string, contexto: ContextoCupom, perfilFornecedorId: string, base: Prisma.Decimal, usosDoUsuario: number): Prisma.Decimal {
    const invalido = () => new NotFoundException(MSG_CUPOM_INVALIDO);
    if (!cupom || !cupom.ativo || cupom.desativadoPorAdminEm) throw invalido();
    if (cupom.validoAte && cupom.validoAte.getTime() <= Date.now()) throw invalido();
    if (!escopoVale(cupom.escopo, contexto)) throw invalido();
    if (cupom.perfilFornecedorId && cupom.perfilFornecedorId !== perfilFornecedorId) throw invalido();
    if (cupom.donoUsuarioId && cupom.donoUsuarioId !== usuarioId) throw invalido();
    if (cupom.limiteTotal !== null && cupom.usosTotais >= cupom.limiteTotal) throw invalido();
    if (cupom.limitePorCliente !== null && usosDoUsuario >= cupom.limitePorCliente) throw invalido();
    if (cupom.minimoPedido && base.lt(cupom.minimoPedido)) throw new BadRequestException(`Este cupom vale para pedidos a partir de R$ ${dec(cupom.minimoPedido).replace('.', ',')}.`);
    return calcularDesconto(cupom.tipo, cupom.valor, base);
  }

  /**
   * Usa o cupom DENTRO da transação do pedido/aceite. O cupom é travado (`FOR UPDATE`) antes de conferir os limites,
   * então duas compras ao mesmo tempo nunca passam do limite total nem do limite por cliente; o CHECK do banco é a rede de segurança.
   * `base` vem sempre do servidor (soma dos itens ou valor da proposta).
   */
  async consumir(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    p: { codigo: string; contexto: ContextoCupom; perfilFornecedorId: string; base: Prisma.Decimal; pedidoAgoraId?: string; propostaId?: string },
  ): Promise<{ cupomId: string; valorDesconto: Prisma.Decimal }> {
    const achado = await tx.cupom.findUnique({ where: { codigo: normalizarCodigo(p.codigo) }, select: { id: true } });
    if (!achado) throw new NotFoundException(MSG_CUPOM_INVALIDO);
    await tx.$queryRaw`SELECT id FROM cupons WHERE id = ${achado.id}::uuid FOR UPDATE`;
    const cupom = await tx.cupom.findUnique({ where: { id: achado.id } });
    const usosDoUsuario = await tx.usoCupom.count({ where: { cupomId: achado.id, usuarioId } });
    const valorDesconto = this.conferir(cupom, usuarioId, p.contexto, p.perfilFornecedorId, p.base, usosDoUsuario);
    await tx.cupom.update({ where: { id: achado.id }, data: { usosTotais: { increment: 1 } } });
    await tx.usoCupom.create({ data: { cupomId: achado.id, usuarioId, pedidoAgoraId: p.pedidoAgoraId, propostaId: p.propostaId, valorDesconto } });
    return { cupomId: achado.id, valorDesconto };
  }

  // ------------------------------------------------------------------ Admin

  async listarParaAdmin(pagina: number, porPagina: number): Promise<RespostaPaginada<CupomResposta & { fornecedor: string }>> {
    const { dados, total } = await this.repo.listarTodos(pagina, porPagina);
    const descontos = await this.repo.descontoPorCupom(dados.map((c) => c.id));
    return {
      dados: dados.map((c) => ({ ...this.projetar(c, descontos.get(c.id)), fornecedor: c.perfilFornecedor?.nomeComercial ?? 'Plataforma' })),
      total,
      pagina,
      porPagina,
      totalPaginas: Math.max(1, Math.ceil(total / porPagina)),
    };
  }

  async desativarPorAdmin(adminId: string, id: string): Promise<CupomResposta> {
    const cupom = await this.repo.buscarPorId(id);
    if (!cupom) throw new NotFoundException('Cupom não encontrado.');
    const atualizado = await this.repo.atualizar(id, { ativo: false, desativadoPorAdminEm: cupom.desativadoPorAdminEm ?? new Date() });
    await this.auditoria.registrar({ acao: 'ADMIN_CUPOM_DESATIVADO', atorId: adminId, alvoTipo: 'cupom', alvoId: id, detalhes: { codigo: cupom.codigo } });
    return this.projetar(atualizado);
  }

  // ------------------------------------------------------------------ Indicação (Agora)

  /** Quem indicou ganha um cupom simbólico da plataforma quando o indicado conclui o primeiro pedido do Agora. */
  @Cron(CronExpression.EVERY_MINUTE)
  async concederCuponsDeIndicacao(): Promise<number> {
    let concedidos = 0;
    try {
      for (const indicacao of await this.repo.indicacoesComPrimeiroPedido()) {
        const validoAte = new Date(Date.now() + 60 * 24 * 3_600_000);
        if (await this.repo.concederIndicacao(indicacao.id, indicacao.indicadorId, gerarCodigo(10), validoAte)) concedidos++;
      }
    } catch (erro) {
      this.logger.warn(`Falha ao conceder cupons de indicação: ${(erro as Error).message}`);
    }
    return concedidos;
  }
}
