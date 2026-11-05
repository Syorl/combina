'use client';

import { useState } from 'react';
import { FormAcao, AreaTexto } from '@/components/ui/form-acao';
import { Campo } from '@/components/ui/campos';
import { CampoData } from '@/components/ui/campo-data';
import { CampoHora } from '@/components/ui/campo-hora';
import { Selecao } from '@/components/ui/selecao';
import { criarComunicado } from './actions-gestao';
import { PUBLICOS_COMUNICADO } from './tipos-gestao';

export function FormComunicado() {
  const [titulo, setTitulo] = useState('');
  const [textoAtual, setTextoAtual] = useState('');
  const [agendar, setAgendar] = useState(false);
  return (
    <FormAcao acao={criarComunicado} enviar={agendar ? 'Agendar comunicado' : 'Enviar comunicado'} icone="sino" rascunho="comunicado">
      {() => (
        <>
          <Selecao
            id="publico"
            rotulo="Para quem"
            required
            defaultValue="TODOS"
            opcoes={Object.entries(PUBLICOS_COMUNICADO).map(([valor, rotulo]) => ({ valor, rotulo }))}
          />
          <Campo
            rotulo="Título"
            id="titulo"
            required
            minLength={3}
            maxLength={120}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            ajuda={`${titulo.length}/120 caracteres`}
          />
          <AreaTexto
            id="texto"
            rotulo="Mensagem"
            required
            minLength={5}
            maxLength={2000}
            rows={5}
            value={textoAtual}
            onChange={(e) => setTextoAtual(e.target.value)}
          />
          <p className="-mt-3 text-[13px] text-combina-text-muted">{textoAtual.length}/2000 caracteres</p>
          <Campo rotulo="Link (opcional)" id="link" maxLength={255} placeholder="/painel" ajuda="Caminho do próprio site que abre ao tocar na notificação." />
          <Selecao
            id="quando"
            rotulo="Quando enviar"
            defaultValue="agora"
            aoMudar={(v) => setAgendar(v === 'agendar')}
            opcoes={[{ valor: 'agora', rotulo: 'Agora' }, { valor: 'agendar', rotulo: 'Agendar' }]}
          />
          {agendar ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoData id="data" rotulo="Data do envio" required />
              <CampoHora id="hora" rotulo="Hora do envio" required />
            </div>
          ) : null}
          <p className="text-sm text-combina-text-muted">Quem desligou as notificações de novidades não recebe. Depois de enviado, o comunicado não pode ser desfeito; agendados podem ser cancelados.</p>
        </>
      )}
    </FormAcao>
  );
}
