import { notFound } from 'next/navigation';
import { TelaDemo } from '@/features/demo/tela-demo';
import { isDemoAtiva } from '@/lib/demo-ambiente';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Demonstração em 1 Clique',
};

export default function DemoPage() {
  if (!isDemoAtiva()) {
    notFound();
  }

  return <TelaDemo />;
}
