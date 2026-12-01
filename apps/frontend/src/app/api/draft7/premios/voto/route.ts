import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { explainDbError } from '@/lib/draft7/premios';
import { BallotData } from '@/types/premios';

export const dynamic = 'force-dynamic';

const fail = (error: { message: string; code?: string }) => {
  const { status, message } = explainDbError(error);
  // Al votante no le mostramos detalles internos de la base.
  return NextResponse.json(
    { error: status === 500 ? 'Algo falló. Probá de nuevo en un rato.' : message },
    { status }
  );
};

/** Boleta del link personal. El código viaja en un header para no quedar en los logs. */
export async function GET(req: NextRequest) {
  const db = getSupabaseAdmin();
  if (!db) return fail({ message: 'sin configurar' });

  const code = req.headers.get('x-vote-code') ?? '';
  const [config, awards, members] = await Promise.all([
    db.from('award_config').select('status').single(),
    db
      .from('awards')
      .select('id, position, emoji, title, description')
      .order('position')
      .order('id'),
    db.from('award_members').select('id, name, code, voted').order('name'),
  ]);
  const error = config.error ?? awards.error ?? members.error;
  if (error) return fail(error);

  const voter = members.data!.find((m) => m.code === code);
  if (!voter) {
    await new Promise((r) => setTimeout(r, 800));
    return fail({ message: 'bad_code' });
  }

  const canVote = config.data!.status === 'open' && !voter.voted;
  const ballot: BallotData = {
    status: config.data!.status,
    voter: voter.name,
    voted: voter.voted,
    awards: canVote ? awards.data! : [],
    nominees: canVote
      ? members.data!.filter((m) => m.id !== voter.id).map(({ id, name }) => ({ id, name }))
      : [],
  };
  return NextResponse.json(ballot);
}

/** Envía la boleta completa. Body: { ballot: { [awardId]: memberId }, messages?: { [awardId]: string } } */
export async function POST(req: NextRequest) {
  const db = getSupabaseAdmin();
  if (!db) return fail({ message: 'sin configurar' });

  const body = (await req.json().catch(() => null)) as {
    ballot?: unknown;
    messages?: unknown;
  } | null;
  const { error } = await db.rpc('award_cast_ballot_with_messages', {
    p_code: req.headers.get('x-vote-code') ?? '',
    p_ballot: body?.ballot ?? {},
    p_messages: body?.messages ?? {},
  });
  if (error) return fail(error);
  return NextResponse.json({ ok: true });
}
