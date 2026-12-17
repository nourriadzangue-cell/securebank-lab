export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
        Confidentialité
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B]">
        Politique de confidentialité (Environnement de simulation)
      </h1>

      <div className="mt-8 space-y-6 rounded-2xl border border-[#DCDCE5] bg-white p-8 text-sm leading-relaxed text-[#667085] shadow-sm">
        <section>
          <h2 className="text-base font-bold text-[#20232B]">1. Nature des données</h2>
          <p className="mt-2">
            SecureBank Lab est une plateforme de démonstration technique. Aucun utilisateur ne
            doit y saisir de données bancaires réelles, de numéros de carte ou de mots de
            passe personnels utilisés sur des services tiers.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-[#20232B]">2. Protection des identifiants</h2>
          <p className="mt-2">
            Les mots de passe de démonstration sont hachés avec Argon2id et ne sont jamais
            stockés ni journalisés en clair. Les sessions utilisent des cookies HttpOnly
            associés à une empreinte SHA-256 côté serveur.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-[#20232B]">3. Journaux techniques</h2>
          <p className="mt-2">
            Des événements d&apos;audit et de sécurité (horodatage, type d&apos;action,
            adresse IP locale/technique) sont enregistrés à des fins de démonstration et de
            détection d&apos;anomalies, avec filtrage systématique des champs sensibles.
          </p>
        </section>
      </div>
    </div>
  );
}
