'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { EyeOff, Printer } from 'lucide-react';
import { adminFetch, useAdminPassword } from '@/lib/draft7/adminSession';
import { drawnMessage, nominees, percent, Results } from '@/lib/draft7/podio';
import { AdminLogin } from '@/components/draft7/AdminLogin';

/** Tarjetas para los sobres: el contenido solo aparece al imprimir. */
export const Sobres: React.FC = () => {
  const [results, setResults] = useState<Results | null>(null);
  const load = useCallback(async (pwd: string) => {
    setResults(await adminFetch('/api/draft7/premios/resultados', pwd));
  }, []);
  const { password, checking, error, login } = useAdminPassword(load);

  if (checking) return <div className="bg-background-dark min-h-[80vh]" />;

  if (!password || !results) {
    return (
      <div className="bg-background-dark text-white min-h-screen">
        {error && <p className="text-center text-red-400 pt-8 px-4">{error}</p>}
        <AdminLogin subtitle="Sobres de la ceremonia" onLogin={login} />
      </div>
    );
  }

  const { awards } = results;

  return (
    <>
      <style>{'@page { size: A4 portrait; margin: 10mm; }'}</style>

      <div className="print:hidden bg-background-dark text-white min-h-screen">
        <div className="max-w-xl mx-auto px-4 py-16 flex flex-col items-center gap-5 text-center">
          <div className="size-16 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
            <Printer className="size-8" />
          </div>
          <h1 className="text-3xl font-black italic">Sobres</h1>
          <p className="text-slate-300">
            {awards.length} tarjetas con la terna, el ganador, los porcentajes y el mensaje elegido,
            más las etiquetas para pegar afuera. Son dos tarjetas por hoja A4, para cortar al medio.
          </p>
          <p className="flex items-start gap-3 text-left text-sm rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
            <EyeOff className="size-5 shrink-0" />
            En esta pantalla no se ve nada, pero la vista previa de impresión muestra los ganadores.
            Si querés que sea sorpresa para vos, que imprima otra persona.
          </p>
          <button
            onClick={() => window.print()}
            className="w-full h-14 rounded-xl bg-primary text-background-dark text-lg font-black"
          >
            Imprimir
          </button>
          <Link href="/draft7/admin/premios" className="text-slate-400 hover:text-white text-sm">
            Volver al admin
          </Link>
        </div>
      </div>

      <div className="hidden print:block bg-white text-black">
        {awards.map((a) => {
          const rows = nominees(results, a.id);
          const winners = rows.filter((r) => r.place === 1);
          const message = drawnMessage(results.messages, a.id);
          return (
            <section
              key={a.id}
              className="h-[136mm] break-inside-avoid border-b border-dashed border-gray-400 flex flex-col items-center justify-center gap-4 px-8 text-center"
            >
              <div>
                <p className="text-4xl">{a.emoji}</p>
                <h2 className="text-2xl font-black">{a.title}</h2>
                <p className="text-sm">{a.description}</p>
              </div>
              <p className="text-base">
                <span className="block text-xs uppercase tracking-widest">La terna</span>
                {rows.map((r) => r.member_name).join(' · ')}
              </p>
              <div className="border-2 border-black rounded-2xl px-10 py-4">
                <p className="text-xs uppercase tracking-widest">
                  {winners.length > 1 ? 'Empate. Ganan' : 'El ganador es'}
                </p>
                <p className="text-4xl font-black">
                  {winners.map((r) => r.member_name).join(' y ')}
                </p>
                {winners[0] && (
                  <p className="text-2xl font-bold">
                    {percent(results, winners[0])}
                    {winners.length > 1 && ' cada uno'}
                  </p>
                )}
              </div>
              <p className="text-sm">
                {rows
                  .filter((r) => r.place > 1)
                  .sort((x, y) => x.place - y.place)
                  .map((r) => `${r.member_name} ${percent(results, r)}`)
                  .join(' · ')}
              </p>
              {message && (
                <p className="max-w-[150mm] border-t border-dashed border-gray-400 pt-3 text-lg italic">
                  <span className="block text-xs not-italic uppercase tracking-widest">
                    Mensaje anónimo{winners.length > 1 && ` para ${message.member_name}`}
                  </span>
                  “{message.body}”
                </p>
              )}
            </section>
          );
        })}

        {/* Etiquetas para el frente del sobre. */}
        <div className="break-before-page grid grid-cols-2">
          {awards.map((a, i) => (
            <div
              key={a.id}
              className="h-[34mm] break-inside-avoid border border-dashed border-gray-400 flex items-center justify-center gap-3 px-4"
            >
              <span className="text-3xl">{a.emoji}</span>
              <span>
                <span className="block text-xs">Sobre {i + 1}</span>
                <span className="block text-lg font-black leading-tight">{a.title}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
