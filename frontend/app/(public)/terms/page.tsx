export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
        Conditions d&apos;utilisation
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B]">
        Conditions d&apos;utilisation de SecureBank Lab
      </h1>

      <div className="mt-8 space-y-6 rounded-2xl border border-[#DCDCE5] bg-white p-8 text-sm leading-relaxed text-[#667085] shadow-sm">
        <section>
          <h2 className="text-base font-bold text-[#20232B]">1. Objet de la plateforme</h2>
          <p className="mt-2">
            SecureBank Lab est un environnement de démonstration bancaire et de cybersécurité
            réalisé chez TechBros. La plateforme ne fournit aucun service bancaire, financier
            ou de paiement réel.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-[#20232B]">2. Opérations fictives</h2>
          <p className="mt-2">
            Tous les soldes affichés et virements exécutés dans la base de données sont
            purement simulés et n&apos;ont aucune valeur monétaire légale.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-[#20232B]">3. Usage autorisé</h2>
          <p className="mt-2">
            L&apos;accès est destiné à l&apos;évaluation technique, à la démonstration
            fonctionnelle et aux tests de sécurité autorisés dans le cadre du projet.
          </p>
        </section>
      </div>
    </div>
  );
}
