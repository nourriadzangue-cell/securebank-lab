import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Logo } from './Logo';

export function PublicFooter() {
  return (
    <footer className="border-t border-[#DCDCE5] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#667085]">
              SecureBank Lab est une plateforme bancaire numérique conçue pour démontrer une
              architecture Full-Stack rigoureuse, un moteur transactionnel fiable et des contrôles
              de cybersécurité appliqués.
            </p>
            <div className="mt-5 inline-flex items-start gap-2.5 rounded-xl border border-[#DCDCE5] bg-[#F5F5F5] px-3.5 py-2.5 text-xs text-[#667085]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F15B43]" />
              <span>
                <strong className="font-semibold text-[#20232B]">Simulation bancaire :</strong>{' '}
                environnement de démonstration TechBros indépendant de tout établissement réel.
                Toutes les données et opérations sont exclusivement fictives.
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#20232B]">Navigation</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#667085]">
              <li>
                <Link href="/" className="hover:text-[#F15B43]">
                  Accueil
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-[#F15B43]">
                  Nos services
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-[#F15B43]">
                  Sécurité
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#F15B43]">
                  À propos
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#F15B43]">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#20232B]">Assistance & Légal</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#667085]">
              <li>
                <Link href="/support" className="hover:text-[#F15B43]">
                  Assistance
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#F15B43]">
                  Confidentialité
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#F15B43]">
                  Conditions d&apos;utilisation
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#F15B43]">
                  Se connecter
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#F15B43]">
                  Devenir client
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#DCDCE5] pt-6 text-xs text-[#667085] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} SecureBank Lab — Projet de démonstration TechBros.</p>
          <p>Opérations exclusivement fictives • Aucun flux monétaire réel</p>
        </div>
      </div>
    </footer>
  );
}
