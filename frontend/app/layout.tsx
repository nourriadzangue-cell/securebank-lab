import type { Metadata } from 'next';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: 'SecureBank Lab | Banque Numérique Sécurisée',
  description: 'Plateforme bancaire web fictive moderne et hautement sécurisée - TechBros Lab',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-[#F5F5F5] text-[#20232B]">
        {children}
      </body>
    </html>
  );
}
