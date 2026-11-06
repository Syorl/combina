import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TipoNotificacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { EmailsService } from '../../emails/service/emails.service';
import { HORA_VALIDA, NAO_PERTURBE_PADRAO, dentroDoPeriodo, textoResumo } from '../util/nao-perturbe.util';
import { PushService } from './push.service';

export interface PreferenciaNaoPerturbeResposta {
  ativo: boolean;
  inicio: string;
  fim: string;
}

/** "Não perturbe" (f9-13): preferência do usuário e o resumo único enviado quando o período acaba. */
@Injectable()
export class NaoPerturbeService {
  private readonly logger = new Logger(NaoPerturbeService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly push?: PushService,
    @Optional() private readonly emails?: EmailsService,
  ) {}

  async obter(usuarioId: string): Promise<PreferenciaNaoPerturbeResposta> {
    const pref = await this.prisma.preferenciaNaoPerturbe.findUnique({ where: { usuarioId } });
    return pref ? { ativo: pref.ativo, inicio: pref.inicio, fim: pref.fim } : { ...NAO_PERTURBE_PADRAO };
  }

  async salvar(usuarioId: string, dados: PreferenciaNaoPerturbeResposta): Promise<PreferenciaNaoPerturbeResposta> {
    if (!HORA_VALIDA.test(dados.inicio) || !HORA_VALIDA.test(dados.fim)) {
      throw new BadRequestException('Use horários no formato HH:MM');
    }
    if (dados.inicio === dados.fim) throw new BadRequestException('O início e o fim do não perturbe não podem ser iguais');
    const pref = await this.prisma.preferenciaNaoPerturbe.upsert({
      where: { usuarioId },
      create: { usuarioId, ativo: dados.ativo, inicio: dados.inicio, fim: dados.fim },
      update: { ativo: dados.ativo, inicio: dados.inicio, fim: dados.fim },
    });
    // Desligou: o que estava segurado sai já no próximo ciclo do resumo (não fica preso).
    return { ativo: pref.ativo, inicio: pref.inicio, fim: pref.fim };
  }

  /** A cada 5 minutos: quem saiu do não perturbe e tem algo segurado recebe um resumo só. */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async enviarResumos(agora: Date = new Date()): Promise<number> {
    const pendentes = await this.prisma.notificacao.findMany({
      where: { OR: [{ adiadoPush: true }, { adiadoEmail: true }] },
      select: { id: true, usuarioId: true, tipo: true, agrupadas: true, adiadoPush: true, adiadoEmail: true },
      take: 5000,
    });
    const porUsuario = new Map<string, typeof pendentes>();
    for (const p of pendentes) porUsuario.set(p.usuarioId, [...(porUsuario.get(p.usuarioId) ?? []), p]);

    let enviados = 0;
    for (const [usuarioId, itens] of porUsuario) {
      const pref = await this.prisma.preferenciaNaoPerturbe.findUnique({ where: { usuarioId } });
      if (pref?.ativo && dentroDoPeriodo(pref.inicio, pref.fim, agora)) continue; // ainda descansando

      const contagem = new Map<TipoNotificacao, number>();
      for (const i of itens) contagem.set(i.tipo, (contagem.get(i.tipo) ?? 0) + i.agrupadas);
      const ordenadas = [...contagem.entries()].sort((a, b) => b[1] - a[1]);
      const mensagem = textoResumo(ordenadas);

      // Marca antes de enviar: se o envio falhar, não repete o resumo a cada 5 minutos.
      const r = await this.prisma.notificacao.updateMany({
        where: { id: { in: itens.map((i) => i.id) }, OR: [{ adiadoPush: true }, { adiadoEmail: true }] },
        data: { adiadoPush: false, adiadoEmail: false },
      });
      if (r.count === 0) continue;

      if (itens.some((i) => i.adiadoPush) && this.push) {
        await this.push
          .enviarParaUsuario(usuarioId, { titulo: 'Resumo do Combina', mensagem, link: '/notificacoes', tipo: 'combina-resumo' })
          .catch((e) => this.logger.warn(`Falha no push do resumo: ${String(e)}`));
      }
      if (itens.some((i) => i.adiadoEmail) && this.emails) {
        const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { email: true, nome: true } });
        if (usuario?.email) {
          await this.emails
            .enviarEmailModelo(usuario.email, 'notificacao-generica', {
              destinatarioNome: usuario.nome,
              titulo: 'Enquanto você descansava',
              mensagem,
              link: '/notificacoes',
            })
            .catch((e) => this.logger.warn(`Falha no e-mail do resumo: ${String(e)}`));
        }
      }
      enviados++;
    }
    return enviados;
  }
}
