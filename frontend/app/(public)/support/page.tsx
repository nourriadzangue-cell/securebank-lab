import Link from 'next/link';
import { ArrowRight, HelpCircle } from 'lucide-react';

const FAQS = [
  {
    q: 'SecureBank Lab manipule-t-il de l\'argent réel ?',
    a: 'Non. Il s\'agit d\'une plateforme de simulation et d\'audit TechBros. Tous les comptes, soldes et virements sont fictifs et isolés de tout système bancaire réel.',
  },
  {
    q: 'Les opérations sont-elles réellement enregistrées ?',
    a: 'Oui. Les comptes, soldes, écritures comptables et journaux d\'audit sont persistés dans une base de données PostgreSQL via Prisma.',
  },
  {
    q: 'Comment fonctionnent les comptes de test ?',
    a: 'Vous pouvez créer plusieurs comptes fictifs (disponible dès l\'activation du module d\'authentification en Phase 04), consulter leurs soldes et effectuer des virements entre eux.',
  },
  {
    q: 'Comment signaler un comportement ou poser une question technique ?',
    a: 'Utilisez la page Contact pour envoyer un message validé côté serveur à l\'équipe de démonstration.',
  },
];

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
        Assistance
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B] sm:text-4xl">
        Centre d&apos;aide SecureBank Lab
      </h1>
      <p className="mt-4 text-base text-[#667085]">
        Retrouvez les réponses aux questions fréquentes sur le fonctionnement de cette
        plateforme de démonstration.
      </p>

      <div className="mt-10 space-y-4">
        {FAQS.map((item) => (
          <div
            key={item.q}
            className="rounded-2xl border border-[#DCDCE5] bg-white p-6 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F15B43]" />
              <div>
                <h2 className="text-base font-bold text-[#20232B]">{item.q}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#667085]">{item.a}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10">
        <Link
          href="/contact"
          className="inline-flex items-center gap-2 rounded-xl bg-[#F15B43] px-5 py-3 text-sm font-semibold text-white hover:bg-[#E04B33]"
        >
          Contacter le support démonstration
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
