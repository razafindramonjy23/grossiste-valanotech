'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ArrowLeft, Ban, Plus, Printer, Wallet, FileQuestion } from 'lucide-react';
import { useDb } from '@/lib/useDb';
import { fmt, fmtDate, num } from '@/lib/calc';
import { EmptyState, Field, Loading, Msg, PayModes, StatusBadge } from '@/components/ui';

function Facture() {
  const { id } = useParams();
  const isNew = useSearchParams().get('new');
  const { db, act } = useDb();
  const [format, setFormat] = useState('a4');
  const [pay, setPay] = useState({ amount: null, mode: 'Espèces', reference: '' });
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(isNew ? { ok: true, text: 'La vente est enregistrée ! La facture est prête à imprimer et le stock a été mis à jour.' } : null);

  if (!db) return <Loading />;
  const inv = db.invoices.find((i) => i.id === id);
  if (!inv)
    return (
      <div className="card">
        <EmptyState icon={FileQuestion} title="Cette facture n'existe pas" action={<Link className="btn" href="/factures">Retour aux factures</Link>} />
      </div>
    );

  // Par défaut : tout le reste à payer, tant que l'utilisateur n'a pas saisi autre chose
  const payAmount = pay.amount ?? inv.balance;
  const overBalance = Number(payAmount) > inv.balance;
  const client = db.clients.find((c) => c.id === inv.clientId) || {};
  const co = db.settings.company;
  const payments = db.payments
    .map((p) => ({ ...p, alloc: p.allocations.find((a) => a.invoiceId === inv.id) }))
    .filter((p) => p.alloc);

  const addPayment = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const amount = Number(payAmount);
      await act('addPayment', { clientId: inv.clientId, amount, mode: pay.mode, reference: pay.reference, allocations: [{ invoiceId: inv.id, amount }] });
      setMsg({ ok: true, text: amount >= inv.balance ? `Paiement de ${fmt(amount)} enregistré : la facture est entièrement payée.` : `Paiement de ${fmt(amount)} enregistré. Il reste ${fmt(inv.balance - amount)} à payer.` });
      setPay({ ...pay, amount: null, reference: '' });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await act('cancelInvoice', { invoiceId: inv.id, reason: cancelReason });
      setMsg({ ok: true, text: 'La facture est annulée et la marchandise est revenue dans le stock.' });
      setShowCancel(false);
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head no-print">
        <div>
          <Link href="/factures" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ArrowLeft size={15} /> Retour aux factures</Link>
          <h1>Facture {inv.number} <StatusBadge inv={inv} /></h1>
        </div>
        <div className="actions">
          <div className="tabs" style={{ margin: 0 }} role="group" aria-label="Format d'impression">
            <button className={format === 'a4' ? 'on' : ''} onClick={() => setFormat('a4')} aria-pressed={format === 'a4'} title="Feuille A4 classique">Grande feuille (A4)</button>
            <button className={format === 'ticket' ? 'on' : ''} onClick={() => setFormat('ticket')} aria-pressed={format === 'ticket'} title="Imprimante de caisse 80 mm">Ticket de caisse</button>
          </div>
          <button className="btn primary" onClick={() => window.print()}><Printer size={16} /> Imprimer</button>
          <Link className="btn" href="/ventes"><Plus size={16} /> Nouvelle vente</Link>
        </div>
      </div>
      <div className="no-print"><Msg msg={msg} /></div>

      <div className="split">
        <div>
          {format === 'a4' ? (
            <div className="invoice">
              <div className="inv-head">
                <div>
                  <h2 style={{ color: 'var(--text)' }}>{co.name}</h2>
                  <div>{co.address}</div>
                  <div>{co.phone}{co.email ? ` · ${co.email}` : ''}</div>
                  <div className="muted">{[co.nif, co.stat].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="right">
                  <h2 style={{ color: 'var(--accent)' }}>FACTURE</h2>
                  <div><b>{inv.number}</b></div>
                  <div>Date : {fmtDate(inv.date)}</div>
                  {inv.dueDate && <div>Échéance : {fmtDate(inv.dueDate)}</div>}
                  <div className="muted">Vendeur : {inv.user}</div>
                </div>
              </div>
              <div className="inv-meta">
                <div className="inv-box">
                  <small>Facturé à</small>
                  <b>{client.company || client.name}</b>
                  {client.company && <div>{client.name}</div>}
                  <div>{client.address}</div>
                  <div>{client.phone}</div>
                </div>
                {inv.status === 'Annulée' && (
                  <div style={{ color: 'var(--red)', alignSelf: 'center' }}>
                    <span className="stamp">ANNULÉE</span>
                    <div className="hint">Motif : {inv.cancel?.reason}</div>
                  </div>
                )}
                {inv.status === 'Payée' && <div style={{ color: 'var(--green)', alignSelf: 'center' }}><span className="stamp">PAYÉE</span></div>}
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Réf.</th><th>Désignation</th><th>Conditionnement</th><th className="right">Qté</th><th className="right">P.U.</th><th className="right">Montant</th></tr></thead>
                  <tbody>
                    {inv.lines.map((l, i) => (
                      <tr key={i}>
                        <td className="mono">{l.ref}</td>
                        <td>{l.name}</td>
                        <td>{l.packagingName}</td>
                        <td className="right">{num(l.qty)}</td>
                        <td className="right nowrap">{fmt(l.unitPrice)}</td>
                        <td className="right nowrap">{fmt(l.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 24, marginTop: 16 }}>
                <div style={{ flex: 1 }}>
                  <h3>Règlements</h3>
                  {payments.length === 0 && <p className="muted">Aucun paiement enregistré.</p>}
                  {payments.map((p) => (
                    <div key={p.id} className="hint">{fmtDate(p.date)} · {p.mode}{p.reference ? ` (${p.reference})` : ''} : <b>{fmt(p.alloc.amount)}</b></div>
                  ))}
                </div>
                <table className="totals" style={{ width: 280, maxWidth: '100%' }}>
                  <tbody>
                    <tr><td>Sous-total</td><td className="right">{fmt(inv.subtotal)}</td></tr>
                    {inv.discount?.amount > 0 && (
                      <tr><td>Remise{inv.discount.type === 'percent' ? ` (${inv.discount.value} %)` : ''}</td><td className="right">− {fmt(inv.discount.amount)}</td></tr>
                    )}
                    <tr><td>Total HT</td><td className="right">{fmt(inv.totalHT)}</td></tr>
                    {inv.taxes.map((t) => <tr key={t.name}><td>{t.name} {t.rate} %</td><td className="right">{fmt(t.amount)}</td></tr>)}
                    {inv.fees > 0 && <tr><td>Frais</td><td className="right">{fmt(inv.fees)}</td></tr>}
                    <tr className="grand"><td>Total TTC</td><td className="right">{fmt(inv.totalTTC)}</td></tr>
                    <tr><td>Montant payé</td><td className="right">{fmt(inv.paid)}</td></tr>
                    <tr><td><b>Reste à payer</b></td><td className="right"><b>{fmt(inv.balance)}</b></td></tr>
                  </tbody>
                </table>
              </div>
              <p className="hint" style={{ marginTop: 40, textAlign: 'center' }}>{co.footer || `Merci pour votre confiance – ${co.name}`}</p>
            </div>
          ) : (
            <div className="ticket">
              <div className="c"><b>{co.name}</b><br />{co.address}<br />{co.phone}</div>
              <hr />
              <div>Ticket : {inv.number}<br />Date : {fmtDate(inv.date)}<br />Client : {inv.clientName}<br />Vendeur : {inv.user}</div>
              <hr />
              <table>
                <tbody>
                  {inv.lines.map((l, i) => (
                    <tr key={i}>
                      <td>{l.name}<br />{num(l.qty)} {l.packagingName} × {num(l.unitPrice)}</td>
                      <td className="right" style={{ verticalAlign: 'bottom' }}>{num(l.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <hr />
              <table>
                <tbody>
                  {inv.discount?.amount > 0 && <tr><td>Remise</td><td className="right">-{num(inv.discount.amount)}</td></tr>}
                  <tr><td>Total HT</td><td className="right">{num(inv.totalHT)}</td></tr>
                  {inv.taxes.map((t) => <tr key={t.name}><td>{t.name} {t.rate}%</td><td className="right">{num(t.amount)}</td></tr>)}
                  {inv.fees > 0 && <tr><td>Frais</td><td className="right">{num(inv.fees)}</td></tr>}
                  <tr><td><b>TOTAL TTC</b></td><td className="right"><b>{num(inv.totalTTC)} Ar</b></td></tr>
                  <tr><td>Payé</td><td className="right">{num(inv.paid)}</td></tr>
                  <tr><td>Reste</td><td className="right">{num(inv.balance)}</td></tr>
                </tbody>
              </table>
              <hr />
              {payments.map((p) => <div key={p.id}>{p.mode} : {num(p.alloc.amount)}</div>)}
              <div className="c" style={{ marginTop: 8 }}>{co.footer || 'Merci de votre visite !'}</div>
            </div>
          )}
        </div>

        <div className="no-print action-first">
          {inv.status !== 'Annulée' && inv.balance > 0 && (
            <div className="card">
              <h2>Le client a payé ?</h2>
              <p className="muted" style={{ marginBottom: 10 }}>Il reste <b style={{ color: 'var(--red)' }}>{fmt(inv.balance)}</b> à payer.</p>
              <Field label="Montant reçu" style={{ marginBottom: 8 }}>
                <input type="number" min="0" max={inv.balance} inputMode="decimal" value={payAmount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                <button className="btn small" style={{ marginTop: 4 }} onClick={() => setPay({ ...pay, amount: inv.balance })}>Il paie tout le reste</button>
                {overBalance && <div className="hint err" style={{ marginTop: 4 }}>Le montant dépasse le reste à payer ({fmt(inv.balance)}).</div>}
              </Field>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Payé par</span>
                <PayModes modes={db.settings.paymentModes} value={pay.mode} onChange={(m) => setPay({ ...pay, mode: m })} />
              </div>
              <Field label="Référence" optional style={{ marginBottom: 10 }}><input value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></Field>
              <button className="btn primary big" onClick={addPayment} disabled={busy || !(Number(payAmount) > 0) || overBalance}><Wallet size={18} /> {busy ? 'Enregistrement…' : 'Enregistrer le paiement'}</button>
            </div>
          )}
          {inv.status !== 'Annulée' && (
            <div className="card">
              <h2>Une erreur sur cette facture ?</h2>
              {!showCancel ? (
                <>
                  <p className="hint" style={{ marginTop: 0 }}>La marchandise revient en stock.</p>
                  <button className="btn danger" onClick={() => setShowCancel(true)}><Ban size={16} /> Annuler cette facture…</button>
                </>
              ) : (
                <>
                  <Field label="Pourquoi l'annuler ?" hint="Obligatoire, ex. erreur de quantité" style={{ marginBottom: 8 }}><input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} autoFocus /></Field>
                  <div className="actions">
                    <button className="btn danger" onClick={cancel} disabled={busy || !cancelReason.trim()}>{busy ? 'Annulation…' : 'Oui, annuler la facture'}</button>
                    <button className="btn" onClick={() => setShowCancel(false)}>Non, garder</button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Facture />
    </Suspense>
  );
}
