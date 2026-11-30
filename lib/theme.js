// ── Thème : couleurs primaire / secondaire et variables CSS dérivées ──

export const DEFAULT_THEME = { primary: '#1661be', secondary: '#0c7ecf' };

export const PRESETS = [
  { name: 'Bleu client', primary: '#1661be', secondary: '#0c7ecf' },
  { name: 'Ardoise & vert', primary: '#334155', secondary: '#059669' },
  { name: 'Vert forêt', primary: '#166534', secondary: '#65a30d' },
  { name: 'Terre cuite', primary: '#c2410c', secondary: '#a16207' },
  { name: 'Prune', primary: '#7e22ce', secondary: '#db2777' },
  { name: 'Graphite', primary: '#1f2937', secondary: '#6b7280' },
];

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v) => typeof v === 'string' && HEX.test(v);

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('');
// Mélange avec une autre couleur (t = part de la seconde couleur)
const mix = (hex, withHex, t) => {
  const a = toRgb(hex);
  const b = toRgb(withHex);
  return toHex(a.map((c, i) => c + (b[i] - c) * t));
};

// Luminance relative et contraste WCAG
const lum = (hex) =>
  toRgb(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

export function normalizeTheme(t) {
  return {
    primary: isHex(t?.primary) ? t.primary.toLowerCase() : DEFAULT_THEME.primary,
    secondary: isHex(t?.secondary) ? t.secondary.toLowerCase() : DEFAULT_THEME.secondary,
  };
}

// Variables CSS calculées à partir des deux couleurs
export function themeVars(t) {
  const { primary, secondary } = normalizeTheme(t);
  const [r, g, b] = toRgb(primary);
  const onPrimary = contrast(primary, '#ffffff') >= contrast(primary, '#0f172a') ? '#ffffff' : '#0f172a';
  return {
    '--accent': primary,
    '--accent-hover': mix(primary, '#000000', 0.18),
    '--accent-2': secondary,
    '--accent-soft': mix(primary, '#ffffff', 0.93),
    '--accent-soft-2': mix(primary, '#ffffff', 0.84),
    '--accent-ring': `rgba(${r}, ${g}, ${b}, .28)`,
    '--on-accent': onPrimary,
  };
}

export function applyTheme(t) {
  const root = document.documentElement;
  Object.entries(themeVars(t)).forEach(([k, v]) => root.style.setProperty(k, v));
}

// Script inline exécuté avant l'affichage : réapplique le dernier thème connu (évite le flash)
export const THEME_BOOT_SCRIPT = `(function(){try{var t=JSON.parse(localStorage.getItem('demo-theme-vars')||'null');if(t){for(var k in t){document.documentElement.style.setProperty(k,t[k]);}}}catch(e){}})();`;

export function rememberTheme(t) {
  try { localStorage.setItem('demo-theme-vars', JSON.stringify(themeVars(t))); } catch {}
}
