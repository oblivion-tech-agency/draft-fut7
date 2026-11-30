import type { Metadata } from 'next';
import { Ceremonia } from '@/components/draft7/premios/Ceremonia';

export const metadata: Metadata = {
  title: 'Ceremonia - Draft7',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Ceremonia />;
}
