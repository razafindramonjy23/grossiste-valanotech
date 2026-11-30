'use client';
import { Search, CircleCheck, CircleAlert, Info, Banknote, Smartphone, Landmark, FileText } from 'lucide-react';
import { isLate } from '@/lib/calc';

export function SearchInput({ style, ...props }) {
  return (
    <div className="search" style={style}>
      <Search size={16} />
      <input {...props} />
    </div>
  );
}

export function StatusBadge({ inv }) {
  if (inv.status === 'Annulée') return <span className="badge cancel">Annulée</span>;
  if (isLate(inv)) return <span className="badge unpaid" title="La date limite de paiement est dépassée">En retard</span>;
  // Libellés en langage courant
  const map = {
    Payée: ['paid', 'Payée'],
    'Partiellement payée': ['partial', 'Payée en partie'],
    Impayée: ['unpaid', 'Pas encore payée'],
  };
  const [cls, label] = map[inv.status] || ['', inv.status];
  return <span className={'badge ' + cls}>{label}</span>;
}

export function StockBadge({ level }) {
  if (level === 'rupture') return <span className="badge unpaid" title="Plus rien en stock">Épuisé</span>;
  if (level === 'faible') return <span className="badge partial" title="Sous le seuil d'alerte : pensez à commander">Bientôt épuisé</span>;
  return <span className="badge paid">Suffisant</span>;
}

export function Msg({ msg }) {
  if (!msg) return null;
  const Icon = msg.ok ? CircleCheck : CircleAlert;
  return (
    <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role={msg.ok ? 'status' : 'alert'}>
      <Icon size={18} className="ico" />
      <span>{msg.text}</span>
    </div>
  );
}

// Écran vide qui explique quoi faire
export function EmptyState({ icon: Icon = Info, title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon size={22} /></span>
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

// Encadré d'aide
export function Tip({ children }) {
  return (
    <div className="tip">
      <Info size={16} className="ico" />
      <div>{children}</div>
    </div>
  );
}

// Champ de formulaire avec aide facultative sous le champ
export function Field({ label, hint, optional, children, style }) {
  return (
    <label className="field" style={style}>
      <span>
        {label}
        {optional && <em className="optional"> (facultatif)</em>}
      </span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

export function Loading() {
  return <div className="loading">Chargement…</div>;
}

// En-tête de page : même icône et même nom que dans le menu, phrase simple, étapes facultatives
export function PageHead({ title, sub, icon: Icon, steps, children }) {
  return (
    <div className="page-head no-print">
      <div className="page-title">
        {Icon && <span className="page-icon" aria-hidden="true"><Icon size={22} /></span>}
        <div>
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
          {steps && (
            <ol className="steps" aria-label="Étapes">
              {steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
          )}
        </div>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}

// ── Choix du moyen de paiement : gros boutons au lieu d'une liste ──
const MODE_ICON = { 'Espèces': Banknote, Virement: Landmark, 'Chèque': FileText };

export function PayModes({ modes, value, onChange, style }) {
  return (
    <div className="paymodes" role="radiogroup" aria-label="Moyen de paiement" style={style}>
      {modes.map((m) => {
        const Icon = MODE_ICON[m] || Smartphone;
        return (
          <button key={m} type="button" role="radio" aria-checked={value === m} className={value === m ? 'on' : ''} onClick={() => onChange(m)}>
            <Icon size={16} /> {m}
          </button>
        );
      })}
    </div>
  );
}
