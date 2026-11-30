import type { Metadata } from 'next';
import { AdminPremios } from '@/components/draft7/premios/AdminPremios';

export const metadata: Metadata = {
  title: 'Admin premios - Draft7',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <AdminPremios />;
}
