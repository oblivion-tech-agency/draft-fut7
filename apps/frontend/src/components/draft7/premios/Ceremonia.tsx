'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { avatarFor, useAvatars } from '@/lib/draft7/avatars';
import { adminFetch, useAdminPassword } from '@/lib/draft7/adminSession';
import { AdminLogin } from '@/components/draft7/AdminLogin';
import { PlayerAvatar } from '@/components/draft7/sala/PlayerAvatar';
import { cn } from '@/lib/utils';
import { Award, PodiumRow } from '@/types/premios';

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

export const Ceremonia: React.FC = () => {
  const [awards, setAwards] = useState<Award[]>([]);
  const [podium, setPodium] = useState<PodiumRow[]>([]);
  const [index, setIndex] = useState(0);
  // Cuántos puestos del premio actual ya se mostraron (del último al primero).
  const [shown, setShown] = useState(0);
  const avatars = useAvatars(podium.map((p) => p.member_name));

  const load = useCallback(async (pwd: string) => {
    const json = await adminFetch('/api/draft7/premios/resultados', pwd);
    setAwards(json.awards);
    setPodium(json.podium);
  }, []);
  const { password, checking, error, login } = useAdminPassword(load);

  const award = awards[index];
  const rows = award ? podium.filter((p) => p.award_id === award.id) : [];
  const places = Array.from(new Set(rows.map((r) => r.place))).sort((a, b) => b - a);
  const finished = shown >= places.length;
  const isLast = index >= awards.length - 1;

  const next = useCallback(() => {
    if (!finished) setShown((s) => s + 1);
    else if (!isLast) {
      setIndex((i) => i + 1);
      setShown(0);
    }
  }, [finished, isLast]);

  const prev = useCallback(() => {
    if (shown > 0) setShown((s) => s - 1);
    else if (index > 0) {
      setIndex((i) => i - 1);
      setShown(0);
    }
  }, [shown, index]);

  useEffect(() => {
    if (!password) return;
    const onKey = (e: KeyboardEvent) => {
      // Con foco en un botón, espacio y enter ya disparan su click.
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (['ArrowRight', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [password, next, prev]);

  if (checking) return <div className="bg-background-dark min-h-[80vh]" />;

  if (!password || !award) {
    return (
      <div className="bg-background-dark text-white min-h-screen">
        {error && <p className="text-center text-red-400 pt-8 px-4">{error}</p>}
        <AdminLogin subtitle="Ceremonia de premios" onLogin={login} />
      </div>
    );
  }

  const visible = places.slice(0, shown);

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-background-dark text-white">
      <div className="min-h-full flex flex-col items-center px-4 py-8 gap-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={award.id}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            className="text-center"
          >
            <p className="text-slate-400 text-sm tabular-nums">
              {index + 1} de {awards.length}
            </p>
            <div className="text-7xl md:text-8xl my-2">{award.emoji}</div>
            <h1 className="text-4xl md:text-6xl font-black italic text-primary text-balance">
              {award.title}
            </h1>
            <p className="text-lg md:text-2xl text-slate-300 mt-2 text-balance">
              {award.description}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* El primer puesto queda arriba: se revela de abajo hacia arriba. */}
        <div className="flex-1 w-full max-w-4xl flex flex-col-reverse justify-end gap-4">
          {visible.map((place) => {
            const group = rows.filter((r) => r.place === place);
            const first = place === 1;
            return (
              <motion.div
                key={`${award.id}-${place}`}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', bounce: 0.4 }}
                className={cn(
                  'flex flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-3xl border px-6',
                  first ? 'border-primary bg-primary/15 py-6' : 'border-white/10 bg-white/5 py-3'
                )}
              >
                <span className={first ? 'text-6xl' : 'text-4xl'}>{MEDALS[place]}</span>
                {group.map((r) => (
                  <span key={r.member_name} className="flex items-center gap-3">
                    <PlayerAvatar
                      name={r.member_name}
                      src={avatarFor(avatars, r.member_name)}
                      size="xl"
                    />
                    <span className={cn('font-black', first ? 'text-3xl md:text-4xl' : 'text-xl')}>
                      {r.member_name}
                    </span>
                  </span>
                ))}
                <span className="text-slate-400 whitespace-nowrap">
                  {group[0].votes} {group[0].votes === 1 ? 'voto' : 'votos'}
                  {group.length > 1 && ' c/u'}
                </span>
              </motion.div>
            );
          })}
        </div>

        <div className="sticky bottom-4 flex gap-3">
          <button
            onClick={prev}
            disabled={index === 0 && shown === 0}
            className="size-14 rounded-xl border border-white/15 bg-background-dark flex items-center justify-center disabled:opacity-30"
            aria-label="Atrás"
          >
            <ChevronLeft className="size-6" />
          </button>
          <button
            onClick={next}
            disabled={finished && isLast}
            className="h-14 px-8 rounded-xl bg-primary text-background-dark text-lg font-black flex items-center gap-2 disabled:opacity-40"
          >
            {!finished
              ? `Revelar ${places[shown]}.º puesto`
              : isLast
                ? '¡Fin!'
                : 'Siguiente premio'}
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
