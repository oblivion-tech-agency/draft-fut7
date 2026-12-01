import type { Metadata } from 'next';
import { Sobres } from '@/components/draft7/premios/Sobres';

export const metadata: Metadata = {
  title: 'Sobres - Draft7',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Sobres />;
}
