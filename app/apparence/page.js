'use client';
import { useEffect, useState } from 'react';
import { Palette, Save, RotateCcw, TriangleAlert, Check, ShoppingCart } from 'lucide-react';
import { useDb } from '@/lib/useDb';
import { DEFAULT_THEME, PRESETS, applyTheme, contrast, isHex, normalizeTheme, rememberTheme } from '@/lib/theme';
import { Field, Loading, Msg, PageHead } from '@/components/ui';

// ── Champ couleur : pipette + saisie hexadécimale ──
function ColorField({ label, hint, value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Field label={label} hint={hint}>
      <span className="color-field">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <input
          type="text" value={text} maxLength={7} spellCheck={false} aria-label={`${label} (code)`}
          onChange={(e) => {
            const v = e.target.value.startsWith('#') ? e.target.value : '#' + e.target.value;
            setText(v);
            if (isHex(v)) onChange(v.toLowerCase());
          }}
        />
      </span>
    </Field>
  );
}

export default function Apparence() {
  const { db, act } = useDb();
  const [theme, setTheme] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const saved = db ? normalizeTheme(db.settings.theme) : null;

  useEffect(() => {
    if (db && !theme) setTheme(saved);
  }, [db]); // eslint-disable-line react-hooks/exhaustive-deps

  // Aperçu en direct sur toute l'application
  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);

  // En quittant la page sans enregistrer, on revient au thème enregistré
  useEffect(() => () => window.dispatchEvent(new Event('theme-change')), []);

  if (!db || !theme) return <Loading />;

  const dirty = theme.primary !== saved.primary || theme.secondary !== saved.secondary;
  const ratio = contrast(theme.primary, '#ffffff');
  const ratioDark = contrast(theme.primary, '#0f172a');
  const readable = Math.max(ratio, ratioDark) >= 4.5;
  const set = (k, v) => { setTheme((t) => ({ ...t, [k]: v })); setMsg(null); };

  const save = async () => {
    setBusy(true);
    try {
      await act('saveTheme', theme);
      rememberTheme(theme);
      window.dispatchEvent(new Event('theme-change'));
      setMsg({ ok: true, text: 'Le nouveau thème est enregistré pour tous les utilisateurs.' });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
    setBusy(false);
  };

  return (
    <>
      <PageHead icon={Palette} title="Apparence" sub="Couleurs de l'application">
        <button className="btn" onClick={() => setTheme(saved)} disabled={!dirty}>Annuler les changements</button>
        <button className="btn primary" onClick={save} disabled={!dirty || busy}><Save size={16} /> {busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </PageHead>
      <Msg msg={msg} />

      <div className="split">
        <div>
          <div className="card">
            <h2>Thèmes prêts à l'emploi</h2>
            <div className="swatches" role="radiogroup" aria-label="Thèmes">
              {PRESETS.map((p) => {
                const on = p.primary === theme.primary && p.secondary === theme.secondary;
                return (
                  <button key={p.name} type="button" role="radio" aria-checked={on} className={'swatch' + (on ? ' on' : '')}
                    onClick={() => { setTheme({ primary: p.primary, secondary: p.secondary }); setMsg(null); }}>
                    <span className="swatch-colors"><i style={{ background: p.primary }} /><i style={{ background: p.secondary }} /></span>
                    <span>{p.name} {on && <Check size={14} style={{ verticalAlign: -2, color: 'var(--accent)' }} />}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h2>Couleurs personnalisées</h2>
            <div className="form-row">
              <ColorField label="Couleur principale" hint="Boutons, menu actif, liens" value={theme.primary} onChange={(v) => set('primary', v)} />
              <ColorField label="Couleur secondaire" hint="Graphiques et repères" value={theme.secondary} onChange={(v) => set('secondary', v)} />
            </div>
            {!readable && (
              <p className="why" style={{ justifyContent: 'flex-start' }}>
                <TriangleAlert size={15} /> Couleur principale peu lisible : choisissez une teinte plus foncée ou plus claire.
              </p>
            )}
            <button className="btn small" onClick={() => setTheme({ ...DEFAULT_THEME })}>
              <RotateCcw size={14} /> Revenir au thème d'origine
            </button>
          </div>
        </div>

        <div className="card action-first">
          <h2>Aperçu</h2>
          <div className="preview">
            <div className="preview-row">
              <button className="btn primary" type="button"><ShoppingCart size={16} /> Bouton principal</button>
              <button className="btn" type="button">Bouton secondaire</button>
            </div>
            <div className="preview-row">
              <a href="#" onClick={(e) => e.preventDefault()}>Un lien</a>
              <span className="badge paid">Payée</span>
              <span className="badge unpaid">En retard</span>
            </div>
            <input placeholder="Champ sélectionné" autoFocus={false} onFocus={() => {}} />
            <div className="bars" aria-hidden="true">
              {[30, 55, 40, 80, 65, 100, 45].map((h, i) => (
                <div className={'bar' + (i === 5 ? ' today' : '')} key={i}><i style={{ height: `${h}%` }} /><span /></div>
              ))}
            </div>
            <p className="hint">L'aperçu s'applique à toute l'application. Rien n'est enregistré tant que vous ne cliquez pas sur « Enregistrer ».</p>
          </div>
        </div>
      </div>
    </>
  );
}
