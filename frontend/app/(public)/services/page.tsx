import Link from 'next/link';
import {
  ArrowLeftRight,
  ArrowRight,
  FileText,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
          Nos services
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B] sm:text-4xl">
          Des fonctionnalités bancaires complètes et persistantes
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#667085]">
          Toutes les opérations de SecureBank Lab reposent sur des données persistées en base
          PostgreSQL et des règles de validation côté serveur. Aucune opération financière
          réelle n&apos;est effectuée.
        </p>
      </div>

      <div className="mt-12 space-y-6">
        <article
          id="comptes"
          className="rounded-2xl border border-[#DCDCE5] bg-white p-8 shadow-sm"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#20232B]">Comptes et suivi</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Chaque client dispose d&apos;un ou plusieurs comptes fictifs identifiés par un
                numéro unique, avec suivi distinct du solde comptable et du solde disponible
                exprimés en unités minimales (centimes) afin d&apos;éviter toute erreur
                d&apos;arrondi.
              </p>
            </div>
          </div>
        </article>

        <article
          id="virements"
          className="rounded-2xl border border-[#DCDCE5] bg-white p-8 shadow-sm"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
              <ArrowLeftRight className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#20232B]">Virements entre clients</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Transférez des montants fictifs vers un bénéficiaire ou un autre compte client
                dans une transaction PostgreSQL atomique. Les écritures à partie double
                (débit/crédit), les clés d&apos;idempotence et le verrouillage contre les
                opérations concurrentes garantissent l&apos;intégrité financière.
              </p>
            </div>
          </div>
        </article>

        <article
          id="historique"
          className="rounded-2xl border border-[#DCDCE5] bg-white p-8 shadow-sm"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#20232B]">Historique et relevés</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Consultez la liste complète des opérations envoyées et reçues avec référence
                unique, statut, motif et reçu de démonstration téléchargeable ou imprimable.
              </p>
            </div>
          </div>
        </article>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm">
            <Users className="h-6 w-6 text-[#F15B43]" />
            <h3 className="mt-4 text-lg font-bold text-[#20232B]">
              Gestion des bénéficiaires
            </h3>
            <p className="mt-2 text-sm text-[#667085]">
              Enregistrez vos destinataires fréquents avec alias personnalisés pour simplifier
              vos transferts dans l&apos;espace client.
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm">
            <ShieldCheck className="h-6 w-6 text-[#F15B43]" />
            <h3 className="mt-4 text-lg font-bold text-[#20232B]">
              Contrôle de sécurité personnel
            </h3>
            <p className="mt-2 text-sm text-[#667085]">
              Visualisez vos sessions actives, révoquez un appareil à distance et suivez vos
              notifications et événements de sécurité.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link
          href="/register"
          className="inline-flex items-center gap-2 rounded-xl bg-[#F15B43] px-6 py-3 text-sm font-semibold text-white hover:bg-[#E04B33]"
        >
          Ouvrir un compte de démonstration
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center rounded-xl border border-[#DCDCE5] bg-white px-6 py-3 text-sm font-semibold text-[#20232B] hover:bg-[#F5F5F5]"
        >
          Se connecter
        </Link>
      </div>
    </div>
  );
}
