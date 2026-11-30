'use client';
import { useState } from 'react';
import {
  Settings, Plus, Pencil, Trash2, ChevronUp, ChevronDown, Check, X, Ruler, Tags, Wallet, PackageMinus, Percent, Building2, Save,
} from 'lucide-react';
import { useDb } from '@/lib/useDb';
import { LISTS } from '@/lib/settings';
import { Field, Loading, Msg, PageHead } from '@/components/ui';

const ICONS = { units: Ruler, categories: Tags, paymentModes: Wallet, stockOutReasons: PackageMinus };

// ── Une liste modifiable : ajouter, renommer, réordonner, supprimer ──
function ListEditor({ id, db, act, notify }) {
  const L = LISTS[id];
  const Icon = ICONS[id];
  const items = L.get(db);
  const [adding, setAdding] = useState('');
  const [editing, setEditing] = useState(null); // { from, to }

  const run = async (type, payload, ok) => {
    try {
      await act(type, { list: id, ...payload });
      notify({ ok: true, text: ok });
      return true;
    } catch (e) {
      notify({ ok: false, text: e.message });
      return false;
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (await run('listAdd', { value: adding }, `« ${adding.trim()} » ajouté.`)) setAdding('');
  };

  const rename = async (e) => {
    e.preventDefault();
    if (editing.to.trim() === editing.from) return setEditing(null);
    if (await run('listRename', editing, `« ${editing.from} » renommé en « ${editing.to.trim()} ».`)) setEditing(null);
  };

  return (
    <div className="card">
      <div className="card-head">
        <h2 className="step-title"><span className="page-icon sm"><Icon size={16} /></span>{L.title}</h2>
        <span className="hint">{items.length} élément(s)</span>
      </div>
      <p className="hint" style={{ marginTop: -8 }}>{L.help}</p>

      <ul className="list-editor">
        {items.map((v, i) => {
          const n = L.used(db, v);
          const locked = L.lock && n > 0;
          const tooFew = L.min && items.length <= L.min;
          return (
            <li key={v}>
              {editing?.from === v ? (
                <form className="le-edit" onSubmit={rename}>
                  <input value={editing.to} onChange={(e) => setEditing({ ...editing, to: e.target.value })} autoFocus aria-label="Nouveau nom"
                    onKeyDown={(e) => e.key === 'Escape' && setEditing(null)} />
                  <button className="btn small primary" type="submit" aria-label="Valider"><Check size={14} /></button>
                  <button className="btn small" type="button" onClick={() => setEditing(null)} aria-label="Annuler"><X size={14} /></button>
                </form>
              ) : (
                <>
                  <span className="le-name">{v}</span>
                  {n > 0 && <span className="le-used">{n} {L.usedLabel}</span>}
                  <span className="le-actions">
                    <button className="icon-btn" disabled={i === 0} onClick={() => run('listMove', { value: v, dir: -1 }, 'Ordre modifié.')} aria-label={`Monter ${v}`} title="Monter"><ChevronUp size={16} /></button>
                    <button className="icon-btn" disabled={i === items.length - 1} onClick={() => run('listMove', { value: v, dir: 1 }, 'Ordre modifié.')} aria-label={`Descendre ${v}`} title="Descendre"><ChevronDown size={16} /></button>
                    <button className="icon-btn" onClick={() => setEditing({ from: v, to: v })} aria-label={`Renommer ${v}`} title="Renommer"><Pencil size={15} /></button>
                    <button className="icon-btn danger" disabled={locked || tooFew}
                      onClick={() => run('listRemove', { value: v }, `« ${v} » supprimé.`)}
                      aria-label={`Supprimer ${v}`}
                      title={locked ? `Utilisé par ${n} ${L.usedLabel} : impossible de supprimer` : tooFew ? 'Il faut garder au moins un élément' : 'Supprimer'}>
                      <Trash2 size={15} />
                    </button>
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <form className="le-add" onSubmit={add}>
        <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Nouvel élément…" aria-label={`Ajouter à ${L.title}`} />
        <button className="btn primary" type="submit" disabled={!adding.trim()}><Plus size={16} /> Ajouter</button>
      </form>
    </div>
  );
}

// ── Taxes : nom, taux, activée ──
function TaxEditor({ db, act, notify }) {
  const [draft, setDraft] = useState({});
  const [adding, setAdding] = useState({ name: '', rate: '' });
  const taxes = db.settings.taxes || [];

  const save = async (t) => {
    try {
      await act('saveTax', t);
      notify({ ok: true, text: t.id ? `Taxe « ${t.name} » mise à jour.` : `Taxe « ${t.name} » ajoutée.` });
      return true;
    } catch (e) {
      notify({ ok: false, text: e.message });
      return false;
    }
  };

  return (
    <div className="card">
      <div className="card-head">
        <h2 className="step-title"><span className="page-icon sm"><Percent size={16} /></span>Taxes</h2>
      </div>
      <p className="hint" style={{ marginTop: -8 }}>Appliquées aux nouvelles ventes. Les factures existantes ne changent pas.</p>
      <ul className="list-editor">
        {taxes.map((t) => {
          const d = draft[t.id] || t;
          const changed = d.name !== t.name || Number(d.rate) !== t.rate;
          const setD = (k, v) => setDraft({ ...draft, [t.id]: { ...d, [k]: v } });
          return (
            <li key={t.id} className="tax-row">
              <input value={d.name} onChange={(e) => setD('name', e.target.value)} aria-label="Nom de la taxe" style={{ width: 120 }} />
              <span className="rate"><input type="number" min="0" max="100" step="0.1" value={d.rate} onChange={(e) => setD('rate', e.target.value)} aria-label="Taux" /> %</span>
              <label className="switch">
                <input type="checkbox" checked={t.active} onChange={(e) => save({ ...t, active: e.target.checked })} />
                <span>{t.active ? 'Appliquée' : 'Désactivée'}</span>
              </label>
              <span className="le-actions">
                {changed && <button className="btn small primary" onClick={async () => (await save({ ...t, name: d.name, rate: d.rate })) && setDraft({ ...draft, [t.id]: undefined })}><Check size={14} /> Enregistrer</button>}
                <button className="icon-btn danger" title="Supprimer" aria-label={`Supprimer ${t.name}`}
                  onClick={async () => { try { await act('deleteTax', { id: t.id }); notify({ ok: true, text: `Taxe « ${t.name} » supprimée.` }); } catch (e) { notify({ ok: false, text: e.message }); } }}>
                  <Trash2 size={15} />
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <form className="le-add" onSubmit={async (e) => { e.preventDefault(); if (await save({ ...adding, active: true })) setAdding({ name: '', rate: '' }); }}>
        <input value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} placeholder="Nom (ex. Taxe locale)" aria-label="Nom de la nouvelle taxe" />
        <input type="number" min="0" max="100" step="0.1" value={adding.rate} onChange={(e) => setAdding({ ...adding, rate: e.target.value })} placeholder="%" aria-label="Taux" style={{ width: 80 }} />
        <button className="btn primary" type="submit" disabled={!adding.name.trim() || adding.rate === ''}><Plus size={16} /> Ajouter</button>
      </form>
    </div>
  );
}

// ── Entreprise : en-tête des factures, numérotation, message de bas de page ──
function CompanyEditor({ db, act, notify }) {
  const initial = { company: { ...db.settings.company }, invoicePrefix: db.settings.invoicePrefix || '' };
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const c = f.company;
  const setC = (k, v) => setF({ ...f, company: { ...c, [k]: v } });
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const next = f.invoicePrefix + String((db.settings.invoiceCounter || 0) + 1).padStart(4, '0');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await act('saveCompany', f);
      notify({ ok: true, text: 'Les informations de l\'entreprise sont enregistrées. Elles apparaîtront sur les factures.' });
    } catch (err) {
      notify({ ok: false, text: err.message });
    }
    setBusy(false);
  };

  return (
    <form className="card" onSubmit={save}>
      <div className="card-head">
        <h2 className="step-title"><span className="page-icon sm"><Building2 size={16} /></span>Entreprise</h2>
        <span className="hint">Affiché en haut des factures et tickets</span>
      </div>
      <div className="form-row">
        <Field label="Nom de l'entreprise"><input value={c.name || ''} onChange={(e) => setC('name', e.target.value)} /></Field>
        <Field label="Téléphone" optional><input type="tel" value={c.phone || ''} onChange={(e) => setC('phone', e.target.value)} /></Field>
        <Field label="Email" optional><input type="email" value={c.email || ''} onChange={(e) => setC('email', e.target.value)} /></Field>
      </div>
      <div className="form-row">
        <Field label="Adresse" optional><input value={c.address || ''} onChange={(e) => setC('address', e.target.value)} /></Field>
        <Field label="NIF" optional><input value={c.nif || ''} onChange={(e) => setC('nif', e.target.value)} /></Field>
        <Field label="STAT" optional><input value={c.stat || ''} onChange={(e) => setC('stat', e.target.value)} /></Field>
      </div>
      <div className="form-row">
        <Field label="Préfixe des factures" hint={<>Prochaine facture : <b>{next}</b></>}>
          <input value={f.invoicePrefix} maxLength={10} onChange={(e) => setF({ ...f, invoicePrefix: e.target.value })} />
        </Field>
        <Field label="Message en bas de facture" optional hint="ex. Merci pour votre confiance">
          <input value={c.footer || ''} onChange={(e) => setC('footer', e.target.value)} />
        </Field>
      </div>
      <div className="actions">
        <button className="btn primary" type="submit" disabled={!dirty || busy || !(c.name || '').trim()}><Save size={16} /> {busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        {dirty && <button className="btn" type="button" onClick={() => setF(initial)}>Annuler</button>}
      </div>
    </form>
  );
}

export default function Parametres() {
  const { db, act } = useDb();
  const [msg, setMsg] = useState(null);
  if (!db) return <Loading />;

  return (
    <>
      <PageHead icon={Settings} title="Paramètres" sub="Entreprise et listes proposées dans l'application" />
      <Msg msg={msg} />
      <CompanyEditor key={JSON.stringify([db.settings.company, db.settings.invoicePrefix])} db={db} act={act} notify={setMsg} />
      <div className="grid g2 settings-grid">
        <ListEditor id="units" db={db} act={act} notify={setMsg} />
        <ListEditor id="categories" db={db} act={act} notify={setMsg} />
        <ListEditor id="paymentModes" db={db} act={act} notify={setMsg} />
        <ListEditor id="stockOutReasons" db={db} act={act} notify={setMsg} />
        <TaxEditor db={db} act={act} notify={setMsg} />
      </div>
    </>
  );
}
