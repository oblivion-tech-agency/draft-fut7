import { NextRequest, NextResponse } from 'next/server';
import { guardAdmin } from '@/lib/draft7/adminGuard';
import { explainDbError } from '@/lib/draft7/premios';

export const dynamic = 'force-dynamic';

/** Podios para la ceremonia. La base solo los entrega con la votación cerrada. */
export async function GET(req: NextRequest) {
  const g = await guardAdmin(req);
  if ('error' in g) return g.error;

  const [awards, podium, voters, messages] = await Promise.all([
    g.db
      .from('awards')
      .select('id, position, emoji, title, description')
      .order('position')
      .order('id'),
    g.db.rpc('award_results'),
    g.db.from('award_members').select('id').eq('voted', true),
    g.db.rpc('award_winner_messages'),
  ]);
  const error = podium.error ?? awards.error ?? voters.error ?? messages.error;
  if (error) {
    const { status, message } = explainDbError(error);
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json({
    awards: awards.data,
    podium: podium.data,
    voters: voters.data!.length,
    messages: messages.data,
  });
}
