'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useDb } from '@/lib/useDb';
import { fmt, fmtDate, today } from '@/lib/calc';
import { EmptyState, Field, Loading, Msg, PageHead, PayModes, StatusBadge } from '@/components/ui';
import { Wallet, CircleCheck, TriangleAlert, Wand2, UserSearch } from 'lucide-react';

function Paiements() {
  const { db, act } = useDb();
  const [clientId, setClientId] = useState(useSearchParams().get('client') || '');
  const [f, setF] = useState({ amount: '', mode: 'Espèces', reference: '', note: '', date: today() });
  const [alloc, setAlloc] = useState({});
  const [msg, setMsg] = useState(null);
  const [mode, setMode] = useState('');
  if (!db) return <Loading />;

  const open = db.invoices
    .filter((i) => i.clientId === clientId && i.status !== 'Annulée' && i.balance > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const amount = Number(f.amount) || 0;
  const allocated = open.reduce((s, i) => s + (Number(alloc[i.id]) || 0), 0);
  const diff = amount - allocated;

  // Répartit le montant sur les factures, des plus anciennes aux plus récentes
  const auto = (value = amount, list = open) => {
    let rest = value;
    const a = {};
    for (const i of list) {
      const x = Math.min(rest, i.balance);
      if (x > 0) a[i.id] = x;
      rest -= x;
    }
    setAlloc(a);
  };

  // Au choix du client : montant = total dû, réparti sur ses factures (modifiable ensuite)
  const pickClient = (id) => {
    const list = db.invoices
      .filter((i) => i.clientId === id && i.status !== 'Annulée' && i.balance > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    const total = list.reduce((s, i) => s + i.balance, 0);
    setClientId(id);
    setF({ ...f, amount: total > 0 ? String(total) : '' });
    auto(total, list);
    setMsg(null);
  };

  const submit = async () => {
    try {
      await act('addPayment', {
        clientId, ...f, amount,
        allocations: Object.entries(alloc).map(([invoiceId, a]) => ({ invoiceId, amount: Number(a) })),
      });
      setMsg({ ok: true, text: `Merci ! Le paiement de ${fmt(amount)} de ${clientName(clientId)} est enregistré.` });
      setF({ ...f, amount: '', reference: '', note: '' });
      setAlloc({});
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
  };

  const history = db.payments.filter((p) => !mode || p.mode === mode);
  const clientName = (id) => {
    const c = db.clients.find((x) => x.id === id);
    return c ? c.company || c.name : '?';
  };

  return (
    <>
      <PageHead icon={Wallet} title="Paiements reçus" sub="Un paiement peut régler plusieurs factures" />
      <Msg msg={msg} />
      <div className="split">
        <div className="card">
          <h2>Paiements déjà reçus</h2>
          <select value={mode} onChange={(e) => setMode(e.target.value)} style={{ marginBottom: 10 }} aria-label="Filtrer par moyen de paiement">
            <option value="">Tous les moyens de paiement</option>
            {db.settings.paymentModes.map((m) => <option key={m}>{m}</option>)}
          </select>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Client</th><th>Payé par</th><th>Référence</th><th className="right">Montant</th><th>Pour les factures</th><th>Saisi par</th></tr></thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p.id}>
                    <td className="nowrap">{fmtDate(p.date)}</td>
                    <td>{clientName(p.clientId)}</td>
                    <td>{p.mode}</td>
                    <td className="mono">{p.reference}</td>
                    <td className="right nowrap"><b>{fmt(p.amount)}</b></td>
                    <td>{p.allocations.map((a) => <div key={a.invoiceId} className="nowrap"><Link href={`/factures/${a.invoiceId}`}>{a.number}</Link> : {fmt(a.amount)}</div>)}</td>
                    <td>{p.user}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card action-first" style={{ position: 'sticky', top: 16 }}>
          <h2>Noter un paiement reçu</h2>
          <Field label="Quel client a payé ?" style={{ marginBottom: 10 }}>
            <select value={clientId} onChange={(e) => pickClient(e.target.value)}>
              <option value="">— Choisir le client —</option>
              {db.clients.filter((c) => !c.walkIn).map((c) => {
                const due = db.invoices.filter((i) => i.clientId === c.id && i.status !== 'Annulée').reduce((a, i) => a + i.balance, 0);
                return <option key={c.id} value={c.id}>{c.company || c.name}{due > 0 ? ` — doit ${fmt(due)}` : ''}</option>;
              })}
            </select>
          </Field>
          {!clientId && <EmptyState icon={UserSearch} title="Choisissez le client" />}
          {clientId && (
            <>
              <div className="form-row">
                <Field label="Montant reçu" hint={open.length ? `Total dû : ${fmt(open.reduce((a, i) => a + i.balance, 0))}` : undefined}>
                  <input type="number" min="0" inputMode="decimal" value={f.amount} autoFocus
                    onChange={(e) => { setF({ ...f, amount: e.target.value }); auto(Number(e.target.value) || 0); }} />
                </Field>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <span>Payé par</span>
                  <PayModes modes={db.settings.paymentModes} value={f.mode} onChange={(m) => setF({ ...f, mode: m })} />
                </div>
              </div>
              <div className="form-row">
                <Field label="Référence" optional><input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
                <Field label="Date du paiement"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              </div>

              <div className="page-head" style={{ margin: '6px 0' }}>
                <h3 style={{ margin: 0 }}>Quelles factures sont payées ?</h3>
                <button className="btn small" onClick={() => auto()} disabled={!amount} title="Les plus anciennes factures sont payées en premier"><Wand2 size={14} /> Répartir pour moi</button>
              </div>
              {open.length === 0 && <EmptyState icon={CircleCheck} title="Ce client ne doit rien">Toutes ses factures sont déjà payées.</EmptyState>}
              <table>
                <tbody>
                  {open.map((i) => (
                    <tr key={i.id}>
                      <td><b>{i.number}</b><div className="hint">du {fmtDate(i.date)} · reste {fmt(i.balance)}</div></td>
                      <td><StatusBadge inv={i} /></td>
                      <td><input type="number" value={alloc[i.id] ?? ''} onChange={(e) => setAlloc({ ...alloc, [i.id]: e.target.value })} style={{ width: 110 }} aria-label={`Montant pour ${i.number}`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="totals" style={{ marginTop: 10 }}>
                <tbody>
                  <tr><td>Montant reçu</td><td className="right">{fmt(amount)}</td></tr>
                  <tr><td>Réparti sur les factures</td><td className="right">{fmt(allocated)}</td></tr>
                </tbody>
              </table>
              {amount > 0 && diff === 0 && <p className="hint ok"><CircleCheck size={15} /> Tout le montant est réparti.</p>}
              <button className="btn big primary" style={{ marginTop: 10 }} disabled={!amount || diff !== 0} onClick={submit}><Wallet size={18} /> Enregistrer le paiement</button>
              {(!amount || diff !== 0) && (
                <p className="why"><TriangleAlert size={15} />
                  {!amount
                    ? 'Indiquez le montant reçu.'
                    : diff > 0
                      ? `Il reste ${fmt(diff)} à répartir sur les factures${allocated >= open.reduce((a, i) => a + i.balance, 0) ? ' (le client paie plus que ce qu\'il doit)' : ''}.`
                      : `Vous avez réparti ${fmt(-diff)} de trop.`}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Paiements />
    </Suspense>
  );
}
