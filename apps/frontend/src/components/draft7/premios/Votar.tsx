'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, Check, Lock, Pencil, ShieldCheck, Trophy } from 'lucide-react';
import { avatarFor, useAvatars } from '@/lib/draft7/avatars';
import { PlayerAvatar } from '@/components/draft7/sala/PlayerAvatar';
import { cn } from '@/lib/utils';
import { BallotData, MAX_MESSAGE } from '@/types/premios';

type Picks = Record<string, string>;

const draftKey = (code: string) => `draft7_premios_${code}`;
const messagesKey = (code: string) => `draft7_premios_mensajes_${code}`;

const readDraft = (key: string): Picks => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {};
  } catch {
    return {}; // sin storage o borrador roto
  }
};

const saveDraft = (key: string, value: Picks) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // sin storage: el borrador se pierde al recargar
  }
};

const clearDrafts = (code: string) => {
  try {
    localStorage.removeItem(draftKey(code));
    localStorage.removeItem(messagesKey(code));
  } catch {
    // sin storage
  }
};

async function voteApi(code: string, init: RequestInit = {}) {
  const res = await fetch('/api/draft7/premios/voto', {
    cache: 'no-store',
    ...init,
    headers: { 'Content-Type': 'application/json', 'x-vote-code': code },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? 'Algo falló. Probá de nuevo en un rato.');
  return json;
}

/** El código va en el hash (#K7QX9-3MPRT), que el navegador nunca manda al servidor. */
function useVoteCode() {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    const read = () =>
      setCode(decodeURIComponent(window.location.hash.slice(1)).trim().toUpperCase());
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return code;
}

const Notice: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({
  icon,
  title,
  children,
}) => (
  <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 px-6 text-center">
    <div className="size-16 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
      {icon}
    </div>
    <h1 className="text-3xl font-black italic">{title}</h1>
    <div className="text-slate-400 max-w-sm">{children}</div>
  </div>
);

export const Votar: React.FC = () => {
  const code = useVoteCode();
  return (
    <div className="bg-background-dark text-white min-h-screen">
      {code === null ? null : code === '' ? (
        <Notice icon={<Lock className="size-8" />} title="Premios de fin de año">
          Para votar entrá con el link personal que te mandaron por WhatsApp.
        </Notice>
      ) : (
        <Ballot key={code} code={code} />
      )}
    </div>
  );
};

const Ballot: React.FC<{ code: string }> = ({ code }) => {
  const [data, setData] = useState<BallotData | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const [messages, setMessages] = useState<Record<string, string>>({});
  // -1: bienvenida, 0..n-1: premios, n: revisión
  const [step, setStep] = useState(-1);
  const [reviewing, setReviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const avatars = useAvatars(data?.nominees.map((n) => n.name) ?? []);

  const load = useCallback(async () => {
    setError('');
    try {
      const ballot: BallotData = await voteApi(code);
      if (ballot.voted) clearDrafts(code);
      const saved = readDraft(draftKey(code));
      // Descarta del borrador premios o personas que ya no existen.
      const valid: Picks = {};
      for (const award of ballot.awards) {
        if (ballot.nominees.some((n) => n.id === saved[award.id])) {
          valid[award.id] = saved[award.id];
        }
      }
      setPicks(valid);
      setMessages(readDraft(messagesKey(code)));
      setData(ballot);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  if (!data) {
    return error ? (
      <Notice icon={<AlertCircle className="size-8" />} title="No pudimos abrir tu boleta">
        <p>{error}</p>
        <button onClick={load} className="mt-4 text-primary font-bold">
          Reintentar
        </button>
      </Notice>
    ) : (
      <div className="min-h-[70vh] flex items-center justify-center">
        <span className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (data.voted) {
    return (
      <Notice icon={<Check className="size-8" />} title="¡Voto registrado!">
        Gracias, {data.voter}. Los ganadores se anuncian la noche del asado. 🔥
      </Notice>
    );
  }
  if (data.status !== 'open') {
    return (
      <Notice
        icon={<Lock className="size-8" />}
        title={data.status === 'setup' ? 'Todavía no abrió' : 'Votación cerrada'}
      >
        {data.status === 'setup'
          ? `${data.voter}, guardá este link: vas a votar desde acá cuando abra la votación.`
          : 'Los ganadores se anuncian la noche del asado. 🔥'}
      </Notice>
    );
  }

  const { awards, nominees } = data;
  const done = awards.filter((a) => picks[a.id]).length;
  const nameOf = (id?: string) => nominees.find((n) => n.id === id)?.name ?? '';

  const goReview = () => {
    setReviewing(true);
    setStep(awards.length);
  };

  const pick = (awardId: number, nomineeId: string) => {
    const next = { ...picks, [awardId]: nomineeId };
    setPicks(next);
    saveDraft(draftKey(code), next);
  };

  const write = (awardId: number, body: string) => {
    const next = { ...messages, [awardId]: body };
    setMessages(next);
    saveDraft(messagesKey(code), next);
  };

  const advance = () => {
    if (reviewing) goReview();
    else if (step + 1 >= awards.length) goReview();
    else setStep(step + 1);
  };

  const submit = async () => {
    setSending(true);
    const texts = Object.fromEntries(
      awards.map((a) => [a.id, (messages[a.id] ?? '').trim()]).filter(([, body]) => body)
    );
    setError('');
    try {
      await voteApi(code, {
        method: 'POST',
        body: JSON.stringify({ ballot: picks, messages: texts }),
      });
      clearDrafts(code);
      setData({ ...data, voted: true });
    } catch (err) {
      setError((err as Error).message);
    }
    setSending(false);
  };

  if (step === -1) {
    const firstPending = awards.findIndex((a) => !picks[a.id]);
    return (
      <Notice icon={<Trophy className="size-8" />} title={`Hola, ${data.voter}`}>
        <p>
          Son {awards.length} premios. Elegí uno del grupo para cada uno y, si querés, dejale una
          cargada. Al final enviás todo.
        </p>
        <p className="mt-4 flex items-start gap-3 text-left text-sm rounded-2xl border border-white/10 bg-white/5 p-4">
          <ShieldCheck className="size-5 shrink-0 text-primary" />
          <span>
            El voto es anónimo: guardamos que ya votaste, pero no a quién. Solo se suman totales, y
            nadie ve resultados hasta el cierre.
          </span>
        </p>
        <button
          onClick={() => (firstPending === -1 ? goReview() : setStep(firstPending))}
          className="mt-6 w-full h-14 rounded-xl bg-primary text-background-dark text-lg font-black"
        >
          {done > 0 ? `Seguir (${done} de ${awards.length})` : 'Empezar a votar'}
        </button>
      </Notice>
    );
  }

  if (step >= awards.length) {
    const complete = done === awards.length;
    return (
      <div className="max-w-xl mx-auto px-4 py-8 flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-black italic">Revisá tu voto</h1>
          <p className="text-slate-400 text-sm">Una vez enviado no se puede cambiar.</p>
        </div>
        <ul className="flex flex-col gap-2">
          {awards.map((a, i) => (
            <li key={a.id}>
              <button
                onClick={() => setStep(i)}
                className={cn(
                  'w-full flex items-center gap-3 rounded-2xl border bg-white/5 px-4 py-3 text-left hover:bg-white/10',
                  picks[a.id] ? 'border-white/10' : 'border-amber-400/60'
                )}
              >
                <span className="text-2xl">{a.emoji}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs text-slate-400">{a.title}</span>
                  <span className="block font-bold truncate">
                    {nameOf(picks[a.id]) || 'Falta elegir'}
                  </span>
                  {messages[a.id]?.trim() && (
                    <span className="block text-sm italic text-slate-300 break-words">
                      “{messages[a.id].trim()}”
                    </span>
                  )}
                </span>
                <Pencil className="size-4 text-slate-500" />
              </button>
            </li>
          ))}
        </ul>
        <div className="sticky bottom-0 -mx-4 px-4 py-4 bg-background-dark/95 backdrop-blur border-t border-white/10">
          {error && (
            <p role="alert" className="flex items-center gap-2 text-sm text-red-400 pb-3">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </p>
          )}
          <button
            onClick={submit}
            disabled={!complete || sending}
            className="w-full h-14 rounded-xl bg-primary text-background-dark text-lg font-black disabled:opacity-40"
          >
            {sending
              ? 'Enviando…'
              : complete
                ? 'Enviar mi voto'
                : `Faltan ${awards.length - done} premios`}
          </button>
        </div>
      </div>
    );
  }

  const award = awards[step];
  return (
    <div className="max-w-xl mx-auto px-4 py-6 flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <button
          onClick={() => (reviewing ? goReview() : setStep(step - 1))}
          className="p-2 -ml-2 rounded-full hover:bg-white/10"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${((step + 1) / awards.length) * 100}%` }}
          />
        </div>
        <span className="text-sm text-slate-400 tabular-nums">
          {step + 1}/{awards.length}
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={award.id}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-6"
        >
          <div className="text-center">
            <div className="text-6xl mb-2">{award.emoji}</div>
            <h1 className="text-3xl font-black italic text-balance">{award.title}</h1>
            <p className="text-slate-300 text-balance">{award.description}</p>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {nominees.map((n) => {
              const selected = picks[award.id] === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => pick(award.id, n.id)}
                  aria-pressed={selected}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-2xl border p-3 transition-colors active:scale-95',
                    selected
                      ? 'border-primary bg-primary/15'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  )}
                >
                  <PlayerAvatar name={n.name} src={avatarFor(avatars, n.name)} size="xl" />
                  <span className="text-sm font-bold leading-tight line-clamp-2">{n.name}</span>
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
      {picks[award.id] && (
        <div className="sticky bottom-0 -mx-4 px-4 py-4 flex flex-col gap-2 bg-background-dark/95 backdrop-blur border-t border-white/10">
          <label htmlFor="mensaje" className="text-sm font-bold">
            ¿Le dejás un mensaje a {nameOf(picks[award.id])}?{' '}
            <span className="font-normal text-slate-400">(opcional)</span>
          </label>
          <input
            id="mensaje"
            value={messages[award.id] ?? ''}
            onChange={(e) => write(award.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) advance();
            }}
            maxLength={MAX_MESSAGE}
            autoComplete="off"
            enterKeyHint="next"
            placeholder="Alguna cargada…"
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-base outline-none focus:ring-2 focus:ring-primary"
          />
          <p className="flex justify-between gap-3 text-xs text-slate-400">
            <span>
              Si gana, se sortea un mensaje para leer en el asado. Tu nombre no se guarda, pero por
              cómo escribís te pueden sacar la ficha 👀
            </span>
            <span className="tabular-nums">
              {(messages[award.id] ?? '').length}/{MAX_MESSAGE}
            </span>
          </p>
          <button
            onClick={advance}
            className="w-full h-12 rounded-xl bg-primary text-background-dark text-lg font-black"
          >
            {reviewing || step + 1 >= awards.length ? 'Listo' : 'Siguiente'}
          </button>
        </div>
      )}
    </div>
  );
};
