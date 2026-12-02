'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { avatarFor, avatarKey, resizeImage, useAvatars } from '@/lib/draft7/avatars';
import { adminFetch, useAdminPassword } from '@/lib/draft7/adminSession';
import { drawnMessage } from '@/lib/draft7/podio';
import { AdminLogin } from '@/components/draft7/AdminLogin';
import { PlayerAvatar } from '@/components/draft7/sala/PlayerAvatar';
import { Award, AwardMember, AwardStatus, WinnerMessage } from '@/types/premios';

const ENDPOINT = '/api/draft7/premios/admin';

const STATUS_LABEL: Record<AwardStatus, string> = {
  setup: 'En preparación',
  open: 'Votación abierta',
  closed: 'Votación cerrada',
};

const input =
  'rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary';
const iconButton =
  'p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30';
const primary =
  'px-4 py-2.5 rounded-xl bg-primary text-background-dark font-bold disabled:opacity-40';
const secondary = 'px-4 py-2.5 rounded-xl border border-white/15 text-sm hover:bg-white/5';

type Draft = Partial<Award>;
type Run = (body: Record<string, unknown>) => Promise<boolean>;

const linkFor = (code: string) => `${window.location.origin}/draft7/premios#${code}`;

const messageFor = (m: AwardMember) =>
  `¡${m.name}! Ya podés votar los premios de fin de año 🏆\n\n` +
  `Este link es solo tuyo y sirve una vez, no lo compartas:\n${linkFor(m.code)}\n\n` +
  `El voto es anónimo.`;

export const AdminPremios: React.FC = () => {
  const [data, setData] = useState<{
    status: AwardStatus;
    awards: Award[];
    members: AwardMember[];
  } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (pwd: string) => {
    setData(await adminFetch(ENDPOINT, pwd));
  }, []);
  const { password, checking, error: sessionError, login } = useAdminPassword(load);

  if (checking) return <div className="bg-background-dark min-h-[80vh]" />;
  if (!password || !data) {
    return (
      <div className="bg-background-dark text-white min-h-screen">
        {sessionError && <p className="text-center text-red-400 pt-8 px-4">{sessionError}</p>}
        <AdminLogin subtitle="Premios de fin de año" onLogin={login} />
      </div>
    );
  }

  const run: Run = async (body) => {
    setBusy(true);
    setError('');
    let ok = true;
    try {
      await adminFetch(ENDPOINT, password, { method: 'POST', body: JSON.stringify(body) });
    } catch (err) {
      ok = false;
      setError((err as Error).message);
    }
    await load(password).catch((err) => setError((err as Error).message));
    setBusy(false);
    return ok;
  };

  return (
    <div className="bg-background-dark text-white min-h-screen">
      <div className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-black italic">Premios de fin de año</h1>
          <Link href="/draft7/admin" className={secondary}>
            Fotos de jugadores
          </Link>
        </div>
        {error && (
          <p
            role="alert"
            className="sticky top-20 z-10 flex items-center gap-2 text-sm text-red-300 bg-red-950 border border-red-500/30 rounded-xl px-4 py-3"
          >
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </p>
        )}
        <StatusCard
          status={data.status}
          voted={data.members.filter((m) => m.voted).length}
          total={data.members.length}
          busy={busy}
          run={run}
          onRefresh={() => load(password).catch((err) => setError((err as Error).message))}
        />
        {data.status === 'closed' && (
          <Messages awards={data.awards} password={password} onError={setError} />
        )}
        <Members
          members={data.members}
          status={data.status}
          busy={busy}
          run={run}
          password={password}
          onError={setError}
        />
        <Awards awards={data.awards} editable={data.status === 'setup'} busy={busy} run={run} />
      </div>
    </div>
  );
};

const StatusCard: React.FC<{
  status: AwardStatus;
  voted: number;
  total: number;
  busy: boolean;
  run: Run;
  onRefresh: () => void;
}> = ({ status, voted, total, busy, run, onRefresh }) => {
  const [confirm, setConfirm] = useState<'open' | 'closed' | 'reset' | null>(null);
  const [typed, setTyped] = useState('');

  const apply = async () => {
    const ok = await run(
      confirm === 'reset'
        ? { action: 'reset', confirm: typed.trim().toUpperCase() }
        : { action: 'setStatus', status: confirm }
    );
    if (ok) {
      setConfirm(null);
      setTyped('');
    }
  };

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-black text-xl">{STATUS_LABEL[status]}</h2>
          <p className="text-slate-400 text-sm">
            Votaron {voted} de {total}
            {status === 'open' && '. Los resultados aparecen recién al cerrar.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onRefresh} className={iconButton} aria-label="Actualizar">
            <RefreshCw className="size-4" />
          </button>
          {status === 'setup' && (
            <button className={primary} disabled={busy} onClick={() => setConfirm('open')}>
              Abrir votación
            </button>
          )}
          {status === 'open' && voted === 0 && (
            <button
              className={secondary}
              disabled={busy}
              onClick={() => run({ action: 'setStatus', status: 'setup' })}
            >
              Volver a preparación
            </button>
          )}
          {status === 'open' && (
            <button className={primary} disabled={busy} onClick={() => setConfirm('closed')}>
              Cerrar votación
            </button>
          )}
          {status === 'closed' && (
            <>
              <Link href="/draft7/premios/sobres" className={secondary}>
                Imprimir sobres
              </Link>
              <Link href="/draft7/premios/ceremonia" className={primary}>
                Iniciar ceremonia
              </Link>
            </>
          )}
          {(voted > 0 || status === 'closed') && (
            <button className={secondary} disabled={busy} onClick={() => setConfirm('reset')}>
              Reiniciar…
            </button>
          )}
        </div>
      </div>
      {confirm && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 flex flex-wrap items-center gap-3">
          <p className="flex-1 min-w-[220px] text-sm">
            {confirm === 'open' &&
              'Al abrir ya no se pueden cambiar premios ni quitar integrantes. ¿Está todo listo?'}
            {confirm === 'closed' &&
              `${voted < total ? `Faltan votar ${total - voted}. ` : ''}Una vez cerrada no se puede reabrir.`}
            {confirm === 'reset' &&
              'Se borran todos los votos para siempre. Para confirmar, escribí REINICIAR.'}
          </p>
          {confirm === 'reset' && (
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className={input}
              aria-label="Escribí REINICIAR"
            />
          )}
          <button
            className={primary}
            disabled={busy || (confirm === 'reset' && typed.trim().toUpperCase() !== 'REINICIAR')}
            onClick={apply}
          >
            Confirmar
          </button>
          <button className={secondary} onClick={() => setConfirm(null)}>
            Cancelar
          </button>
        </div>
      )}
    </section>
  );
};

/** Revisión opcional: no se carga nada hasta que se pide, para no spoilear. */
const Messages: React.FC<{
  awards: Award[];
  password: string;
  onError: (message: string) => void;
}> = ({ awards, password, onError }) => {
  const [messages, setMessages] = useState<WinnerMessage[] | null>(null);

  const open = async () => {
    try {
      setMessages((await adminFetch('/api/draft7/premios/resultados', password)).messages);
    } catch (err) {
      onError((err as Error).message);
    }
  };

  const post = async (body: Record<string, unknown>) => {
    try {
      await adminFetch(ENDPOINT, password, { method: 'POST', body: JSON.stringify(body) });
      await open();
    } catch (err) {
      onError((err as Error).message);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-black text-lg">Mensajes a los ganadores</h2>
          <p className="text-sm text-slate-400">
            Se lee uno por premio: el que elijas con “Leer este” o, si no elegís, uno al azar. Ojo:
            muestra quién ganó.
          </p>
        </div>
        <button onClick={messages ? () => setMessages(null) : open} className={secondary}>
          {messages ? 'Cerrar' : 'Ver mensajes (con spoilers)'}
        </button>
      </div>
      {messages?.length === 0 && <p className="text-slate-500 italic">No hay mensajes.</p>}
      <ul className="flex flex-col gap-2">
        {messages?.map((m) => (
          <li
            key={m.id}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5"
          >
            <span className={`flex-1 min-w-0 ${m.hidden ? 'opacity-40 line-through' : ''}`}>
              <span className="block text-xs text-slate-400">
                {awards.find((a) => a.id === m.award_id)?.title} · {m.member_name}
                {drawnMessage(messages, m.award_id)?.id === m.id && (
                  <span className="ml-2 font-bold text-primary">
                    Se lee este {m.chosen ? '(elegido)' : '(al azar)'}
                  </span>
                )}
              </span>
              <span className="block break-words">“{m.body}”</span>
            </span>
            {!m.chosen && drawnMessage(messages, m.award_id)?.id !== m.id && !m.hidden && (
              <button
                onClick={() => post({ action: 'chooseMessage', id: m.id })}
                className={secondary}
              >
                Leer este
              </button>
            )}
            <button
              onClick={() => post({ action: 'hideMessage', id: m.id, hidden: !m.hidden })}
              className={secondary}
            >
              {m.hidden ? 'Mostrar' : 'Ocultar'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Members: React.FC<{
  members: AwardMember[];
  status: AwardStatus;
  busy: boolean;
  run: Run;
  password: string;
  onError: (message: string) => void;
}> = ({ members, status, busy, run, password, onError }) => {
  const [list, setList] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState('');
  const [uploads, setUploads] = useState<Record<string, string>>({});
  const avatars = { ...useAvatars(members.map((m) => m.name)), ...uploads };
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadName = useRef('');

  const copy = async (m: AwardMember) => {
    try {
      await navigator.clipboard.writeText(linkFor(m.code));
      setCopied(m.id);
    } catch {
      onError('No se pudo copiar el link.');
    }
  };

  const upload = async (file: File) => {
    const name = uploadName.current;
    try {
      const image = await resizeImage(file);
      await adminFetch('/api/draft7/avatars', password, {
        method: 'POST',
        body: JSON.stringify({ name, image }),
      });
      setUploads((prev) => ({ ...prev, [avatarKey(name)]: image }));
    } catch (err) {
      onError(`${name}: ${(err as Error).message}`);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-black text-lg">Integrantes ({members.length})</h2>
      {status !== 'closed' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            // Con la votación abierta no se puede quitar a nadie: se pide revisar antes.
            if (status === 'open' && !confirming) return setConfirming(true);
            setConfirming(false);
            if (await run({ action: 'addMembers', names: list.split(/[\n,]/) })) setList('');
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <textarea
            value={list}
            onChange={(e) => {
              setList(e.target.value);
              setConfirming(false);
            }}
            rows={3}
            placeholder="Un nombre por línea, igual que en las salas"
            className={`${input} flex-1`}
          />
          <button disabled={busy || !list.trim()} className={primary}>
            {confirming ? 'Confirmar' : 'Agregar'}
          </button>
        </form>
      )}
      {status === 'open' && confirming && (
        <p role="status" className="text-sm text-amber-300">
          Revisá los nombres: con la votación abierta no se pueden quitar. Van a aparecer para
          quienes todavía no votaron.
        </p>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload(file);
          e.target.value = '';
        }}
      />
      <ul className="grid md:grid-cols-2 gap-2">
        {members.map((m) => (
          <li
            key={m.id}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
          >
            <button
              onClick={() => {
                uploadName.current = m.name;
                fileRef.current?.click();
              }}
              className="relative"
              aria-label={`Subir foto de ${m.name}`}
            >
              <PlayerAvatar name={m.name} src={avatarFor(avatars, m.name)} />
              {!avatarFor(avatars, m.name) && (
                <span className="absolute -bottom-1 -right-1 rounded-full bg-primary text-background-dark p-1">
                  <Camera className="size-3" />
                </span>
              )}
            </button>
            <span className="flex-1 min-w-0 font-bold truncate">{m.name}</span>
            {m.voted ? (
              <span className="flex items-center gap-1 text-primary text-sm font-bold">
                <Check className="size-4" /> Votó
              </span>
            ) : (
              status !== 'closed' && (
                <span className="flex items-center">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(messageFor(m))}`}
                    target="_blank"
                    rel="noreferrer"
                    className={iconButton}
                    aria-label={`Mandar link a ${m.name} por WhatsApp`}
                    title="Mandar por WhatsApp"
                  >
                    <Send className="size-4" />
                  </a>
                  <button
                    onClick={() => copy(m)}
                    className={iconButton}
                    aria-label={`Copiar link de ${m.name}`}
                    title="Copiar link"
                  >
                    {copied === m.id ? (
                      <Check className="size-4 text-primary" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </button>
                  <button
                    onClick={() => run({ action: 'newCode', id: m.id })}
                    disabled={busy}
                    className={iconButton}
                    aria-label={`Anular el link de ${m.name} y crear otro`}
                    title="Anular link y crear otro"
                  >
                    <RefreshCw className="size-4" />
                  </button>
                  {status === 'setup' && (
                    <button
                      onClick={() => run({ action: 'deleteMember', id: m.id })}
                      disabled={busy}
                      className={iconButton}
                      aria-label={`Quitar a ${m.name}`}
                      title="Quitar"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </span>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const Awards: React.FC<{ awards: Award[]; editable: boolean; busy: boolean; run: Run }> = ({
  awards,
  editable,
  busy,
  run,
}) => {
  const [draft, setDraft] = useState<Draft | null>(null);

  const form = draft && (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run({ action: 'saveAward', ...draft })) setDraft(null);
      }}
      className="flex flex-wrap gap-2 rounded-2xl border border-primary/40 bg-white/5 p-3"
    >
      <input
        value={draft.position ?? ''}
        onChange={(e) => setDraft({ ...draft, position: Number(e.target.value) || 0 })}
        inputMode="numeric"
        aria-label="Orden"
        className={`${input} w-20`}
      />
      <input
        value={draft.emoji ?? ''}
        onChange={(e) => setDraft({ ...draft, emoji: e.target.value })}
        placeholder="🏆"
        aria-label="Emoji"
        className={`${input} w-20`}
      />
      <input
        value={draft.title ?? ''}
        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        placeholder="Nombre del premio"
        autoFocus
        className={`${input} flex-1 min-w-[180px]`}
      />
      <input
        value={draft.description ?? ''}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        placeholder="Descripción"
        className={`${input} flex-[2] min-w-[220px]`}
      />
      <button disabled={busy || !draft.title?.trim()} className={primary}>
        Guardar
      </button>
      <button type="button" onClick={() => setDraft(null)} className={secondary}>
        Cancelar
      </button>
    </form>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-black text-lg">Premios ({awards.length})</h2>
        {editable && (
          <button
            onClick={() =>
              setDraft({ position: Math.max(0, ...awards.map((a) => a.position)) + 1 })
            }
            className="flex items-center gap-1 text-primary font-bold text-sm"
          >
            <Plus className="size-4" /> Agregar premio
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {awards.map((a) =>
          draft?.id === a.id ? (
            <li key={a.id}>{form}</li>
          ) : (
            <li
              key={a.id}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5"
            >
              <span className="w-6 text-right text-slate-500 tabular-nums">{a.position}</span>
              <span className="text-2xl">{a.emoji}</span>
              <span className="flex-1 min-w-0">
                <span className="block font-bold">{a.title}</span>
                <span className="block text-sm text-slate-400">{a.description}</span>
              </span>
              {editable && (
                <>
                  <button
                    onClick={() => setDraft(a)}
                    className={iconButton}
                    aria-label={`Editar ${a.title}`}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    onClick={() => run({ action: 'deleteAward', id: a.id })}
                    disabled={busy}
                    className={iconButton}
                    aria-label={`Borrar ${a.title}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </>
              )}
            </li>
          )
        )}
      </ul>
      {draft && draft.id === undefined && form}
    </section>
  );
};
