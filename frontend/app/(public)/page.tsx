import Link from 'next/link';
import {
  ArrowRight,
  ArrowLeftRight,
  Eye,
  FileText,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';

const SERVICE_CARDS = [
  {
    title: 'Comptes et suivi',
    description:
      'Consultez vos comptes fictifs, votre solde comptable et votre solde disponible en temps réel depuis une interface claire.',
    href: '/services#comptes',
    icon: Wallet,
  },
  {
    title: 'Virements entre clients',
    description:
      'Exécutez des transferts atomiques entre utilisateurs avec vérification de solde, contrôle de propriété et protection contre les doublons.',
    href: '/services#virements',
    icon: ArrowLeftRight,
  },
  {
    title: 'Historique et relevés',
    description:
      'Retrouvez chaque opération entrante ou sortante, filtrez votre activité et consultez des reçus détaillés de démonstration.',
    href: '/services#historique',
    icon: FileText,
  },
];

const SECURITY_PILLARS = [
  {
    title: 'Accès sécurisé',
    description:
      'Authentification par sessions serveur, cookies HttpOnly et hachage robuste des mots de passe avec Argon2id.',
    icon: Lock,
  },
  {
    title: 'Protection des données',
    description:
      'Validation stricte des entrées, contrôle d\'accès granulaire (RBAC) et vérification systématique du propriétaire.',
    icon: ShieldCheck,
  },
  {
    title: 'Confidentialité',
    description:
      'Séparation des espaces client et administrateur, masquage des données sensibles dans les journaux applicatifs.',
    icon: UserCheck,
  },
  {
    title: 'Surveillance des connexions',
    description:
      'Traçabilité des tentatives d\'accès, des sessions actives et journalisation des événements de sécurité.',
    icon: Eye,
  },
  {
    title: 'Ordinateur et mobile',
    description:
      'Interface responsive conçue pour rester lisible et utilisable sur ordinateur, tablette et smartphone.',
    icon: MonitorSmartphone,
  },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-[#DCDCE5] bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCDCE5] bg-[#F5F5F5] px-3.5 py-1.5 text-xs font-semibold text-[#20232B]">
              <span className="h-2 w-2 rounded-full bg-[#F15B43]" />
              Plateforme bancaire numérique — Simulation TechBros
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-[#20232B] sm:text-5xl lg:leading-[1.12]">
              Votre banque, simplement.{' '}
              <span className="text-[#F15B43]">En toute sécurité.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#667085] sm:text-lg">
              Gérez vos comptes, effectuez des virements et suivez vos opérations en ligne
              dans un environnement numérique sécurisé.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/services"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F15B43] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#E04B33]"
              >
                Découvrir nos services
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-[#DCDCE5] bg-white px-6 py-3.5 text-sm font-semibold text-[#20232B] transition-colors hover:bg-[#F5F5F5]"
              >
                Accéder à mes comptes
              </Link>
            </div>

            <p className="mt-6 text-xs text-[#667085]">
              Environnement de démonstration éducative et d&apos;audit : toutes les identités
              et sommes manipulées sont fictives.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#DCDCE5] bg-[#F5F5F5] shadow-sm">
              <img
                src="/images/hero-mobile-banking.jpg"
                alt="Utilisateur consultant son espace bancaire SecureBank Lab sur smartphone"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
            Nos services
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B]">
            L&apos;essentiel de la banque numérique, sans superflu
          </h2>
          <p className="mt-3 text-base text-[#667085]">
            Chaque fonctionnalité s&apos;appuie sur une base PostgreSQL persistante et des
            contrôles de cohérence côté serveur.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {SERVICE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-[#F15B43]/50"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-[#20232B]">
                    {card.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#667085]">
                    {card.description}
                  </p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#F15B43]">
                  En savoir plus
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Security Section */}
      <section className="border-y border-[#DCDCE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
                Architecture Security by Design
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B]">
                La sécurité intégrée à chaque couche
              </h2>
              <p className="mt-3 text-base text-[#667085]">
                SecureBank Lab applique des pratiques inspirées des référentiels OWASP et NIST
                pour protéger les comptes, les sessions et l&apos;intégrité comptable.
              </p>
            </div>
            <Link
              href="/security"
              className="inline-flex items-center gap-2 rounded-xl border border-[#DCDCE5] px-4 py-2.5 text-sm font-semibold text-[#20232B] transition-colors hover:bg-[#F5F5F5]"
            >
              Découvrir nos mesures
              <ArrowRight className="h-4 w-4 text-[#F15B43]" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {SECURITY_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#DCDCE5] bg-[#F5F5F5]/60 p-5"
                >
                  <Icon className="h-5 w-5 text-[#F15B43]" />
                  <h3 className="mt-4 text-sm font-bold text-[#20232B]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#667085]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About & Contact CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#DCDCE5] bg-white p-8 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
              À propos de SecureBank Lab
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#20232B]">
              Une expérience bancaire claire, conçue pour la rigueur technique
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#667085]">
              Développée dans le cadre d&apos;une mission TechBros, la plateforme associe
              simplicité d&apos;utilisation, séparation nette des espaces (public, client,
              administration) et écritures comptables immuables.
            </p>
            <Link
              href="/about"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#F15B43] hover:underline"
            >
              Découvrir notre vision
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-2xl border border-[#20232B] bg-[#20232B] p-8 text-white shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
              Besoin d&apos;aide ou de démonstration ?
            </p>
            <h2 className="mt-2 text-2xl font-bold">
              Contactez l&apos;équipe ou consultez l&apos;assistance
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#DCDCE5]">
              Posez vos questions via notre formulaire sécurisé ou parcourez la documentation
              d&apos;assistance dédiée à l&apos;environnement de démonstration.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="rounded-xl bg-[#F15B43] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E04B33]"
              >
                Nous contacter
              </Link>
              <Link
                href="/support"
                className="rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Consulter l&apos;assistance
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
