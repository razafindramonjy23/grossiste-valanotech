import './globals.css';
import Nav from '@/components/Nav';
import Topbar from '@/components/Topbar';
import ThemeSync from '@/components/ThemeSync';
import { THEME_BOOT_SCRIPT } from '@/lib/theme';

export const metadata = {
  title: 'Gestion Grossiste PPN – Démo',
  description: 'Démo : produits, stock, ventes, factures, paiements',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <ThemeSync />
        <div className="layout">
          <Nav />
          <div className="content">
            <Topbar />
            <main className="main">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
