'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  CircleCheck, LayoutDashboard, ShoppingCart, Wallet, PackagePlus, UserPlus, PackageCheck,
  TrendingUp, TrendingDown, Minus, Clock, CircleAlert, CircleDashed,
} from 'lucide-react';
import { useDb } from '@/lib/useDb';
import { fmt, fmtDate, isLate, stockLevel, stockBreakdown, today, num } from '@/lib/calc';
import { EmptyState, Loading, PageHead, StatusBadge, StockBadge } from '@/components/ui';

// ── Périodes ──
const PERIODS = [
  ['all', 'Tout', ''],
  ['today', "Aujourd'hui", 'vs hier'],
  ['week', '7 jours', 'vs 7 j. avant'],
  ['month', 'Ce mois', 'vs mois dernier'],
];

const DAY = 86400000;
const age = (d) => Math.round((new Date(today()) - new Date(d.slice(0, 10))) / DAY);

function inPeriod(date, period, prev = false) {
  const d = date.slice(0, 10);
  const a = age(d);
  if (period === 'today') return prev ? a === 1 : a === 0;
  if (period === 'week') return prev ? a >= 7 && a < 14 : a >= 0 && a < 7;
  if (period === 'month') {
    const t = new Date(today());
    if (!prev) return d.slice(0, 7) === today().slice(0, 7);
    const p = new Date(t.getFullYear(), t.getMonth() - 1, 1).toISOString().slice(0, 7);
    return d.slice(0, 7) === p;
  }
  return !prev;
}

function Trend({ now, before, label }) {
  if (!label) return null;
  if (!before && !now) return <span className="trend flat"><Minus size={14} /> {label}</span>;
  if (!before) return <span className="trend up"><TrendingUp size={14} /> nouveau</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const cls = pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat';
  const Icon = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  return <span className={'trend ' + cls}><Icon size={14} /> {pct > 0 ? '+' : ''}{pct} % <em>{label}</em></span>;
}

export default function Dashboard() {
  const { db } = useDb();
  const [period, setPeriod] = useState('today');

  const s = useMemo(() => {
    if (!db) return null;
    const sum = (prev) => {
      const inv = db.invoices.filter((i) => i.status !== 'Annulée' && inPeriod(i.date, period, prev));
      const pays = db.payments.filter((p) => inPeriod(p.date, period, prev));
      return { ca: inv.reduce((a, i) => a + i.totalTTC, 0), encaisse: pays.reduce((a, p) => a + p.amount, 0), n: inv.length, pays };
    };
    const cur = sum(false);
    const prev = sum(true);
    const open = db.invoices.filter((i) => i.status !== 'Annulée' && i.balance > 0);
    const byMode = {};
    cur.pays.forEach((p) => (byMode[p.mode] = (byMode[p.mode] || 0) + p.amount));

    const days = [...Array(14)].map((_, k) => {
      const d = new Date(today());
      d.setDate(d.getDate() - (13 - k));
      const key = d.toISOString().slice(0, 10);
      const total = db.invoices.filter((i) => i.status !== 'Annulée' && i.date === key).reduce((a, i) => a + i.totalTTC, 0);
      return { key, total };
    });

    return {
      cur, prev, open, byMode, days,
      max: Math.max(1, ...days.map((d) => d.total)),
      creances: open.reduce((a, i) => a + i.balance, 0),
      impayees: open.filter((i) => i.paid === 0).length,
      partielles: open.filter((i) => i.paid > 0).length,
      enRetard: open.filter(isLate).length,
      clients: db.clients.filter((c) => !c.walkIn).length,
      produits: db.products.length,
      alertes: [...db.products.filter((p) => stockLevel(p) === 'rupture'), ...db.products.filter((p) => stockLevel(p) === 'faible')],
    };
  }, [db, period]);

  if (!s) return <Loading />;
  const vs = PERIODS.find((p) => p[0] === period)[2];
  const best = s.days.reduce((a, d) => (d.total > a.total ? d : a), s.days[0]);

  return (
    <>
      <PageHead icon={LayoutDashboard} title="Accueil" sub="Votre activité en un coup d'œil">
        <div className="tabs segmented" role="group" aria-label="Période">
          {PERIODS.map(([k, l]) => (
            <button key={k} className={period === k ? 'on' : ''} onClick={() => setPeriod(k)} aria-pressed={period === k}>{l}</button>
          ))}
        </div>
      </PageHead>

      <div className="quick">
        <Link href="/ventes" className="main-action"><span className="q-ico"><ShoppingCart size={20} /></span><b>Faire une vente</b></Link>
        <Link href="/paiements"><span className="q-ico"><Wallet size={20} /></span><b>Noter un paiement</b></Link>
        <Link href="/stock"><span className="q-ico"><PackagePlus size={20} /></span><b>Réception de marchandise</b></Link>
        <Link href="/clients"><span className="q-ico"><UserPlus size={20} /></span><b>Clients</b></Link>
      </div>

      {/* Chiffres clés : un chiffre, un libellé, une tendance */}
      <div className="grid g4 kpis">
        <div className="kpi accent">
          <small>Total vendu</small><b>{fmt(s.cur.ca)}</b>
          <Trend now={s.cur.ca} before={s.prev.ca} label={vs} />
        </div>
        <div className="kpi good">
          <small>Argent reçu</small><b>{fmt(s.cur.encaisse)}</b>
          <Trend now={s.cur.encaisse} before={s.prev.encaisse} label={vs} />
        </div>
        <Link href="/factures?f=open" className="kpi bad">
          <small>Argent à recevoir</small><b>{fmt(s.creances)}</b>
          <span className="trend flat">{s.open.length} facture(s) →</span>
        </Link>
        <Link href="/stock" className={'kpi ' + (s.alertes.length ? 'warn' : 'good')}>
          <small>Produits à commander</small><b>{s.alertes.length}</b>
          <span className="trend flat">sur {s.produits} produits →</span>
        </Link>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-head">
            <h2>Ventes · 14 derniers jours</h2>
            <span className="hint">Meilleur jour : <b>{fmtDate(best.key)}</b> · {fmt(best.total)}</span>
          </div>
          <div className="bars" role="img" aria-label="Graphique des ventes des 14 derniers jours">
            {s.days.map((d) => (
              <div className={'bar' + (d.key === today() ? ' today' : '')} key={d.key} title={`${fmtDate(d.key)} : ${fmt(d.total)}`}>
                <i style={{ height: `${(d.total / s.max) * 100}%` }} />
                <span>{d.key.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Factures à suivre</h2>
            <Link className="btn small" href="/paiements"><Wallet size={14} /> Noter un paiement</Link>
          </div>
          <div className="chips">
            <Link href="/factures?f=unpaid" className="chip bad"><CircleDashed size={14} /> {s.impayees} pas payée(s)</Link>
            <Link href="/factures?f=partial" className="chip warn"><CircleAlert size={14} /> {s.partielles} en partie</Link>
            <Link href="/factures?f=late" className="chip bad"><Clock size={14} /> {s.enRetard} en retard</Link>
          </div>
          {s.open.length === 0 ? (
            <EmptyState icon={CircleCheck} title="Tout est payé" />
          ) : (
            <table className="compact">
              <tbody>
                {s.open.slice(0, 5).map((i) => (
                  <tr key={i.id}>
                    <td><Link href={`/factures/${i.id}`}>{i.number}</Link><div className="hint">{i.clientName}</div></td>
                    <td className="right nowrap"><b>{fmt(i.balance)}</b></td>
                    <td className="right"><StatusBadge inv={i} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {s.open.length > 5 && <Link className="more" href="/factures?f=open">Voir les {s.open.length} factures →</Link>}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Produits à commander</h2>
            {s.alertes.length > 0 && <Link className="btn small" href="/stock"><PackagePlus size={14} /> Réception</Link>}
          </div>
          {s.alertes.length === 0 ? (
            <EmptyState icon={PackageCheck} title="Stock suffisant partout" />
          ) : (
            <table className="compact">
              <tbody>
                {s.alertes.map((p) => (
                  <tr key={p.id}>
                    <td><b>{p.name}</b><div className="hint">alerte sous {num(p.stockMin)} {p.unit}</div></td>
                    <td>{stockBreakdown(p)}</td>
                    <td className="right"><StockBadge level={stockLevel(p)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Argent reçu par moyen</h2>
            <span className="hint">{s.cur.n} vente(s) · {s.clients} clients</span>
          </div>
          {Object.keys(s.byMode).length === 0 ? (
            <EmptyState icon={Wallet} title="Aucun paiement sur la période" />
          ) : (
            <div className="modes">
              {Object.entries(s.byMode).sort((a, b) => b[1] - a[1]).map(([m, v]) => (
                <div key={m} className="mode-row">
                  <span>{m}</span>
                  <span className="mode-bar"><i style={{ width: `${(v / s.cur.encaisse) * 100}%` }} /></span>
                  <b className="nowrap">{fmt(v)}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Derniers mouvements de stock</h2>
          <Link className="btn small" href="/stock">Tout voir</Link>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Produit</th><th>Sens</th><th className="hide-sm">Raison</th><th className="right">Quantité</th><th className="hide-sm">Par</th><th className="hide-sm">Document</th></tr></thead>
            <tbody>
              {db.movements.slice(0, 6).map((m) => (
                <tr key={m.id}>
                  <td className="nowrap">{fmtDate(m.date)}</td>
                  <td>{m.productName}</td>
                  <td><span className={'badge ' + (m.type === 'entrée' ? 'in' : 'out')}>{m.type === 'entrée' ? 'Entrée' : 'Sortie'}</span></td>
                  <td className="hide-sm">{m.reason}</td>
                  <td className="right nowrap">{m.type === 'entrée' ? '+' : '−'}{num(m.qty)} {m.packagingName}</td>
                  <td className="hide-sm">{m.user}</td>
                  <td className="hide-sm">{m.docRef}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
