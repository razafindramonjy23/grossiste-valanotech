'use client';
import { useEffect, useState } from 'react';
import { Download, RotateCcw, Save, Braces } from 'lucide-react';
import { useDb } from '@/lib/useDb';
import { Loading, Msg, PageHead, Tip } from '@/components/ui';

export default function Donnees() {
  const { db, reload } = useDb();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (db) setText(JSON.stringify(db, null, 2));
  }, [db]);

  if (!db) return <Loading />;

  const save = async () => {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return setMsg({ ok: false, text: "Le texte contient une erreur de format, rien n'a été enregistré. Détail : " + e.message });
    }
    const r = await fetch('/api/db', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed) });
    const d = await r.json();
    if (!r.ok) return setMsg({ ok: false, text: d.error });
    await reload();
    setMsg({ ok: true, text: 'Les modifications sont enregistrées.' });
  };

  const reset = async () => {
    await fetch('/api/db', { method: 'DELETE' });
    await reload();
    setConfirmReset(false);
    setMsg({ ok: true, text: 'La démo est revenue à son état de départ.' });
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'db.json' });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHead icon={Braces} title="Sauvegarde des données" sub="Réservé au responsable">
        <button className="btn" onClick={download}><Download size={16} /> Télécharger une sauvegarde</button>
        {confirmReset ? (
          <>
            <button className="btn danger" onClick={reset}>Oui, tout effacer et repartir de zéro</button>
            <button className="btn" onClick={() => setConfirmReset(false)}>Non</button>
          </>
        ) : (
          <button className="btn danger" onClick={() => setConfirmReset(true)}><RotateCcw size={16} /> Réinitialiser la démo</button>
        )}
        <button className="btn primary" onClick={save}><Save size={16} /> Enregistrer les modifications</button>
      </PageHead>
      <Msg msg={msg} />
      <Tip>
        Inutile au quotidien. Sert à <b>sauvegarder</b> ou <b>remettre la démo à zéro</b>. Modifier le texte demande de la prudence.
      </Tip>
      <div className="card">
        <p className="hint" style={{ marginTop: 0 }}>
          Astuces : <code>settings.taxes[].active</code> active/désactive la TVA · <code>settings.company</code> = en-tête des factures ·
          <code> products[].packagings</code> = conditionnements (coef + prix) · <code>products[].minQty / step</code> = vente fractionnée.
        </p>
        <textarea className="json" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    </>
  );
}
