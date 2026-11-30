'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard, ShoppingCart, ReceiptText, Package, ArrowLeftRight, Users, Wallet, Braces, Building2,
  Plus, PanelLeftClose, PanelLeftOpen, X, Palette, Settings,
} from 'lucide-react';

// Navigation groupée par domaine métier
// [lien, libellé, icône, phrase d'aide simple, compteur éventuel]
const SECTIONS = [
  { title: null, links: [['/', 'Accueil', LayoutDashboard, "Résumé de l'activité"]] },
  {
    title: 'Ventes et argent',
    links: [
      ['/factures', 'Factures', ReceiptText, 'Voir et imprimer les factures', 'unpaid'],
      ['/paiements', 'Paiements reçus', Wallet, "Enregistrer l'argent reçu"],
      ['/clients', 'Clients', Users, 'Liste des clients et leurs dettes'],
    ],
  },
  {
    title: 'Marchandises',
    links: [
      ['/produits', 'Produits et prix', Package, 'Ajouter ou modifier un article'],
      ['/stock', 'Entrées / sorties', ArrowLeftRight, 'Réception ou perte de marchandise', 'lowStock'],
    ],
  },
  {
    title: 'Avancé',
    links: [
      ['/parametres', 'Paramètres', Settings, 'Entreprise, unités, catégories, paiements, taxes'],
      ['/apparence', 'Apparence', Palette, 'Couleurs de l\'application'],
      ['/donnees', 'Sauvegarde des données', Braces, 'Réservé au responsable'],
    ],
  },
];

const COUNT_HINT = {
  unpaid: (n) => `${n} facture(s) pas encore payée(s) entièrement`,
  lowStock: (n) => `${n} produit(s) bientôt en rupture`,
};

// Projection de l'élan (formule Apple, décélération type défilement)
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);


export default function Nav() {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false); // tiroir mobile
  const [counts, setCounts] = useState({ unpaid: 0, lowStock: 0 });
  const [company, setCompany] = useState('');

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('demo-sidebar') === 'collapsed');
    } catch {}
  }, []);

  // Ferme le tiroir et rafraîchit les compteurs à chaque changement de page
  useEffect(() => {
    setOpen(false);
    fetch('/api/db')
      .then((r) => r.json())
      .then((d) => {
        setCompany(d.settings?.company?.name || '');
        setCounts({
          unpaid: (d.invoices || []).filter((i) => i.status !== 'Annulée' && i.balance > 0).length,
          lowStock: (d.products || []).filter((p) => p.active !== false && p.stock <= (p.stockMin || 0)).length,
        });
      })
      .catch(() => {});
  }, [path]);

  // Ouverture depuis le bouton menu de la barre du haut (mobile)
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('open-nav', onOpen);
    return () => window.removeEventListener('open-nav', onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Glisser pour fermer le tiroir mobile : suivi 1:1 du doigt, interruptible, décision selon l'élan
  const asideRef = useRef(null);
  const drag = useRef(null);
  const isDrawer = () => window.matchMedia('(max-width: 900px)').matches;

  const onPointerDown = (e) => {
    if (!open || !isDrawer() || e.pointerType === 'mouse') return;
    drag.current = { x0: e.clientX, y0: e.clientY, dx: 0, locked: null, hist: [{ x: e.clientX, t: e.timeStamp }], id: e.pointerId };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (d.locked === null) {
      if (Math.hypot(dx, dy) < 10) return; // hystérésis avant de choisir une direction
      d.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.locked === 'x') {
        asideRef.current.setPointerCapture(d.id);
        asideRef.current.classList.add('dragging');
      }
    }
    if (d.locked !== 'x') return;
    // Vers la gauche : suivi 1:1 ; vers la droite : résistance élastique
    d.dx = dx < 0 ? dx : (dx * 0.55 * 60) / (60 + 0.55 * dx);
    asideRef.current.style.transform = `translateX(${d.dx}px)`;
    d.hist.push({ x: e.clientX, t: e.timeStamp });
    if (d.hist.length > 5) d.hist.shift();
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.locked !== 'x') return;
    const el = asideRef.current;
    const a = d.hist[0];
    const b = d.hist[d.hist.length - 1];
    const v = b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0; // px/s
    const width = el.offsetWidth;
    const projected = d.dx + project(v);
    el.classList.remove('dragging');
    // La transition CSS part de la position actuelle : pas de saut
    el.style.transform = '';
    if (projected < -width / 2) setOpen(false);
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem('demo-sidebar', next ? 'collapsed' : 'expanded'); } catch {}
  };

  const isActive = (href) => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <>
      <div className={`scrim no-print ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

      <aside
        ref={asideRef}
        className={`sidebar no-print ${collapsed ? 'collapsed' : ''} ${open ? 'open' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="brand">
          <span className="logo"><Building2 size={20} /></span>
          <div className="brand-text">
            <strong title={company || undefined}>{company || 'Gestion Grossiste'}</strong>
            <small>Gestion grossiste</small>
          </div>
          <button className="icon-btn close-drawer" onClick={() => setOpen(false)} aria-label="Fermer le menu">
            <X size={18} />
          </button>
        </div>

        <Link
          href="/ventes"
          className={`cta ${isActive('/ventes') ? 'active' : ''}`}
          aria-current={isActive('/ventes') ? 'page' : undefined}
          title="Vendre à un client et créer sa facture"
        >
          <ShoppingCart size={20} className="ico" />
          <span className="label">Nouvelle vente</span>
          <Plus size={16} className="cta-plus" />
        </Link>

        <nav aria-label="Navigation principale">
          {SECTIONS.map((s, i) => (
            <div className="nav-section" key={i}>
              {s.title && <div className="nav-title">{s.title}</div>}
              {s.links.map(([href, label, Icon, help, countKey]) => {
                const active = isActive(href);
                const n = countKey ? counts[countKey] : 0;
                const hint = n > 0 ? COUNT_HINT[countKey](n) : '';
                return (
                  <Link
                    key={href}
                    href={href}
                    className={active ? 'active' : ''}
                    aria-current={active ? 'page' : undefined}
                    title={`${collapsed ? label + ' – ' : ''}${help}${hint ? ` (${hint})` : ''}`}
                  >
                    <Icon size={20} strokeWidth={2} className="ico" />
                    <span className="label">{label}</span>
                    {n > 0 && (
                      <span className={`count ${countKey === 'lowStock' ? 'warn' : ''}`} title={hint} aria-label={hint}>
                        {n}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <button
            className="collapse-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
            title={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            <span className="label">{collapsed ? 'Agrandir le menu' : 'Réduire le menu'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
