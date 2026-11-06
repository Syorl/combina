import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../../shared/mail/mail.service';
import type { EmailRenderizado } from '../modelos/layout-base';
import { modeloBoasVindas } from '../modelos/boas-vindas.modelo';
import { modeloConfirmarEmail } from '../modelos/confirmar-email.modelo';
import { modeloRedefinirSenha } from '../modelos/redefinir-senha.modelo';
import { modeloTrocaEmail } from '../modelos/troca-email.modelo';
import { modeloNovaProposta } from '../modelos/nova-proposta.modelo';
import { modeloPropostaAceita } from '../modelos/proposta-aceita.modelo';
import { modeloSinalConfirmado } from '../modelos/sinal-confirmado.modelo';
import { modeloLembreteSaldo } from '../modelos/lembrete-saldo.modelo';
import { modeloLembreteEvento } from '../modelos/lembrete-evento.modelo';
import { modeloAvaliarEvento } from '../modelos/avaliar-evento.modelo';
import { modeloNovaMensagem } from '../modelos/nova-mensagem.modelo';
import { modeloComunicadoAdmin } from '../modelos/comunicado-admin.modelo';
import { modeloNotificacaoGenerica } from '../modelos/notificacao-generica.modelo';
import { modeloConviteEvento } from '../modelos/convite-evento.modelo';

export const MODELOS_VALIDOS = [
  'boas-vindas',
  'confirmar-email',
  'redefinir-senha',
  'troca-email',
  'nova-proposta',
  'proposta-aceita',
  'sinal-confirmado',
  'lembrete-saldo',
  'lembrete-evento',
  'avaliar-evento',
  'nova-mensagem',
  'comunicado-admin',
  'convite-evento',
] as const;

export type TipoModeloValido = (typeof MODELOS_VALIDOS)[number];

@Injectable()
export class EmailsService {
  constructor(
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  obterSiteUrl(): string {
    const url =
      this.config.get<string>('SITE_URL') ||
      this.config.get<string>('FRONT_URL') ||
      'http://localhost:3000';
    return url.replace(/\/+$/, '');
  }

  obterModelosValidos(): string[] {
    return [...MODELOS_VALIDOS];
  }

  normalizarNomeModelo(nome: string): string {
    return nome
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .toLowerCase()
      .trim();
  }

  renderizarModelo(modeloBruto: string, dados: Record<string, any> = {}): EmailRenderizado {
    const modelo = this.normalizarNomeModelo(modeloBruto);
    const siteUrl = dados.siteUrl || this.obterSiteUrl();
    const dadosComSite = { ...dados, siteUrl };

    switch (modelo) {
      case 'boas-vindas':
        return modeloBoasVindas(dadosComSite as any);
      case 'confirmar-email':
        return modeloConfirmarEmail(dadosComSite as any);
      case 'redefinir-senha':
        return modeloRedefinirSenha(dadosComSite as any);
      case 'troca-email':
        return modeloTrocaEmail(dadosComSite as any);
      case 'nova-proposta':
        return modeloNovaProposta(dadosComSite as any);
      case 'proposta-aceita':
        return modeloPropostaAceita(dadosComSite as any);
      case 'sinal-confirmado':
        return modeloSinalConfirmado(dadosComSite as any);
      case 'lembrete-saldo':
        return modeloLembreteSaldo(dadosComSite as any);
      case 'lembrete-evento':
        return modeloLembreteEvento(dadosComSite as any);
      case 'avaliar-evento':
        return modeloAvaliarEvento(dadosComSite as any);
      case 'nova-mensagem':
        return modeloNovaMensagem(dadosComSite as any);
      case 'comunicado-admin':
        return modeloComunicadoAdmin(dadosComSite as any);
      case 'convite-evento':
        return modeloConviteEvento(dadosComSite as any);
      case 'notificacao-generica':
        return modeloNotificacaoGenerica(dadosComSite as any);
      default:
        throw new BadRequestException(
          `Modelo de e-mail '${modeloBruto}' não reconhecido. Modelos suportados: ${MODELOS_VALIDOS.join(', ')}`,
        );
    }
  }

  async enviarEmailModelo(para: string, modelo: string, dados: Record<string, any> = {}): Promise<void> {
    const renderizado = this.renderizarModelo(modelo, dados);
    await this.mail.enviar({
      para,
      assunto: renderizado.assunto,
      texto: renderizado.texto,
      html: renderizado.html,
    });
  }
}
