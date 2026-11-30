'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useDb } from '@/lib/useDb';
import { fmt, fmtDate, isLate } from '@/lib/calc';
import { EmptyState, Field, Loading, Msg, PageHead, SearchInput, StatusBadge } from '@/components/ui';
import { Pencil, Plus, Save, Wallet, Users, ShoppingCart, MousePointerClick, SearchX, Phone, MapPin } from 'lucide-react';

const EMPTY = { name: '', company: '', phone: '', address: '', email: '', type: 'Professionnel', note: '' };

export default function Clients() {
  const { db, act } = useDb();
  const [form, setForm] = useState(null);
  const [sel, setSel] = useState(null);
  const [msg, setMsg] = useState(null);
  const [q, setQ] = useState('');
  if (!db) return <Loading />;

  const stats = (c) => {
    const inv = db.invoices.filter((i) => i.clientId === c.id && i.status !== 'Annulée');
    return {
      inv,
      total: inv.reduce((a, i) => a + i.totalTTC, 0),
      paid: inv.reduce((a, i) => a + i.paid, 0),
      due: inv.reduce((a, i) => a + i.balance, 0),
      late: inv.filter(isLate).length,
    };
  };

  const save = async () => {
    try {
      const r = await act('saveClient', form);
      setMsg({ ok: true, text: `Le client « ${form.company || form.name} » est enregistré.` });
      setForm(null);
      setSel(r.id);
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const list = db.clients.filter((c) => (c.name + ' ' + c.company + ' ' + c.phone).toLowerCase().includes(q.toLowerCase()));
  const selected = db.clients.find((c) => c.id === sel);
  const st = selected && stats(selected);

  return (
    <>
      <PageHead icon={Users} title="Clients" sub="Achats et dettes de chaque client">
        <button className="btn primary" onClick={() => { setMsg(null); setForm({ ...EMPTY }); }}><Plus size={16} /> Nouveau client</button>
      </PageHead>
      <Msg msg={msg} />

      {form && (
        <div className="card">
          <h2>{form.id ? 'Modifier le client' : 'Ajouter un client'}</h2>
          <div className="form-row">
            <Field label="Nom"><input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="ex. Rasoa" autoFocus /></Field>
            <Field label="Téléphone" optional><input type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+261 34 …" /></Field>
            <Field label="Nom du commerce" optional><input value={form.company} onChange={(e) => set('company', e.target.value)} /></Field>
          </div>
          <details className="more-options" open={!!(form.address || form.email || form.note)}>
            <summary>Plus d'infos (adresse, email, type, note)</summary>
            <div className="inner">
              <div className="form-row">
                <Field label="Adresse" optional><input value={form.address} onChange={(e) => set('address', e.target.value)} /></Field>
                <Field label="Email" optional><input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
                <Field label="Type">
                  <select value={form.type} onChange={(e) => set('type', e.target.value)}>
                    <option value="Professionnel">Commerçant</option><option value="Particulier">Particulier</option>
                  </select>
                </Field>
              </div>
              <Field label="Note" optional><input value={form.note} onChange={(e) => set('note', e.target.value)} /></Field>
            </div>
          </details>
          <div className="actions">
            <button className="btn primary" onClick={save} disabled={!form.name}><Save size={16} /> Enregistrer le client</button>
            <button className="btn" onClick={() => setForm(null)}>Annuler</button>
            {!form.name && <span className="hint">Le nom est obligatoire.</span>}
          </div>
        </div>
      )}

      <div className="split">
        <div className="card">
          <SearchInput placeholder="Chercher un client (nom, commerce, téléphone)…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
          {list.length === 0 && <EmptyState icon={SearchX} title="Aucun client trouvé">Vérifiez l'orthographe ou ajoutez un nouveau client.</EmptyState>}
          <div className="table-wrap" hidden={list.length === 0}>
            <table>
              <thead><tr><th>Client</th><th className="hide-sm">Téléphone</th><th className="right">Total acheté</th><th className="right">Doit encore</th></tr></thead>
              <tbody>
                {list.map((c) => {
                  const s = stats(c);
                  return (
                    <tr key={c.id} className={'clickable ' + (sel === c.id ? 'selected' : '')} onClick={() => setSel(c.id)}>
                      <td><b>{c.company || c.name}</b>{c.company && <div className="hint">{c.name}</div>}</td>
                      <td className="hide-sm">{c.phone}</td>
                      <td className="right nowrap">{fmt(s.total)}</td>
                      <td className="right nowrap" style={{ color: s.due > 0 ? 'var(--red)' : undefined }}>
                        <b>{fmt(s.due)}</b>{s.late > 0 && <div className="hint err">{s.late} en retard</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          {!selected && <EmptyState icon={MousePointerClick} title="Cliquez sur un client pour voir sa fiche" />}
          {selected && (
            <>
              <div className="page-head" style={{ marginBottom: 10 }}>
                <div>
                  <h2 style={{ margin: 0 }}>{selected.company || selected.name}</h2>
                  <p className="muted" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>{selected.type}</span>
                    {selected.phone && <a href={`tel:${selected.phone}`} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Phone size={13} /> {selected.phone}</a>}
                    {selected.address && <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><MapPin size={13} /> {selected.address}</span>}
                  </p>
                  {selected.note && <p className="hint">{selected.note}</p>}
                </div>
                {!selected.walkIn && <button className="btn small" onClick={() => setForm({ ...selected })}><Pencil size={14} /> Modifier</button>}
              </div>
              <div className="grid g3" style={{ marginBottom: 14 }}>
                <div className="kpi"><small>Total acheté</small><b>{fmt(st.total)}</b></div>
                <div className="kpi good"><small>Déjà payé</small><b>{fmt(st.paid)}</b></div>
                <div className={'kpi ' + (st.due > 0 ? 'bad' : 'good')}><small>Doit encore</small><b>{fmt(st.due)}</b></div>
              </div>
              <div className="actions" style={{ marginBottom: 14 }}>
                <Link className="btn primary" href={`/ventes?client=${selected.id}`}><ShoppingCart size={16} /> Vendre à ce client</Link>
                {st.due > 0 && <Link className="btn" href={`/paiements?client=${selected.id}`}><Wallet size={16} /> Noter un paiement</Link>}
              </div>
              <h3>Ses factures</h3>
              {db.invoices.filter((i) => i.clientId === selected.id).length === 0 && <p className="muted">Aucune facture pour l'instant.</p>}
              <table style={{ marginBottom: 14 }}>
                <tbody>
                  {db.invoices.filter((i) => i.clientId === selected.id).map((i) => (
                    <tr key={i.id}>
                      <td><Link href={`/factures/${i.id}`}>{i.number}</Link></td>
                      <td>{fmtDate(i.date)}</td>
                      <td className="right nowrap">{fmt(i.totalTTC)}</td>
                      <td className="right nowrap">{i.balance > 0 ? `reste ${fmt(i.balance)}` : ''}</td>
                      <td><StatusBadge inv={i} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3>Ses paiements</h3>
              {db.payments.filter((p) => p.clientId === selected.id).length === 0 && <p className="muted">Aucun paiement pour l'instant.</p>}
              <table>
                <tbody>
                  {db.payments.filter((p) => p.clientId === selected.id).map((p) => (
                    <tr key={p.id}>
                      <td>{fmtDate(p.date)}</td>
                      <td>{p.mode}</td>
                      <td className="right nowrap"><b>{fmt(p.amount)}</b></td>
                      <td className="hint">{p.allocations.map((a) => a.number).join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </>
  );
}
