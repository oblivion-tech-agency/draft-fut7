import { NextRequest, NextResponse } from 'next/server';
import { guardAdmin } from '@/lib/draft7/adminGuard';
import { avatarKey } from '@/lib/draft7/avatarKey';
import { explainDbError, newVoteCode } from '@/lib/draft7/premios';

export const dynamic = 'force-dynamic';

const fail = (error: { message: string; code?: string }) => {
  const { status, message } = explainDbError(error);
  return NextResponse.json({ error: message }, { status });
};

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';

/** Estado, premios, integrantes y quiénes votaron. Nunca devuelve votos. */
export async function GET(req: NextRequest) {
  const g = await guardAdmin(req);
  if ('error' in g) return g.error;

  const [config, awards, members] = await Promise.all([
    g.db.from('award_config').select('status').single(),
    g.db
      .from('awards')
      .select('id, position, emoji, title, description')
      .order('position')
      .order('id'),
    g.db.from('award_members').select('id, name, code, voted').order('name'),
  ]);
  const error = config.error ?? awards.error ?? members.error;
  if (error) return fail(error);
  return NextResponse.json({
    status: config.data!.status,
    awards: awards.data,
    members: members.data,
  });
}

/** Acciones del admin. Body: { action, ... } */
export async function POST(req: NextRequest) {
  const g = await guardAdmin(req);
  if ('error' in g) return g.error;
  const { db } = g;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad('Pedido inválido.');

  const { data: config, error: configError } = await db
    .from('award_config')
    .select('status')
    .single();
  if (configError) return fail(configError);

  // Con la votación abierta, tocar premios o sacar gente rompería boletas a medio llenar.
  // Sumar gente no: las boletas empezadas siguen siendo válidas.
  const SETUP_ONLY = ['saveAward', 'deleteAward', 'deleteMember'];
  if (SETUP_ONLY.includes(String(body.action)) && config.status !== 'setup') {
    return bad('Esto solo se puede cambiar antes de abrir la votación.', 409);
  }
  if (body.action === 'addMembers' && config.status === 'closed') {
    return bad('La votación ya cerró.', 409);
  }

  let error: { message: string; code?: string } | null = null;

  switch (body.action) {
    case 'addMembers': {
      const names = Array.isArray(body.names) ? body.names.map((n) => text(n, 60)) : [];
      const rows = new Map(
        names
          .filter((n) => avatarKey(n))
          .reverse() // ante repetidos queda el primero
          .map((name) => [
            avatarKey(name),
            { name, name_key: avatarKey(name), code: newVoteCode() },
          ])
      );
      if (rows.size === 0) return bad('No hay nombres para agregar.');
      // Los que ya existen se ignoran: así se puede volver a pegar la lista completa.
      ({ error } = await db
        .from('award_members')
        .upsert(Array.from(rows.values()), { onConflict: 'name_key', ignoreDuplicates: true }));
      break;
    }
    case 'deleteMember':
      ({ error } = await db.from('award_members').delete().eq('id', String(body.id)));
      break;
    case 'newCode': {
      const result = await db
        .from('award_members')
        .update({ code: newVoteCode() })
        .eq('id', String(body.id))
        .eq('voted', false)
        .select('id');
      error = result.error;
      if (!error && result.data?.length === 0) return bad('Esa persona ya votó.', 409);
      break;
    }
    case 'saveAward': {
      const row = {
        title: text(body.title, 80),
        description: text(body.description, 200),
        emoji: text(body.emoji, 16) || '🏆',
        position: Number(body.position),
      };
      if (!row.title || !Number.isInteger(row.position)) return bad('Falta el título del premio.');
      ({ error } =
        typeof body.id === 'number'
          ? await db.from('awards').update(row).eq('id', body.id)
          : await db.from('awards').insert(row));
      break;
    }
    case 'deleteAward':
      ({ error } = await db.from('awards').delete().eq('id', Number(body.id)));
      break;
    case 'hideMessage': {
      const hidden = body.hidden === true;
      // Un mensaje oculto deja de ser el elegido.
      ({ error } = await db
        .from('award_messages')
        .update(hidden ? { hidden, chosen: false } : { hidden })
        .eq('id', String(body.id)));
      break;
    }
    case 'chooseMessage':
      ({ error } = await db.rpc('award_choose_message', { p_id: String(body.id) }));
      break;
    case 'setStatus':
      ({ error } = await db.rpc('award_set_status', { p_status: String(body.status) }));
      break;
    case 'reset':
      if (body.confirm !== 'REINICIAR') return bad('Falta confirmar el reinicio.');
      ({ error } = await db.rpc('award_reset'));
      break;
    default:
      return bad('Acción desconocida.');
  }

  if (error) return fail(error);
  return NextResponse.json({ ok: true });
}
