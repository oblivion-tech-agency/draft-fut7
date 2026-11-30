import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isAdminPassword } from '@/lib/supabaseAdmin';

type Guard = { error: NextResponse } | { db: NonNullable<ReturnType<typeof getSupabaseAdmin>> };

/** Valida la contraseña de admin de un route handler. */
export async function guardAdmin(req: NextRequest): Promise<Guard> {
  const db = getSupabaseAdmin();
  if (!db || !process.env.ADMIN_PASSWORD) {
    return {
      error: NextResponse.json(
        { error: 'Falta configurar ADMIN_PASSWORD y SUPABASE_SERVICE_ROLE_KEY en el servidor.' },
        { status: 503 }
      ),
    };
  }
  if (!isAdminPassword(req.headers.get('x-admin-password'))) {
    // Pequeña demora para desalentar la fuerza bruta.
    await new Promise((r) => setTimeout(r, 800));
    return { error: NextResponse.json({ error: 'Contraseña incorrecta.' }, { status: 401 }) };
  }
  return { db };
}
