import type { Metadata } from 'next';
import { Votar } from '@/components/draft7/premios/Votar';

export const metadata: Metadata = {
  title: 'Premios - Draft7',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Votar />;
}
