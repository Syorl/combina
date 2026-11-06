import { isDemoAtiva } from '@/lib/demo-ambiente';
import { PainelRoteiroDemo } from './painel-roteiro-demo';

export function ContainerDemo() {
  if (!isDemoAtiva()) {
    return null;
  }

  return <PainelRoteiroDemo />;
}
