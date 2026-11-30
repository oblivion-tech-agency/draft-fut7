'use client';

import { useCallback, useEffect, useState } from 'react';

export const PASSWORD_KEY = 'draft7_admin_password';

export async function adminFetch(url: string, password: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    cache: 'no-store',
    ...init,
    headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Error ${res.status}`);
  return json;
}

/**
 * Contraseña de admin guardada en la pestaña. `load` se ejecuta con cada
 * contraseña candidata y debe fallar si no es válida. Tiene que ser estable.
 */
export function useAdminPassword(load: (password: string) => Promise<void>) {
  const [password, setPassword] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(PASSWORD_KEY);
    } catch {
      // sin storage
    }
    if (!saved) {
      setChecking(false);
      return;
    }
    load(saved)
      .then(() => {
        if (!cancelled) setPassword(saved);
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const login = useCallback(
    async (pwd: string) => {
      await load(pwd);
      setError('');
      setPassword(pwd);
      try {
        sessionStorage.setItem(PASSWORD_KEY, pwd);
      } catch {
        // sin storage: hay que volver a loguearse al recargar
      }
    },
    [load]
  );

  return { password, checking, error, login };
}
