'use client';
import { useCallback, useEffect, useState } from 'react';

export function currentUser() {
  try {
    return localStorage.getItem('demo-user') || 'Admin';
  } catch {
    return 'Admin';
  }
}

export function useDb() {
  const [db, setDb] = useState(null);

  const reload = useCallback(async () => {
    const r = await fetch('/api/db', { cache: 'no-store' });
    const data = await r.json().catch(() => ({ error: 'Réponse invalide du serveur' }));
    if (!r.ok || data.error) {
      console.error('[useDb]', data.error || r.status);
      return;
    }
    setDb(data);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const act = useCallback(
    async (type, payload) => {
      const r = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, payload, user: currentUser() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Erreur');
      await reload();
      return data;
    },
    [reload]
  );

  return { db, reload, act };
}
