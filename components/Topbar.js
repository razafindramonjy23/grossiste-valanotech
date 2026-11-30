'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Search, Package, Users, ReceiptText, ChevronsUpDown, Plus } from 'lucide-react';

// ── Helpers ──
const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
const norm = (s = '') => s.toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function Topbar() {
  const path = usePathname();
  const router = useRouter();
  const [db, setDb] = useState(null);
  const [user, setUser] = useState('Admin');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [storage, setStorage] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    try { setUser(localStorage.getItem('demo-user') || 'Admin'); } catch {}
  }, []);

  useEffect(() => {
    setQ('');
    setOpen(false);
    fetch('/api/db', { cache: 'no-store' })
      .then((r) => { setStorage(r.headers.get('X-Storage') || ''); return r.ok ? r.json() : null; })
      .then((d) => d && setDb(d))
      .catch(() => {});
  }, [path]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  // Recherche dans les produits, clients et factures
  const results = useMemo(() => {
    const t = norm(q.trim());
    if (!db || t.length < 2) return [];
    const products = db.products
      .filter((p) => norm(`${p.name} ${p.ref} ${p.category}`).includes(t))
      .slice(0, 4)
      .map((p) => ({ key: 'p' + p.id, Icon: Package, label: p.name, meta: `Produit · ${p.ref}`, href: '/produits' }));
    const clients = db.clients
      .filter((c) => !c.walkIn && norm(`${c.name} ${c.company} ${c.phone}`).includes(t))
      .slice(0, 4)
      .map((c) => ({ key: 'c' + c.id, Icon: Users, label: c.company || c.name, meta: `Client${c.phone ? ' · ' + c.phone : ''}`, href: '/clients' }));
    const invoices = db.invoices
      .filter((i) => norm(`${i.number} ${i.clientName}`).includes(t))
      .slice(0, 4)
      .map((i) => ({ key: 'i' + i.id, Icon: ReceiptText, label: i.number, meta: `Facture · ${i.clientName}`, href: `/factures/${i.id}` }));
    return [...invoices, ...clients, ...products];
  }, [db, q]);

  const go = (r) => {
    setOpen(false);
    setQ('');
    router.push(r.href);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') return setOpen(false);
    if (!results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % results.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + results.length) % results.length); }
    if (e.key === 'Enter') { e.preventDefault(); go(results[active]); }
  };

  const users = db?.users?.length ? db.users : [{ name: 'Admin', role: 'Administrateur' }];
  const current = users.find((u) => u.name === user) || users[0];
  const changeUser = (v) => {
    setUser(v);
    try { localStorage.setItem('demo-user', v); } catch {}
  };

  return (
    <>
    {storage === 'tmp' && (
      <div className="storage-warn no-print" role="status">
        Mode démo temporaire : les données ne sont pas conservées. Ajoutez Upstash Redis dans Vercel → Storage.
      </div>
    )}
    <header className="topbar no-print">
      <button className="icon-btn menu-btn" onClick={() => window.dispatchEvent(new Event('open-nav'))} aria-label="Ouvrir le menu">
        <Menu size={20} />
      </button>

      <div className="gsearch" ref={boxRef}>
        <Search size={16} className="gsearch-ico" />
        <input
          type="search"
          placeholder="Rechercher un produit, un client, une facture…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          aria-label="Recherche"
          aria-expanded={open && q.trim().length >= 2}
          aria-controls="gsearch-list"
        />
        {open && q.trim().length >= 2 && (
          <ul className="gsearch-list" id="gsearch-list" role="listbox">
            {results.length === 0 && <li className="gsearch-empty">Aucun résultat</li>}
            {results.map((r, i) => (
              <li key={r.key} role="option" aria-selected={i === active}>
                <button className={i === active ? 'on' : ''} onMouseEnter={() => setActive(i)} onClick={() => go(r)}>
                  <r.Icon size={16} className="ico" />
                  <span><b>{r.label}</b><small>{r.meta}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link href="/ventes" className="btn primary topbar-cta" aria-label="Nouvelle vente"><Plus size={16} /><span>Nouvelle vente</span></Link>

      <label className="profile" title="Changer d'utilisateur">
        <span className="avatar">{initials(current.name)}</span>
        <span className="profile-meta"><b>{current.name}</b><small>{current.role}</small></span>
        <ChevronsUpDown size={14} className="profile-chevron" />
        <select value={current.name} onChange={(e) => changeUser(e.target.value)} aria-label="Utilisateur connecté">
          {users.map((u) => <option key={u.name} value={u.name}>{u.name} – {u.role}</option>)}
        </select>
      </label>
    </header>
    </>
  );
}
