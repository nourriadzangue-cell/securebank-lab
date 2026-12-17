import {
  Activity,
  Database,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

const CONTROLS = [
  {
    title: 'Accès sécurisé & sessions serveur',
    description:
      'Les mots de passe sont hachés avec Argon2id. Les sessions sont stockées côté serveur sous forme d\'empreinte SHA-256 et transmises par cookies HttpOnly et SameSite, sans jamais exposer de jetons sensibles dans localStorage.',
    icon: KeyRound,
  },
  {
    title: 'Contrôle d\'accès granulaire (RBAC) & propriété',
    description:
      'Chaque requête protégée est vérifiée côté serveur selon le principe du moindre privilège et un contrôle de propriété empêchant un utilisateur d\'accéder aux comptes ou opérations d\'un autre client.',
    icon: UserCheck,
  },
  {
    title: 'Protection des API et des formulaires',
    description:
      'Validation stricte des données entrantes (Zod), contrôle strict du Content-Type JSON, en-têtes HTTP de sécurité (CSP via Helmet), limitation du débit anti-brute-force et protection CSRF.',
    icon: Lock,
  },
  {
    title: 'Intégrité financière & journal comptable',
    description:
      'Les montants sont stockés en entiers (centimes), les virements s\'exécutent dans des transactions PostgreSQL atomiques avec clés d\'idempotence, et les écritures comptables validées restent immuables.',
    icon: Database,
  },
  {
    title: 'Surveillance & journaux d\'audit',
    description:
      'Les connexions, actions sensibles, tentatives d\'accès refusées et anomalies sont enregistrées dans des journaux dédiés, avec filtrage automatique pour ne jamais journaliser de mots de passe ou secrets.',
    icon: Activity,
  },
  {
    title: 'Conception guidée par les standards',
    description:
      'L\'architecture s\'appuie sur les bonnes pratiques OWASP Top 10, OWASP ASVS, OWASP API Security Top 10 et NIST CSF comme bases de conception et de vérification interne.',
    icon: ShieldCheck,
  },
];

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
          Sécurité & Transparence
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B] sm:text-4xl">
          Une approche Security by Design
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#667085]">
          SecureBank Lab a été conçu pour appliquer concrètement les principes de cybersécurité
          applicative du frontend jusqu&apos;à la base de données, sans promesse irréaliste ni
          fausse certification.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {CONTROLS.map((ctrl) => {
          const Icon = ctrl.icon;
          return (
            <div
              key={ctrl.title}
              className="rounded-2xl border border-[#DCDCE5] bg-white p-7 shadow-sm"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-bold text-[#20232B]">{ctrl.title}</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#667085]">
                {ctrl.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 rounded-2xl border border-[#DCDCE5] bg-white p-6 text-sm text-[#667085]">
        <strong className="font-semibold text-[#20232B]">Note de transparence :</strong>{' '}
        aucune application n&apos;est invulnérable. SecureBank Lab est un laboratoire
        d&apos;ingénierie et d&apos;audit de sécurité dont les contrôles sont documentés,
        testés et vérifiables dans le dépôt du projet.
      </div>
    </div>
  );
}
