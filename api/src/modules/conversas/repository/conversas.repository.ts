import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { Prisma, StatusSolicitacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ReputacaoRepository } from '../../avaliacoes/repository/reputacao.repository';
import type { ListarConversasDto } from '../dto/listar-conversas.dto';

export interface OutraParteConversa {
  nome: string;
  fotoUrl: string | null;
  notaMedia?: number | null;
  totalAvaliacoes?: number;
  novoNoCombina?: boolean;
}

export interface EventoConversa {
  id: string;
  nome: string;
  data: Date;
}

export interface UltimaMensagemConversa {
  previa: string;
  autor: 'ORGANIZADOR' | 'FORNECEDOR';
  data: Date;
}

export interface ConversaItem {
  solicitacaoId: string;
  outraParte: OutraParteConversa;
  evento: EventoConversa;
  status: StatusSolicitacao;
  ultimaMensagem: UltimaMensagemConversa | null;
  naoLidas: number;
  silenciada: boolean;
  arquivada: boolean;
}

export interface PaginaConversas {
  dados: ConversaItem[];
  proximoCursor: string | null;
}

interface LinhaConversaBase {
  solicitacao_id: string;
  status: StatusSolicitacao;
  mensagem_inicial: string;
  solicitacao_criado_em: Date;
  evento_id: string;
  evento_nome: string;
  evento_data: Date;
  organizador_id: string;
  organizador_nome: string;
  organizador_foto_url: string | null;
  perfil_fornecedor_id: string;
  fornecedor_usuario_id: string;
  fornecedor_nome_comercial: string;
  fornecedor_logo_url: string | null;
  fornecedor_usuario_foto_url: string | null;
  arquivada: boolean;
  lida_ate: Date;
  silenciada: boolean;
  data_ultima_mensagem: Date;
}

function codificarCursor(data: Date, solicitacaoId: string): string {
  return Buffer.from(`${data.toISOString()}_${solicitacaoId}`).toString('base64url');
}

function decodificarCursor(cursor: string): { data: Date; solicitacaoId: string } {
  try {
    const texto = Buffer.from(cursor, 'base64url').toString('utf8');
    const divisor = texto.indexOf('_');
    if (divisor <= 0) {
      throw new Error();
    }
    const dataStr = texto.slice(0, divisor);
    const solicitacaoId = texto.slice(divisor + 1);
    const data = new Date(dataStr);
    if (isNaN(data.getTime()) || !solicitacaoId) {
      throw new Error();
    }
    return { data, solicitacaoId };
  } catch {
    throw new BadRequestException('Cursor inválido.');
  }
}

@Injectable()
export class ConversasRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly reputacao?: ReputacaoRepository,
  ) {}

  async buscarSolicitacaoParaUsuario(solicitacaoId: string, usuarioId: string) {
    const solicitacao = await this.prisma.solicitacao.findUnique({
      where: { id: solicitacaoId },
      include: {
        evento: { select: { id: true, organizadorId: true, status: true, nome: true } },
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
      },
    });

    if (!solicitacao) return null;
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = solicitacao.perfilFornecedor.usuarioId === usuarioId;
    if (!ehOrganizador && !ehFornecedor) {
      return null;
    }

    return solicitacao;
  }

  async marcarComoLida(usuarioId: string, solicitacaoId: string): Promise<void> {
    const agora = new Date();
    await this.prisma.conversaLeitura.upsert({
      where: {
        usuarioId_solicitacaoId: {
          usuarioId,
          solicitacaoId,
        },
      },
      create: {
        usuarioId,
        solicitacaoId,
        lidaAte: agora,
        arquivada: false,
      },
      update: {
        lidaAte: agora,
      },
    });
  }

  async definirArquivada(usuarioId: string, solicitacaoId: string, arquivada: boolean): Promise<void> {
    await this.prisma.conversaLeitura.upsert({
      where: {
        usuarioId_solicitacaoId: {
          usuarioId,
          solicitacaoId,
        },
      },
      create: {
        usuarioId,
        solicitacaoId,
        arquivada,
      },
      update: {
        arquivada,
      },
    });
  }

  async contarTotalNaoLidas(usuarioId: string): Promise<number> {
    const resultado = await this.prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::int AS total
      FROM mensagens m
      INNER JOIN solicitacoes s ON s.id = m.solicitacao_id
      INNER JOIN eventos e ON e.id = s.evento_id
      INNER JOIN perfis_fornecedor pf ON pf.id = s.perfil_fornecedor_id
      LEFT JOIN conversas_leitura cl ON cl.solicitacao_id = s.id AND cl.usuario_id = ${usuarioId}::uuid
      WHERE (e.organizador_id = ${usuarioId}::uuid OR pf.usuario_id = ${usuarioId}::uuid)
        AND COALESCE(cl.arquivada, false) = false
        AND m.autor_id != ${usuarioId}::uuid
        AND m.ocultada_em IS NULL
        AND m.criado_em > COALESCE(cl.lida_ate, '1970-01-01'::timestamptz)
    `;
    return resultado[0]?.total ?? 0;
  }

  async contarNaoLidasDaConversa(usuarioId: string, solicitacaoId: string): Promise<number> {
    const resultado = await this.prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::int AS total
      FROM mensagens m
      LEFT JOIN conversas_leitura cl ON cl.solicitacao_id = m.solicitacao_id AND cl.usuario_id = ${usuarioId}::uuid
      WHERE m.solicitacao_id = ${solicitacaoId}::uuid
        AND m.autor_id != ${usuarioId}::uuid
        AND m.ocultada_em IS NULL
        AND m.criado_em > COALESCE(cl.lida_ate, '1970-01-01'::timestamptz)
    `;
    return resultado[0]?.total ?? 0;
  }

  async obterDadosAtualizacao(
    solicitacaoId: string,
    autorPapel: 'ORGANIZADOR' | 'FORNECEDOR',
    texto: string | null,
    ocultada?: boolean,
    tipoAnexo?: 'IMAGEM' | 'PDF',
  ): Promise<{
    solicitacaoId: string;
    autorId: string;
    destinatarioId: string;
    previa: string;
    naoLidasDestinatario: number;
  } | null> {
    const solicitacao = await this.prisma.solicitacao.findUnique({
      where: { id: solicitacaoId },
      select: {
        id: true,
        evento: { select: { organizadorId: true } },
        perfilFornecedor: { select: { usuarioId: true } },
      },
    });

    if (!solicitacao) return null;

    const organizadorId = solicitacao.evento.organizadorId;
    const fornecedorId = solicitacao.perfilFornecedor.usuarioId;
    const autorId = autorPapel === 'ORGANIZADOR' ? organizadorId : fornecedorId;
    const destinatarioId = autorPapel === 'ORGANIZADOR' ? fornecedorId : organizadorId;

    let textoBase = ocultada ? 'Mensagem oculta' : (texto ?? '');
    if (!ocultada && (!textoBase || textoBase.trim().length === 0)) {
      if (tipoAnexo === 'IMAGEM') {
        textoBase = '📷 Foto';
      } else if (tipoAnexo === 'PDF') {
        textoBase = '📄 Arquivo';
      }
    }
    const previa = textoBase.length > 100 ? `${textoBase.slice(0, 100)}…` : textoBase;

    const naoLidasDestinatario = await this.contarNaoLidasDaConversa(destinatarioId, solicitacaoId);

    return {
      solicitacaoId,
      autorId,
      destinatarioId,
      previa,
      naoLidasDestinatario,
    };
  }

  async listarConversas(usuarioId: string, dto: ListarConversasDto): Promise<PaginaConversas> {
    const limite = Math.min(Math.max(dto.limite ?? 20, 1), 50);
    const limiteMaisUm = limite + 1;

    let cursorCondicao = Prisma.sql``;
    if (dto.cursor) {
      const { data, solicitacaoId } = decodificarCursor(dto.cursor);
      cursorCondicao = Prisma.sql`
        AND (
          data_ultima_mensagem < ${data}::timestamptz
          OR (data_ultima_mensagem = ${data}::timestamptz AND solicitacao_id < ${solicitacaoId}::uuid)
        )
      `;
    }

    let filtroCondicao = Prisma.sql`AND arquivada = false`;
    if (dto.filtro === 'arquivadas') {
      filtroCondicao = Prisma.sql`AND arquivada = true`;
    } else if (dto.filtro === 'nao-lidas') {
      filtroCondicao = Prisma.sql`
        AND arquivada = false
        AND EXISTS (
          SELECT 1 FROM mensagens m_nl
          WHERE m_nl.solicitacao_id = conversas_base.solicitacao_id
            AND m_nl.autor_id != ${usuarioId}::uuid
            AND m_nl.ocultada_em IS NULL
            AND m_nl.criado_em > conversas_base.lida_ate
        )
      `;
    }

    let buscaCondicao = Prisma.sql``;
    if (dto.busca && dto.busca.trim().length > 0) {
      const termo = `%${dto.busca.trim()}%`;
      buscaCondicao = Prisma.sql`
        AND (
          evento_nome ILIKE ${termo}
          OR fornecedor_nome_comercial ILIKE ${termo}
          OR organizador_nome ILIKE ${termo}
        )
      `;
    }

    const linhas = await this.prisma.$queryRaw<LinhaConversaBase[]>`
      WITH conversas_base AS (
        SELECT
          s.id AS solicitacao_id,
          s.status AS status,
          s.mensagem AS mensagem_inicial,
          s.criado_em AS solicitacao_criado_em,
          e.id AS evento_id,
          e.nome AS evento_nome,
          e.data AS evento_data,
          e.organizador_id AS organizador_id,
          u_org.nome AS organizador_nome,
          u_org.foto_url AS organizador_foto_url,
          pf.id AS perfil_fornecedor_id,
          pf.usuario_id AS fornecedor_usuario_id,
          pf.nome_comercial AS fornecedor_nome_comercial,
          pf.logo_url AS fornecedor_logo_url,
          u_forn.foto_url AS fornecedor_usuario_foto_url,
          COALESCE(cl.arquivada, false) AS arquivada,
          COALESCE(cl.lida_ate, '1970-01-01'::timestamptz) AS lida_ate,
          (cs.id IS NOT NULL) AS silenciada,
          COALESCE(MAX(m.criado_em), s.criado_em) AS data_ultima_mensagem
        FROM solicitacoes s
        INNER JOIN eventos e ON e.id = s.evento_id
        INNER JOIN usuarios u_org ON u_org.id = e.organizador_id
        INNER JOIN perfis_fornecedor pf ON pf.id = s.perfil_fornecedor_id
        INNER JOIN usuarios u_forn ON u_forn.id = pf.usuario_id
        LEFT JOIN mensagens m ON m.solicitacao_id = s.id
        LEFT JOIN conversas_leitura cl ON cl.solicitacao_id = s.id AND cl.usuario_id = ${usuarioId}::uuid
        LEFT JOIN conversas_silenciadas cs ON cs.solicitacao_id = s.id AND cs.usuario_id = ${usuarioId}::uuid
        WHERE (e.organizador_id = ${usuarioId}::uuid OR pf.usuario_id = ${usuarioId}::uuid)
        GROUP BY
          s.id,
          s.status,
          s.mensagem,
          s.criado_em,
          e.id,
          e.nome,
          e.data,
          e.organizador_id,
          u_org.nome,
          u_org.foto_url,
          pf.id,
          pf.usuario_id,
          pf.nome_comercial,
          pf.logo_url,
          u_forn.foto_url,
          cl.arquivada,
          cl.lida_ate,
          cs.id
      )
      SELECT *
      FROM conversas_base
      WHERE 1=1
        ${filtroCondicao}
        ${buscaCondicao}
        ${cursorCondicao}
      ORDER BY data_ultima_mensagem DESC, solicitacao_id DESC
      LIMIT ${limiteMaisUm}
    `;

    const haMais = linhas.length > limite;
    const paginaLinhas = linhas.slice(0, limite);
    const solicitacaoIds = paginaLinhas.map((l) => l.solicitacao_id);

    if (solicitacaoIds.length === 0) {
      return { dados: [], proximoCursor: null };
    }

    const [ultimasMensagens, contagensNaoLidas] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{
          id: string;
          solicitacao_id: string;
          autor_id: string;
          texto: string | null;
          ocultada_em: Date | null;
          criado_em: Date;
          tipo_anexo: string | null;
        }>
      >`
        SELECT DISTINCT ON (m.solicitacao_id)
          m.id,
          m.solicitacao_id,
          m.autor_id,
          m.texto,
          m.ocultada_em,
          m.criado_em,
          (
            SELECT a.tipo::text
            FROM anexos_mensagem a
            WHERE a.mensagem_id = m.id
            ORDER BY CASE WHEN a.tipo = 'IMAGEM' THEN 1 ELSE 2 END, a.criado_em ASC
            LIMIT 1
          ) AS tipo_anexo
        FROM mensagens m
        WHERE m.solicitacao_id = ANY(${solicitacaoIds}::uuid[])
        ORDER BY m.solicitacao_id, m.criado_em DESC, m.id DESC
      `,
      this.prisma.$queryRaw<
        Array<{
          solicitacao_id: string;
          nao_lidas: number;
        }>
      >`
        SELECT
          m.solicitacao_id,
          COUNT(*)::int AS nao_lidas
        FROM mensagens m
        LEFT JOIN conversas_leitura cl ON cl.solicitacao_id = m.solicitacao_id AND cl.usuario_id = ${usuarioId}::uuid
        WHERE m.solicitacao_id = ANY(${solicitacaoIds}::uuid[])
          AND m.autor_id != ${usuarioId}::uuid
          AND m.ocultada_em IS NULL
          AND m.criado_em > COALESCE(cl.lida_ate, '1970-01-01'::timestamptz)
        GROUP BY m.solicitacao_id
      `,
    ]);

    const ultimasMap = new Map<string, (typeof ultimasMensagens)[0]>();
    for (const msg of ultimasMensagens) {
      ultimasMap.set(msg.solicitacao_id, msg);
    }

    const naoLidasMap = new Map<string, number>();
    for (const c of contagensNaoLidas) {
      naoLidasMap.set(c.solicitacao_id, c.nao_lidas);
    }

    const idsFornecedoresOutraParte = paginaLinhas
      .filter((r) => r.organizador_id === usuarioId)
      .map((r) => r.perfil_fornecedor_id);
    const idsClientesOutraParte = paginaLinhas
      .filter((r) => r.organizador_id !== usuarioId)
      .map((r) => r.organizador_id);

    const [resumosFornecedores, resumosClientes] = this.reputacao
      ? await Promise.all([
          this.reputacao.obterResumosFornecedoresEmLote(idsFornecedoresOutraParte),
          this.reputacao.obterResumosClientesEmLote(idsClientesOutraParte),
        ])
      : [null, null];

    const dados: ConversaItem[] = paginaLinhas.map((row) => {
      const souOrganizador = row.organizador_id === usuarioId;
      const rep = souOrganizador
        ? resumosFornecedores?.get(row.perfil_fornecedor_id)
        : resumosClientes?.get(row.organizador_id);
      const outraParte: OutraParteConversa = souOrganizador
        ? {
            nome: row.fornecedor_nome_comercial,
            fotoUrl: row.fornecedor_logo_url ?? row.fornecedor_usuario_foto_url ?? null,
            ...(rep
              ? {
                  notaMedia: rep.notaMedia,
                  totalAvaliacoes: rep.totalAvaliacoes,
                  novoNoCombina: rep.novoNoCombina,
                }
              : {}),
          }
        : {
            nome: row.organizador_nome,
            fotoUrl: row.organizador_foto_url ?? null,
            ...(rep
              ? {
                  notaMedia: rep.notaMedia,
                  totalAvaliacoes: rep.totalAvaliacoes,
                  novoNoCombina: rep.novoNoCombina,
                }
              : {}),
          };

      const msg = ultimasMap.get(row.solicitacao_id);
      let ultimaMensagem: UltimaMensagemConversa | null = null;

      if (msg) {
        const ocultada = Boolean(msg.ocultada_em);
        let previaTexto = ocultada ? 'Mensagem oculta' : (msg.texto ?? '');
        if (!ocultada && (!previaTexto || previaTexto.trim().length === 0)) {
          if (msg.tipo_anexo === 'IMAGEM') {
            previaTexto = '📷 Foto';
          } else if (msg.tipo_anexo === 'PDF') {
            previaTexto = '📄 Arquivo';
          }
        }
        const previa = previaTexto.length > 100 ? `${previaTexto.slice(0, 100)}…` : previaTexto;
        const autor: 'ORGANIZADOR' | 'FORNECEDOR' =
          msg.autor_id === row.organizador_id ? 'ORGANIZADOR' : 'FORNECEDOR';
        ultimaMensagem = {
          previa,
          autor,
          data: msg.criado_em,
        };
      } else if (row.mensagem_inicial) {
        const previaTexto = row.mensagem_inicial;
        const previa = previaTexto.length > 100 ? `${previaTexto.slice(0, 100)}…` : previaTexto;
        ultimaMensagem = {
          previa,
          autor: 'ORGANIZADOR',
          data: row.solicitacao_criado_em,
        };
      }

      return {
        solicitacaoId: row.solicitacao_id,
        outraParte,
        evento: {
          id: row.evento_id,
          nome: row.evento_nome,
          data: row.evento_data,
        },
        status: row.status,
        ultimaMensagem,
        naoLidas: naoLidasMap.get(row.solicitacao_id) ?? 0,
        silenciada: row.silenciada,
        arquivada: row.arquivada,
      };
    });

    const ultimoItem = haMais ? paginaLinhas[paginaLinhas.length - 1] : null;
    const proximoCursor = ultimoItem
      ? codificarCursor(ultimoItem.data_ultima_mensagem, ultimoItem.solicitacao_id)
      : null;

    return {
      dados,
      proximoCursor,
    };
  }
}
