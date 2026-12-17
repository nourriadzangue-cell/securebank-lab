import Link from 'next/link';
import { ArrowRight, Code2, Layers, Shield } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
          À propos
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B] sm:text-4xl">
          La vision derrière SecureBank Lab
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#667085]">
          Réalisée dans le cadre d&apos;une mission de développement Full-Stack et de
          cybersécurité chez TechBros, SecureBank Lab reproduit les mécanismes essentiels
          d&apos;une banque numérique moderne dans un cadre de démonstration contrôlé.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm">
          <Layers className="h-6 w-6 text-[#F15B43]" />
          <h2 className="mt-4 text-lg font-bold text-[#20232B]">Simplicité bancaire</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#667085]">
            Une interface lumineuse, aérée et lisible sur ordinateur comme sur smartphone,
            inspirée des standards ergonomiques des banques numériques contemporaines.
          </p>
        </div>

        <div className="rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm">
          <Shield className="h-6 w-6 text-[#F15B43]" />
          <h2 className="mt-4 text-lg font-bold text-[#20232B]">Exigence sécurité</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#667085]">
            Chaque fonctionnalité métier est précédée d&apos;une analyse de menaces (STRIDE)
            et accompagnée de contrôles d&apos;accès, de validation et de traçabilité.
          </p>
        </div>

        <div className="rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm">
          <Code2 className="h-6 w-6 text-[#F15B43]" />
          <h2 className="mt-4 text-lg font-bold text-[#20232B]">Architecture solide</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#667085]">
            Monolithe modulaire Next.js + Express + TypeScript + PostgreSQL + Prisma, pensé
            pour être compréhensible, maintenable, testable et auditable.
          </p>
        </div>
      </div>

      <div className="mt-12 rounded-2xl border border-[#DCDCE5] bg-white p-8 shadow-sm">
        <h2 className="text-xl font-bold text-[#20232B]">
          Trois espaces strictement séparés
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#667085]">
          La plateforme sépare l&apos;espace public (information et prise de contact),
          l&apos;espace client authentifié (comptes, virements, historique, sécurité du compte)
          et l&apos;espace administrateur (supervision, gestion des rôles, journaux d&apos;audit
          et alertes).
        </p>
        <Link
          href="/contact"
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#F15B43] hover:underline"
        >
          Contacter l&apos;équipe de démonstration
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
