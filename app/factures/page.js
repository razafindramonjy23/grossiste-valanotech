'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Plus, ReceiptText, SearchX } from 'lucide-react';
import { useDb } from '@/lib/useDb';
import { daysLate, fmt, fmtDate, isLate } from '@/lib/calc';
import { EmptyState, Loading, PageHead, SearchInput, StatusBadge } from '@/components/ui';

const FILTERS = [
  ['all', 'Toutes', () => true],
  ['open', 'À encaisser', (i) => i.status !== 'Annulée' && i.balance > 0],
  ['unpaid', 'Pas encore payées', (i) => i.status === 'Impayée'],
  ['partial', 'Payées en partie', (i) => i.status === 'Partiellement payée'],
  ['late', 'En retard', isLate],
  ['paid', 'Payées', (i) => i.status === 'Payée'],
  ['cancel', 'Annulées', (i) => i.status === 'Annulée'],
];

export default function Factures() {
  const { db } = useDb();
  const router = useRouter();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');

  // Filtre pré-sélectionné depuis l'accueil (?f=late…)
  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get('f');
    if (k && FILTERS.some((x) => x[0] === k)) setF(k);
  }, []);

  if (!db) return <Loading />;

  const test = FILTERS.find((x) => x[0] === f)[2];
  const list = db.invoices.filter((i) => test(i) && (i.number + ' ' + i.clientName).toLowerCase().includes(q.toLowerCase()));
  const open = list.filter((i) => i.status !== 'Annulée');

  return (
    <>
      <PageHead icon={ReceiptText} title="Factures" sub="Cliquez sur une facture pour l'ouvrir ou l'imprimer">
        <Link className="btn primary" href="/ventes"><Plus size={16} /> Nouvelle vente</Link>
      </PageHead>
      <div className="card">
        <div className="tabs" role="group" aria-label="Afficher">
          {FILTERS.map(([key, label, fn]) => (
            <button key={key} className={f === key ? 'on' : ''} onClick={() => setF(key)} aria-pressed={f === key}>
              {label}<span className="n">{db.invoices.filter(fn).length}</span>
            </button>
          ))}
        </div>
        <SearchInput placeholder="Chercher par n° de facture ou nom du client…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />

        {list.length === 0 ? (
          <EmptyState icon={SearchX} title="Aucune facture ici"
            action={(q || f !== 'all') && <button className="btn" onClick={() => { setQ(''); setF('all'); }}>Afficher toutes les factures</button>}>
            {q ? `Aucune facture ne correspond à « ${q} ».` : 'Aucune facture dans cette catégorie.'}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>N°</th><th className="hide-sm">Date</th><th>Client</th><th className="right hide-sm">Total</th><th className="right hide-sm">Déjà payé</th><th className="right">Reste</th><th className="hide-sm">Échéance</th><th>État</th></tr></thead>
              <tbody>
                {list.map((i) => (
                  <tr key={i.id} className={'clickable ' + (i.status === 'Annulée' ? 'dim' : '')} onClick={() => router.push(`/factures/${i.id}`)}>
                    <td className="nowrap"><Link href={`/factures/${i.id}`} onClick={(e) => e.stopPropagation()}><b>{i.number}</b></Link></td>
                    <td className="hide-sm">{fmtDate(i.date)}</td>
                    <td>{i.clientName}</td>
                    <td className="right nowrap hide-sm">{fmt(i.totalTTC)}</td>
                    <td className="right nowrap hide-sm">{fmt(i.paid)}</td>
                    <td className="right nowrap" style={{ color: i.balance > 0 && i.status !== 'Annulée' ? 'var(--red)' : undefined }}><b>{fmt(i.balance)}</b></td>
                    <td className="nowrap hide-sm">{i.dueDate ? fmtDate(i.dueDate) : <span className="muted">—</span>}{isLate(i) && <div className="hint err">{daysLate(i)} jour(s) de retard</div>}</td>
                    <td><StatusBadge inv={i} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}><b>{list.length} facture(s)</b></td>
                  <td className="right nowrap hide-sm"><b>{fmt(open.reduce((a, i) => a + i.totalTTC, 0))}</b></td>
                  <td className="right nowrap hide-sm"><b>{fmt(open.reduce((a, i) => a + i.paid, 0))}</b></td>
                  <td className="right nowrap"><b>{fmt(open.reduce((a, i) => a + i.balance, 0))}</b></td>
                  <td colSpan={2} className="hide-sm" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
