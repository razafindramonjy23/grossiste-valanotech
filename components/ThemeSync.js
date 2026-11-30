'use client';
import { useEffect } from 'react';
import { applyTheme, rememberTheme } from '@/lib/theme';

// Applique le thème enregistré côté serveur, et le réapplique après un changement
export default function ThemeSync() {
  useEffect(() => {
    const load = () =>
      fetch('/api/db', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          applyTheme(d.settings?.theme);
          rememberTheme(d.settings?.theme);
        })
        .catch(() => {});
    load();
    window.addEventListener('theme-change', load);
    return () => window.removeEventListener('theme-change', load);
  }, []);
  return null;
}
