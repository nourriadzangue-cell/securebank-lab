import { FormEvent, ReactNode, useEffect } from 'react';
import { BrandMark, Icon } from './Icons';
import { PasswordField } from './PasswordField';

export type ServiceDetail = {
  id: string;
  badgeClass: string;
  icon: string;
  title: string;
  summary: string;
  details: string[];
  securityHighlight: string;
};

export type InfoModalKind = 'privacy' | 'terms' | 'support';

function DialogShell({
  titleId,
  onClose,
  children,
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <button type="button" className="modal-close" aria-label="Fermer la fenêtre" onClick={onClose}>
          <Icon name="close" />
        </button>
        {children}
      </section>
    </div>
  );
}

type AuthModalProps = {
  mode: 'login' | 'register';
  busy: boolean;
  error: string;
  success: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  onFirstNameChange: (v: string) => void;
  onLastNameChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onSwitchMode: (next: 'login' | 'register') => void;
  onClose: () => void;
};

export function AuthModal({
  mode,
  busy,
  error,
  success,
  firstName,
  lastName,
  email,
  password,
  onFirstNameChange,
  onLastNameChange,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onSwitchMode,
  onClose,
}: AuthModalProps) {
  return (
    <DialogShell titleId="auth-modal-title" onClose={onClose}>
      <div className="modal-brand-row">
        <BrandMark />
        <div className="eyebrow">ESPACE SÉCURISÉ</div>
      </div>
      <h2 id="auth-modal-title">{mode === 'login' ? 'Ravi de vous revoir.' : 'Créons votre espace.'}</h2>
      <p className="modal-subtitle">
        {mode === 'login'
          ? 'Connectez-vous avec vos identifiants SecureBank Lab.'
          : 'Ouvrez votre compte de démonstration avec un mot de passe robuste.'}
      </p>

      <form className="modal-form" onSubmit={onSubmit}>
        {mode === 'register' && (
          <div className="form-row">
            <label className="field-label">
              <span>Prénom</span>
              <input
                name="firstName"
                value={firstName}
                onChange={(e) => onFirstNameChange(e.target.value)}
                required
                maxLength={60}
                autoComplete="given-name"
                placeholder="Ex. Amina"
              />
            </label>
            <label className="field-label">
              <span>Nom</span>
              <input
                name="lastName"
                value={lastName}
                onChange={(e) => onLastNameChange(e.target.value)}
                required
                maxLength={60}
                autoComplete="family-name"
                placeholder="Ex. Njoya"
              />
            </label>
          </div>
        )}

        <label className="field-label">
          <span>Adresse e-mail</span>
          <input
            name="email"
            type="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
            autoComplete="email"
            placeholder="nom@exemple.fr"
          />
        </label>

        <PasswordField
          label="Mot de passe"
          name="password"
          value={password}
          onChange={onPasswordChange}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          context={{ email, firstName, lastName }}
          showRules={mode === 'register'}
          placeholder={mode === 'login' ? 'Votre mot de passe' : 'Ex. Kmer#2026'}
        />

        {mode === 'register' && (
          <label className="field-label">
            <span>Code d’invitation (32 caractères)</span>
            <input
              name="inviteCode"
              autoComplete="off"
              required
              minLength={32}
              maxLength={32}
              placeholder="Fourni par l’administrateur du lab"
            />
            <small className="field-caption">
              L’inscription est protégée par invitation individuelle vérifiée côté serveur.
            </small>
          </label>
        )}

        {mode === 'login' && (
          <label className="field-label">
            <span>Code MFA (comptes privilégiés)</span>
            <input
              name="mfaCode"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="6 chiffres TOTP (optionnel pour client)"
            />
          </label>
        )}

        {success && (
          <div className="form-success" role="status">
            {success}
          </div>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        <button className="button primary full" disabled={busy}>
          {busy ? 'Veuillez patienter…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
          <Icon name="arrow" />
        </button>
      </form>

      <div className="modal-switch">
        {mode === 'login' ? (
          <>
            Nouveau ici ?{' '}
            <button type="button" onClick={() => onSwitchMode('register')}>
              Créer un compte
            </button>
          </>
        ) : (
          <>
            Déjà inscrit ?{' '}
            <button type="button" onClick={() => onSwitchMode('login')}>
              Se connecter
            </button>
          </>
        )}
      </div>

      <div className="demo-note">
        <Icon name="shield" />
        <span>Démonstration uniquement · N’utilisez jamais un vrai mot de passe bancaire.</span>
      </div>
    </DialogShell>
  );
}

export function ServiceDetailModal({
  service,
  onClose,
  onOpenRegister,
  onOpenLogin,
}: {
  service: ServiceDetail;
  onClose: () => void;
  onOpenRegister: () => void;
  onOpenLogin: () => void;
}) {
  return (
    <DialogShell titleId="service-modal-title" onClose={onClose}>
      <div className={`service-icon ${service.badgeClass}`}>
        <Icon name={service.icon} />
      </div>
      <div className="eyebrow modal-eyebrow">FONCTIONNALITÉ SECUREBANK LAB</div>
      <h2 id="service-modal-title">{service.title}</h2>
      <p className="modal-subtitle">{service.summary}</p>
      <ul className="feature-detail-list">
        {service.details.map((item) => (
          <li key={item}>
            <Icon name="check" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <div className="security-callout">
        <Icon name="shield" />
        <span>{service.securityHighlight}</span>
      </div>
      <div className="modal-cta-row">
        <button type="button" className="button primary" onClick={onOpenRegister}>
          Créer un espace <Icon name="arrow" />
        </button>
        <button type="button" className="button outline" onClick={onOpenLogin}>
          Se connecter
        </button>
      </div>
    </DialogShell>
  );
}

const INFO_CONTENT: Record<InfoModalKind, { eyebrow: string; title: string; body: string[]; note: string }> = {
  privacy: {
    eyebrow: 'CONFIDENTIALITÉ & DONNÉES',
    title: 'Protection des données dans le lab',
    body: [
      'SecureBank Lab est une plateforme de démonstration dédiée à l’apprentissage et à l’audit de sécurité applicative.',
      'Les mots de passe sont hachés avec Argon2id, les sessions sont stockées dans PostgreSQL via cookies HttpOnly/SameSite et protégées par jeton CSRF.',
      'Les journaux applicatifs masquent les données sensibles et pseudonymisent les identifiants de tentatives de connexion.',
    ],
    note: 'Ne saisissez aucune donnée bancaire réelle ni document d’identité véritable dans cet environnement.',
  },
  terms: {
    eyebrow: 'CONDITIONS D’UTILISATION',
    title: 'Cadre de démonstration TechBros',
    body: [
      'Toutes les identités, numéros de compte, soldes XAF, dossiers et virements présents sur SecureBank Lab sont strictement fictifs.',
      'Les écritures comptables sont vérifiées au niveau de PostgreSQL (isolation sérialisable, journal immuable et rapprochement des soldes).',
      'Toute tentative d’abus ou de saturation est soumise aux limites de débit et à la journalisation de sécurité.',
    ],
    note: 'Plateforme éducative sans lien avec un établissement financier réel.',
  },
  support: {
    eyebrow: 'ASSISTANCE & ACCÈS',
    title: 'Aide à l’utilisation du laboratoire',
    body: [
      'Pour ouvrir un compte client de démonstration, munissez-vous du code d’invitation à 32 caractères remis par l’administrateur.',
      'Votre mot de passe doit contenir au moins 8 caractères, avec des lettres, au moins un chiffre et un caractère spécial.',
      'Les comptes administrateurs exigent en plus un code TOTP à 6 chiffres configuré côté serveur.',
    ],
    note: 'Contact démonstration : assistance@securebank-lab.demo',
  },
};

export function InfoModal({ kind, onClose }: { kind: InfoModalKind; onClose: () => void }) {
  const item = INFO_CONTENT[kind];
  return (
    <DialogShell titleId="info-modal-title" onClose={onClose}>
      <div className="eyebrow">{item.eyebrow}</div>
      <h2 id="info-modal-title">{item.title}</h2>
      <div className="info-paragraphs">
        {item.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="demo-note">
        <Icon name="shield" />
        <span>{item.note}</span>
      </div>
    </DialogShell>
  );
}
