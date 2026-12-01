'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import { avatarFor, useAvatars } from '@/lib/draft7/avatars';
import { adminFetch, useAdminPassword } from '@/lib/draft7/adminSession';
import { nominees, percent, Results } from '@/lib/draft7/podio';
import { AdminLogin } from '@/components/draft7/AdminLogin';
import { PlayerAvatar } from '@/components/draft7/sala/PlayerAvatar';
import { cn } from '@/lib/utils';

// Pasos de cada premio: presentación, terna, ganador y después un mensaje por paso.
const TITLE = 0;
const NOMINEES = 1;
const WINNER = 2;

export const Ceremonia: React.FC = () => {
  const [results, setResults] = useState<Results | null>(null);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(TITLE);
  const avatars = useAvatars(results?.podium.map((p) => p.member_name) ?? []);

  const load = useCallback(async (pwd: string) => {
    setResults(await adminFetch('/api/draft7/premios/resultados', pwd));
  }, []);
  const { password, checking, error, login } = useAdminPassword(load);

  const total = results?.awards.length ?? 0;
  const award = results?.awards[index];
  const isLast = index >= total - 1;
  const messagesOf = (i: number) =>
    results?.messages.filter((m) => !m.hidden && m.award_id === results.awards[i]?.id) ?? [];
  const messages = messagesOf(index);
  const lastStep = WINNER + messages.length;
  const prevLastStep = WINNER + messagesOf(index - 1).length;
  const isEnd = isLast && step === lastStep;

  const next = useCallback(() => {
    if (step < lastStep) setStep(step + 1);
    else if (!isLast) {
      setIndex(index + 1);
      setStep(TITLE);
    }
  }, [step, index, isLast, lastStep]);

  // Volver a un premio anterior muestra el ganador, que ya se anunció.
  const prev = useCallback(() => {
    if (step > TITLE) setStep(step - 1);
    else if (index > 0) {
      setIndex(index - 1);
      setStep(prevLastStep);
    }
  }, [step, index, prevLastStep]);

  useEffect(() => {
    if (!password) return;
    const onKey = (e: KeyboardEvent) => {
      // Mantener apretada la tecla no debe adelantar el ganador.
      if (e.repeat) return;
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

  if (!password || !results || !award) {
    return (
      <div className="bg-background-dark text-white min-h-screen">
        {error && <p className="text-center text-red-400 pt-8 px-4">{error}</p>}
        <AdminLogin subtitle="Ceremonia de premios" onLogin={login} />
      </div>
    );
  }

  const rows = nominees(results, award.id);
  const read = messages.slice(0, Math.max(0, step - WINNER));
  const tie = rows.filter((r) => r.place === 1).length > 1;
  const pending = lastStep - step;
  const nextLabel =
    step === TITLE
      ? 'Mostrar la terna'
      : step === NOMINEES
        ? 'Revelar ganador'
        : pending > 0
          ? `Leer mensaje (${pending})`
          : 'Siguiente premio';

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
              {index + 1} de {total}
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

        <div className="flex-1 w-full max-w-5xl flex flex-wrap items-center justify-center content-center gap-4 md:gap-6">
          {step >= NOMINEES &&
            rows.map((r, i) => {
              const revealed = step >= WINNER;
              const winner = revealed && r.place === 1;
              return (
                <motion.div
                  key={`${award.id}-${r.member_name}`}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{
                    opacity: revealed && !winner ? 0.5 : 1,
                    y: 0,
                    scale: winner ? 1.08 : 1,
                  }}
                  transition={{
                    type: 'spring',
                    bounce: 0.35,
                    delay: step === NOMINEES ? i * 0.5 : 0,
                  }}
                  className={cn(
                    'w-40 md:w-60 flex flex-col items-center gap-3 rounded-3xl border p-5 text-center',
                    winner ? 'border-primary bg-primary/15' : 'border-white/10 bg-white/5'
                  )}
                >
                  <PlayerAvatar
                    name={r.member_name}
                    src={avatarFor(avatars, r.member_name)}
                    size="xl"
                    className="md:size-32"
                  />
                  <span className="font-black text-xl md:text-3xl leading-tight">
                    {r.member_name}
                  </span>
                  {revealed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={cn(
                        'font-black text-3xl md:text-5xl tabular-nums',
                        winner && 'text-primary'
                      )}
                    >
                      {percent(results, r)}
                    </motion.span>
                  )}
                  {winner && (
                    <span className="flex items-center gap-2 text-primary font-bold">
                      <Trophy className="size-5" /> Ganador
                    </span>
                  )}
                </motion.div>
              );
            })}
        </div>

        {read.length > 0 && (
          <div className="w-full max-w-3xl flex flex-col items-center gap-3">
            {read.map((m, i) => (
              <motion.p
                key={m.id}
                ref={(el) => {
                  if (i === read.length - 1) el?.scrollIntoView({ block: 'center' });
                }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: i === read.length - 1 ? 1 : 0.5, scale: 1 }}
                className="rounded-3xl bg-white text-slate-900 px-6 py-4 text-center text-xl md:text-3xl font-bold break-words max-w-full"
              >
                {tie && <span className="block text-sm text-slate-500">Para {m.member_name}</span>}“
                {m.body}”
              </motion.p>
            ))}
          </div>
        )}

        <div className="sticky bottom-4 flex gap-3">
          <button
            onClick={prev}
            disabled={index === 0 && step === TITLE}
            className="size-14 rounded-xl border border-white/15 bg-background-dark flex items-center justify-center disabled:opacity-30"
            aria-label="Atrás"
          >
            <ChevronLeft className="size-6" />
          </button>
          <button
            onClick={next}
            disabled={isEnd}
            className="h-14 px-8 rounded-xl bg-primary text-background-dark text-lg font-black flex items-center gap-2 disabled:opacity-40"
          >
            {isEnd ? '¡Fin!' : nextLabel}
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
