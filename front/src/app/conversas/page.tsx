import { IlustracaoVazio } from '@/components/ui/ilustracoes';

export const metadata = { title: 'Conversas' };

/** Coluna da direita no computador, quando nenhuma conversa está aberta (no celular só a lista aparece). */
export default function Conversas() {
  return (
    <div className="flex h-full min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border-[1.5px] border-dashed border-combina-border-focus p-8 text-center">
      <IlustracaoVazio nome="mensagem" />
      <p className="max-w-xs text-[15px] leading-[22px] text-combina-text-subtle">Escolha uma conversa na lista para ver as mensagens.</p>
    </div>
  );
}
