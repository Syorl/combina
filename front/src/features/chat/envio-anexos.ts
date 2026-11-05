import type { MensagemChat } from '@/types/dominio';

export interface RespostaEnvioAnexos {
  ok: boolean;
  mensagem?: MensagemChat;
  erro?: string;
}

/**
 * Envia texto e/ou até 4 arquivos para a rota BFF via multipart/form-data.
 * Reporta o progresso de upload no navegador (0 a 100%).
 */
export function enviarMensagemComAnexos(
  solicitacaoId: string,
  texto: string,
  arquivos: File[],
  aoProgredir?: (porcentagem: number) => void,
): Promise<RespostaEnvioAnexos> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();

    if (texto.trim()) {
      formData.append('texto', texto.trim());
    }
    for (const arq of arquivos) {
      formData.append('anexos', arq, arq.name);
    }

    if (xhr.upload && aoProgredir) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.round((event.loaded / event.total) * 100);
          aoProgredir(pct);
        }
      };
    }

    xhr.onload = () => {
      try {
        const dados = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          const mensagem: MensagemChat = dados.mensagem ?? dados;
          resolve({ ok: true, mensagem });
        } else {
          resolve({
            ok: false,
            erro: dados.erro ?? 'Não foi possível enviar a mensagem com anexos.',
          });
        }
      } catch {
        resolve({
          ok: false,
          erro: 'Erro ao processar resposta do servidor.',
        });
      }
    };

    xhr.onerror = () => {
      resolve({
        ok: false,
        erro: 'Falha na rede ao enviar os arquivos. Tente novamente.',
      });
    };

    xhr.open('POST', `/bff/conversas/${solicitacaoId}/mensagens`);
    xhr.send(formData);
  });
}
