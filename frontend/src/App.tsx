import { FormEvent, useEffect, useRef, useState } from 'react';
import { formatMoney as money } from '../../shared/money';
import { validatePasswordStrict } from '../../shared/password';
import { BrandMark, Icon } from './components/Icons';
import { PasswordField } from './components/PasswordField';
import { AuthModal, InfoModal, type InfoModalKind, type ServiceDetail, ServiceDetailModal } from './components/PublicModals';
import { acquireTransferKey, settleTransfer } from './transfer-intent';

type User = { id: string; firstName: string; lastName: string; email: string; role: string };
type Account = {
  id: string;
  accountNumber: string;
  accountType: string;
  currency: string;
  balance: number;
  maskedNumber: string;
  status: string;
};
type Transaction = {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  description: string | null;
  createdAt: string;
  type: 'SENT' | 'RECEIVED';
  counterparty: string;
};
type Dashboard = { user: User; accounts: Account[]; transactions: Transaction[] };
type FolderDocument = { id: string; fileName: string; contentType: string; size: number; uploadedAt: string };
type PersonFolder = { id: string; name: string; email: string | null; createdAt: string; documents: FolderDocument[] };

const ALLOWED_DOCUMENT_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const MAX_DOCUMENT_BYTES = 1024 * 1024;
const KNOWN_PATHS = new Set(['/', '/login', '/register', '/dashboard']);

const SERVICES: ServiceDetail[] = [
  {
    id: 'accounts',
    badgeClass: 'peach',
    icon: 'wallet',
    title: 'Vos comptes, au même endroit',
    summary: 'Consultez votre solde disponible en XAF, votre numéro de compte à partager et l’état de vos produits fictifs.',
    details: [
      'Affichage clair du solde et des informations de compte sans surcharge visuelle',
      'Numéro de compte unique attribué automatiquement dès la création du profil',
      'Contrôle strict côté serveur empêchant tout accès aux comptes d’un autre client',
    ],
    securityHighlight: 'Données protégées par session serveur HttpOnly et filtrage par propriétaire.',
  },
  {
    id: 'transfers',
    badgeClass: 'lavender',
    icon: 'send',
    title: 'Virements entre clients',
    summary: 'Transférez des fonds fictifs vers un autre compte SecureBank Lab en toute sécurité et sans double débit.',
    details: [
      'Vérification du solde disponible avant exécution en base de données',
      'Clé d’idempotence par onglet pour éviter les doublons en cas de double clic ou coupure',
      'Écritures comptables débit/crédit immuables et notifications automatiques',
    ],
    securityHighlight: 'Transactions PostgreSQL en isolation sérialisable avec rapprochement au commit.',
  },
  {
    id: 'history',
    badgeClass: 'mint',
    icon: 'clock',
    title: 'Un historique lisible',
    summary: 'Retrouvez chaque opération entrante ou sortante avec sa référence unique, son motif et sa date.',
    details: [
      'Recherche instantanée par nom, motif ou référence SBL',
      'Filtres rapides entre virements reçus et virements envoyés',
      'Journal comptable protégé contre toute modification ou suppression',
    ],
    securityHighlight: 'Traçabilité complète et conservation immuable des opérations confirmées.',
  },
];

let csrfToken = '';

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function api(
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
  method: 'GET' | 'POST' | 'DELETE' = body !== undefined ? 'POST' : 'GET',
) {
  const response = await fetch(path, {
    method,
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (data?.csrfToken) csrfToken = data.csrfToken;
  if (!response.ok) throw new ApiError(data.error || 'Une erreur est survenue.', response.status);
  return data;
}

export default function App() {
  const initialPath = typeof window !== 'undefined' ? window.location.pathname : '/';
  const [notFoundRoute, setNotFoundRoute] = useState(!KNOWN_PATHS.has(initialPath));
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'login' | 'register' | null>(
    initialPath === '/login' ? 'login' : initialPath === '/register' ? 'register' : null,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceDetail | null>(null);
  const [infoModal, setInfoModal] = useState<InfoModalKind | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [page, setPage] = useState('overview');
  const [query, setQuery] = useState('');
  const [txFilter, setTxFilter] = useState<'ALL' | 'RECEIVED' | 'SENT'>('ALL');
  const [adminStats, setAdminStats] = useState<{
    users: number;
    accounts: number;
    transfers: number;
    securityAlerts: number;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [note, setNote] = useState('');
  const [folders, setFolders] = useState<PersonFolder[]>([]);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMfa, setPasswordMfa] = useState('');

  const account = data?.accounts[0];
  const total = data?.accounts.reduce((sum, item) => sum + item.balance, 0) || 0;
  const isAdmin = ['ADMIN', 'SUPER_ADMIN', 'SECURITY_ANALYST'].includes(user?.role || '');

  async function refresh() {
    const me = await api('/api/auth/me');
    setUser(me.user);
    if (me.user) {
      setData(await api('/api/dashboard'));
    } else {
      setData(null);
    }
  }

  useEffect(() => {
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function openAuth(nextMode: 'login' | 'register') {
    setMenuOpen(false);
    setSelectedService(null);
    setError('');
    setSuccess('');
    setPassword('');
    setMode(nextMode);
  }

  function resetToHome() {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
    setNotFoundRoute(false);
  }

  async function authSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (mode === 'register') {
      const check = validatePasswordStrict(password, { email, firstName, lastName });
      if (!check.ok) {
        setError(check.message);
        return;
      }
    }

    setBusy(true);
    const element = event.currentTarget;
    const form = new FormData(element);
    const credentials = { email: email.trim(), password };
    try {
      if (mode === 'register') {
        const result = await api('/api/auth/register', {
          ...credentials,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          inviteCode: String(form.get('inviteCode') || '').trim(),
        });
        element.reset();
        setPassword('');
        setMode('login');
        setSuccess(result.message);
        return;
      }
      const result = await api('/api/auth/login', {
        ...credentials,
        mfaCode: String(form.get('mfaCode') || '').trim() || undefined,
      });
      setUser(result.user);
      setMode(null);
      setPassword('');
      resetToHome();
      setSuccess('Bienvenue dans votre espace SecureBank Lab.');
      setData(await api('/api/dashboard'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  }

  const transferring = useRef(false);
  async function transferSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account || !user || transferring.current) return;
    transferring.current = true;
    setBusy(true);
    setError('');
    setSuccess('');
    const payload = {
      sourceAccountId: account.id,
      destinationAccountNumber: recipient.trim().toUpperCase(),
      amount: Number(amount),
      description: note.trim() || undefined,
    };
    try {
      let key: string;
      try {
        key = await acquireTransferKey(sessionStorage, user.id, payload);
      } catch {
        setError('Le navigateur ne peut pas conserver la référence du virement. Aucun virement n’a été envoyé.');
        return;
      }
      try {
        await api('/api/transfers', payload, { 'Idempotency-Key': key });
      } catch (err) {
        setError(
          err instanceof ApiError && [400, 401, 403, 429].includes(err.status)
            ? err.message
            : 'Statut du virement à vérifier. Pour reprendre cette opération, gardez les mêmes informations et réessayez dans cet onglet.',
        );
        return;
      }
      try {
        await settleTransfer(sessionStorage, user.id, payload, key);
      } catch {
        /* keep the existing key */
      }
      setSuccess('Virement confirmé.');
      setAmount('');
      setRecipient('');
      setNote('');
      await refresh().catch(() => {
        setSuccess('Virement confirmé. Rechargez pour actualiser le solde.');
      });
    } finally {
      transferring.current = false;
      setBusy(false);
    }
  }

  async function logout(everywhere = false) {
    setError('');
    try {
      await api(everywhere ? '/api/auth/logout-all' : '/api/auth/logout', {});
    } catch {
      setError('La déconnexion n’a pas été confirmée. Rechargez la page ou réessayez.');
      return;
    }
    setUser(null);
    setData(null);
    csrfToken = '';
    setPage('overview');
  }

  async function changePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    const check = validatePasswordStrict(newPassword, {
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    setBusy(true);
    try {
      const result = await api('/api/auth/password', {
        currentPassword,
        newPassword,
        mfaCode: passwordMfa.trim() || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMfa('');
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de modifier le mot de passe.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!isAdmin || (page !== 'admin' && page !== 'security')) return;
    let active = true;
    const refreshAlerts = () =>
      void api('/api/admin/overview')
        .then((stats) => {
          if (active) setAdminStats(stats);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Supervision indisponible.');
        });
    refreshAlerts();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshAlerts();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [page, isAdmin]);

  useEffect(() => {
    if (page === 'folders') {
      api('/api/folders')
        .then((r) => setFolders(r.folders))
        .catch((e) => setError(e instanceof Error ? e.message : 'Chargement des dossiers impossible.'));
    }
  }, [page]);

  async function createFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError('');
    setSuccess('');
    const form = new FormData(formElement);
    try {
      await api('/api/folders', { name: form.get('name'), email: form.get('email') || undefined });
      setSuccess('Dossier créé.');
      formElement.reset();
      setFolders((await api('/api/folders')).folders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteFolder(folderId: string) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api(`/api/folders/${encodeURIComponent(folderId)}`, {}, undefined, 'DELETE');
      setSuccess('Dossier supprimé.');
      setFolders((await api('/api/folders')).folders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadDocument(folderId: string, file: File) {
    setError('');
    setSuccess('');
    if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
      setError('Format non autorisé : sélectionnez un fichier PDF, PNG ou JPEG.');
      return;
    }
    if (file.size < 8 || file.size > MAX_DOCUMENT_BYTES) {
      setError('La taille du fichier doit être comprise entre 8 octets et 1 Mo.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/folders/${encodeURIComponent(folderId)}/documents`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-CSRF-Token': csrfToken,
          'X-File-Name': encodeURIComponent(file.name),
          'X-File-Type': file.type,
        },
        body: file,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Envoi impossible.');
      setSuccess('Fichier ajouté au dossier.');
      setFolders((await api('/api/folders')).folders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteDocument(folderId: string, documentId: string) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api(
        `/api/folders/${encodeURIComponent(folderId)}/documents/${encodeURIComponent(documentId)}`,
        {},
        undefined,
        'DELETE',
      );
      setSuccess('Fichier supprimé du dossier.');
      setFolders((await api('/api/folders')).folders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  }

  const filteredTx =
    data?.transactions.filter((t) => {
      const matchesType = txFilter === 'ALL' || t.type === txFilter;
      const matchesQuery = `${t.counterparty} ${t.description || ''} ${t.reference}`
        .toLowerCase()
        .includes(query.toLowerCase());
      return matchesType && matchesQuery;
    }) || [];

  const nav: [string, string, string][] = [
    ['Vue d’ensemble', 'grid', 'overview'],
    ['Mes comptes', 'wallet', 'accounts'],
    ['Virements', 'send', 'transfer'],
    ['Transactions', 'clock', 'transactions'],
    ['Dossiers', 'folder', 'folders'],
    ['Sécurité', 'shield', 'security'],
  ];
  if (isAdmin) nav.push(['Administration', 'lock', 'admin']);

  if (loading) {
    return (
      <div className="loading">
        <BrandMark />
        <span>Préparation de votre espace sécurisé…</span>
      </div>
    );
  }

  if (notFoundRoute && !user) {
    return (
      <div className="not-found-shell">
        <section className="not-found-card">
          <BrandMark />
          <div className="eyebrow">ERREUR 404</div>
          <h1>Page introuvable</h1>
          <p>L’adresse demandée n’existe pas ou a été déplacée sur SecureBank Lab.</p>
          <button type="button" className="button primary" onClick={resetToHome}>
            Retour à l’accueil <Icon name="arrow" />
          </button>
        </section>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="public-shell">
        <header className="public-header">
          <div className="public-header-inner">
            <a className="brand" href="#top" onClick={resetToHome}>
              <BrandMark />
              <span>
                SecureBank <b>Lab</b>
              </span>
            </a>

            <nav className="public-nav" aria-label="Navigation principale">
              <a href="#services">Nos services</a>
              <a href="#security">Sécurité</a>
              <a href="#about">À propos</a>
            </nav>

            <div className="header-actions">
              <button type="button" className="button quiet" onClick={() => openAuth('login')}>
                Se connecter
              </button>
              <button type="button" className="button primary" onClick={() => openAuth('register')}>
                Devenir client <Icon name="arrow" />
              </button>
            </div>

            <button
              type="button"
              className="mobile-menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="mobile-public-drawer"
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} />
            </button>
          </div>

          {menuOpen && (
            <div id="mobile-public-drawer" className="mobile-drawer">
              <a href="#services" onClick={() => setMenuOpen(false)}>
                Nos services
              </a>
              <a href="#security" onClick={() => setMenuOpen(false)}>
                Sécurité
              </a>
              <a href="#about" onClick={() => setMenuOpen(false)}>
                À propos
              </a>
              <div className="mobile-drawer-actions">
                <button type="button" className="button outline full" onClick={() => openAuth('login')}>
                  Se connecter
                </button>
                <button type="button" className="button primary full" onClick={() => openAuth('register')}>
                  Devenir client <Icon name="arrow" />
                </button>
              </div>
            </div>
          )}
        </header>

        <main id="top">
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow-pill">
                <span className="dot" />
                <span>BANQUE NUMÉRIQUE · ENVIRONNEMENT DE DÉMONSTRATION</span>
              </div>
              <h1>
                Votre banque, simplement. <span>En toute sécurité.</span>
              </h1>
              <p>
                Gérez vos comptes, vos dossiers et vos virements depuis un espace moderne pensé autour de la clarté et
                d’une sécurité applicative stricte.
              </p>
              <div className="hero-actions">
                <button type="button" className="button primary big" onClick={() => openAuth('register')}>
                  Ouvrir mon espace <Icon name="arrow" />
                </button>
                <a className="text-link" href="#services">
                  Découvrir nos services <span aria-hidden="true">↓</span>
                </a>
              </div>

              <div className="trust">
                <span className="trust-icon">
                  <Icon name="shield" />
                </span>
                <span>
                  <b>Un espace de démonstration protégé</b>
                  <small>Opérations fictives sans valeur bancaire · Sessions HttpOnly & Argon2id</small>
                </span>
              </div>
            </div>

            <div className="hero-art">
              <div className="hero-stage">
                <div className="orbit orbit-one" aria-hidden="true" />
                <div className="orbit orbit-two" aria-hidden="true" />

                <div className="mini-card">
                  <div className="mini-top">
                    <BrandMark />
                    <span className="mini-chip" aria-hidden="true">
                      <Icon name="wifi" />
                    </span>
                  </div>
                  <div className="mini-chip-emv" aria-hidden="true" />
                  <small>COMPTE PRINCIPAL</small>
                  <strong>•••• 4821</strong>
                  <div className="mini-bottom">
                    <span>SecureBank Lab</span>
                    <span className="currency-badge">XAF</span>
                  </div>
                </div>

                <div className="float-note">
                  <span className="float-icon">
                    <Icon name="check" />
                  </span>
                  <span>
                    <b>Vos opérations, en clair</b>
                    <small>Suivi temps réel & journal immuable</small>
                  </span>
                </div>

                <div className="float-security">
                  <Icon name="lock" />
                  <span>Argon2id · TLS strict · CSRF</span>
                </div>
              </div>
              <div className="art-caption">
                La simplicité au quotidien avec <b>SecureBank Lab</b>
              </div>
            </div>
          </section>

          <section className="service-section" id="services">
            <div className="section-inner">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">PENSÉ POUR VOUS</div>
                  <h2>La banque du quotidien, sans détour.</h2>
                </div>
                <p>Retrouvez l’essentiel de vos comptes, virements et dossiers dans une interface claire et rapide.</p>
              </div>
              <div className="service-grid">
                {SERVICES.map((service) => (
                  <article className="service-card" key={service.id}>
                    <div className={`service-icon ${service.badgeClass}`}>
                      <Icon name={service.icon} />
                    </div>
                    <h3>{service.title}</h3>
                    <p>{service.summary}</p>
                    <button type="button" onClick={() => setSelectedService(service)}>
                      En savoir plus <Icon name="arrow" />
                    </button>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="security-band" id="security">
            <div className="security-symbol">
              <Icon name="shield" />
            </div>
            <div className="security-band-copy">
              <div className="eyebrow">LA SÉCURITÉ AU CŒUR DE L’EXPÉRIENCE</div>
              <h2>Vos données méritent une protection maximale.</h2>
              <p>
                Mots de passe complexes hachés avec Argon2id, sessions serveur dans PostgreSQL, contrôle d’accès strict
                et coffre-fort de dossiers validé par signature binaire.
              </p>
              <div className="security-badges-row">
                <span>Argon2id</span>
                <span>CSP Stricte</span>
                <span>Isolation RBAC</span>
                <span>Transactions SQL</span>
              </div>
            </div>
            <button type="button" className="button outline-light" onClick={() => openAuth('register')}>
              Créer mon espace <Icon name="arrow" />
            </button>
          </section>

          <section className="about-strip" id="about">
            <div className="about-badge">SECUREBANK LAB</div>
            <p>
              Plateforme éducative TechBros dédiée à l’expérience bancaire numérique moderne et à l’audit de sécurité
              applicative.
            </p>
            <button type="button" className="inline-action-link" onClick={() => setInfoModal('support')}>
              Assistance <Icon name="arrow" />
            </button>
          </section>
        </main>

        <footer className="public-footer">
          <div className="public-footer-inner">
            <a className="brand" href="#top">
              <BrandMark />
              <span>
                SecureBank <b>Lab</b>
              </span>
            </a>
            <span>© 2026 SecureBank Lab · Opérations fictives uniquement.</span>
            <div className="footer-links">
              <button type="button" onClick={() => setInfoModal('privacy')}>
                Confidentialité
              </button>
              <button type="button" onClick={() => setInfoModal('terms')}>
                Conditions
              </button>
              <button type="button" onClick={() => setInfoModal('support')}>
                Assistance
              </button>
            </div>
          </div>
        </footer>

        {mode && (
          <AuthModal
            mode={mode}
            busy={busy}
            error={error}
            success={success}
            firstName={firstName}
            lastName={lastName}
            email={email}
            password={password}
            onFirstNameChange={setFirstName}
            onLastNameChange={setLastName}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
            onSubmit={authSubmit}
            onSwitchMode={(next) => openAuth(next)}
            onClose={() => setMode(null)}
          />
        )}

        {selectedService && (
          <ServiceDetailModal
            service={selectedService}
            onClose={() => setSelectedService(null)}
            onOpenRegister={() => openAuth('register')}
            onOpenLogin={() => openAuth('login')}
          />
        )}

        {infoModal && <InfoModal kind={infoModal} onClose={() => setInfoModal(null)} />}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" onClick={() => setPage('overview')}>
          <BrandMark />
          <span>
            SecureBank <b>Lab</b>
          </span>
        </a>
        <div className="workspace-label">ESPACE CLIENT</div>
        <nav className="side-nav" aria-label="Navigation espace client">
          {nav.map(([label, icon, key]) => (
            <button
              type="button"
              key={key}
              className={page === key ? 'active' : ''}
              onClick={() => {
                setPage(key);
                setError('');
                setSuccess('');
              }}
            >
              <Icon name={icon} />
              <span>{label}</span>
              {key === 'transfer' && <span className="nav-shortcut">↗</span>}
            </button>
          ))}
        </nav>

        <div className="side-bottom">
          <div className="support-card">
            <div className="support-icon">
              <Icon name="help" />
            </div>
            <b>Besoin d’aide ?</b>
            <p>Consultez les règles de sécurité ou l’assistance du lab.</p>
            <button type="button" onClick={() => setInfoModal('support')}>
              Contacter l’assistance <Icon name="arrow" />
            </button>
          </div>

          <div className="sidebar-user">
            <div className="avatar">
              {user.firstName[0]}
              {user.lastName[0]}
            </div>
            <span>
              <b>
                {user.firstName} {user.lastName}
              </b>
              <small>{isAdmin ? 'Supervision' : 'Client SecureBank'}</small>
            </span>
            <button type="button" title="Déconnexion" aria-label="Déconnexion" onClick={() => void logout()}>
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      <main className="client-main">
        <header className="client-top">
          <span className="breadcrumb">
            Mon espace <b>/</b> {nav.find((x) => x[2] === page)?.[0]}
          </span>
          <div className="top-right">
            <span className="demo-pill">
              <i />
              <span>Espace de démonstration</span>
            </span>
            <div className="avatar small-avatar" title={`${user.firstName} ${user.lastName}`}>
              {user.firstName[0]}
              {user.lastName[0]}
            </div>
            <button
              type="button"
              className="mobile-logout-btn"
              title="Déconnexion"
              aria-label="Se déconnecter"
              onClick={() => void logout()}
            >
              <Icon name="logout" />
            </button>
          </div>
        </header>

        <div className="page-content">
          {success && (
            <div className="toast success" role="status">
              <Icon name="check" />
              <span>{success}</span>
              <button type="button" aria-label="Fermer la notification" onClick={() => setSuccess('')}>
                <Icon name="close" />
              </button>
            </div>
          )}
          {error && (
            <div className="toast failure" role="alert">
              <span>{error}</span>
              <button type="button" aria-label="Fermer l’erreur" onClick={() => setError('')}>
                <Icon name="close" />
              </button>
            </div>
          )}

          {page === 'admin' && isAdmin && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">SUPERVISION PRIVILÉGIÉE</div>
                  <h1>Vue administrative</h1>
                  <p>Indicateurs de sécurité et d’activité de la plateforme de démonstration.</p>
                </div>
                <span className="secure-tag">
                  <i /> Accès {user.role}
                </span>
              </div>
              <div className="admin-stats">
                {[
                  ['Utilisateurs', adminStats?.users],
                  ['Comptes', adminStats?.accounts],
                  ['Virements', adminStats?.transfers],
                  ['Alertes (24 h)', adminStats?.securityAlerts],
                ].map(([label, value]) => (
                  <section className="admin-stat" key={String(label)}>
                    <span>{label}</span>
                    <b>{value ?? '—'}</b>
                    <small>Mesure temps réel en base</small>
                  </section>
                ))}
              </div>
              <div className="demo-banner">
                <Icon name="shield" />
                <span>
                  <b>Actions administratives restreintes</b>
                  <br />
                  Les indicateurs sont consultatifs. Les rôles et droits sont vérifiés côté API ; aucune modification
                  directe de solde n’est autorisée.
                </span>
              </div>
            </>
          )}

          {page === 'overview' && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">VOTRE ESPACE PERSONNEL</div>
                  <h1>
                    Bonjour, {user.firstName} <span>✳</span>
                  </h1>
                  <p>Voici un aperçu en direct de vos comptes et de vos dernières opérations.</p>
                </div>
                <button type="button" className="button primary" onClick={() => setPage('transfer')}>
                  Nouveau virement <Icon name="arrow" />
                </button>
              </div>

              <div className="dashboard-grid">
                <section className="balance-card">
                  <div className="balance-head">
                    <span>Solde total</span>
                    <span className="balance-live">
                      <i /> Mis à jour
                    </span>
                  </div>
                  <div className="balance-value">{money(total, account?.currency || 'XAF')}</div>
                  <div className="balance-account">
                    {account?.accountType || 'Compte courant'} <span>·</span> {account?.maskedNumber || '—'}
                  </div>
                  <div className="balance-actions">
                    <button type="button" onClick={() => setPage('transfer')}>
                      <span>
                        <Icon name="send" />
                      </span>
                      Effectuer un virement
                    </button>
                    <button type="button" onClick={() => setPage('accounts')}>
                      <span>
                        <Icon name="wallet" />
                      </span>
                      Voir mon compte
                    </button>
                  </div>
                  <div className="balance-decoration" aria-hidden="true" />
                </section>

                <section className="quick-card">
                  <div className="card-title">
                    <h3>Accès rapide</h3>
                    <span className="subtle">Actions fréquentes</span>
                  </div>
                  <button type="button" className="quick-action" onClick={() => setPage('transfer')}>
                    <span className="quick-icon peach">
                      <Icon name="send" />
                    </span>
                    <span>
                      <b>Faire un virement</b>
                      <small>Vers un autre client</small>
                    </span>
                    <Icon name="arrow" />
                  </button>
                  <button type="button" className="quick-action" onClick={() => setPage('folders')}>
                    <span className="quick-icon lavender">
                      <Icon name="folder" />
                    </span>
                    <span>
                      <b>Mes dossiers</b>
                      <small>Documents protégés PDF/Images</small>
                    </span>
                    <Icon name="arrow" />
                  </button>
                  <button type="button" className="quick-action" onClick={() => setPage('security')}>
                    <span className="quick-icon mint">
                      <Icon name="shield" />
                    </span>
                    <span>
                      <b>Centre de sécurité</b>
                      <small>Mot de passe & sessions</small>
                    </span>
                    <Icon name="arrow" />
                  </button>
                </section>
              </div>

              <section className="transactions-card">
                <div className="card-title">
                  <div>
                    <h3>Opérations récentes</h3>
                    <span className="subtle">Les 5 derniers mouvements de votre compte</span>
                  </div>
                  <button type="button" className="inline-link" onClick={() => setPage('transactions')}>
                    Tout afficher <Icon name="arrow" />
                  </button>
                </div>
                <Transactions rows={data?.transactions.slice(0, 5) || []} />
              </section>
            </>
          )}

          {page === 'accounts' && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">VOS PRODUITS</div>
                  <h1>Mes comptes</h1>
                  <p>Consultez les informations et le solde de vos comptes fictifs.</p>
                </div>
              </div>
              {data?.accounts.map((a) => (
                <section className="account-detail" key={a.id}>
                  <div className="account-chip">
                    <BrandMark />
                  </div>
                  <span className="account-type">{a.accountType}</span>
                  <h2>{money(a.balance, a.currency)}</h2>
                  <p>Solde disponible · {a.currency}</p>
                  <div className="account-meta">
                    <span>Numéro de compte à partager</span>
                    <b>{a.accountNumber}</b>
                    <span>Statut</span>
                    <b>
                      <i className="status-dot" /> Actif
                    </b>
                  </div>
                  <button type="button" className="button primary" onClick={() => setPage('transfer')}>
                    Effectuer un virement <Icon name="arrow" />
                  </button>
                </section>
              ))}
              <div className="demo-banner">
                <Icon name="shield" />
                <span>
                  <b>Compte fictif de démonstration</b>
                  <br />
                  Les soldes affichés n’ont aucune valeur monétaire réelle.
                </span>
              </div>
            </>
          )}

          {page === 'transfer' && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">OPÉRATION ENTRE CLIENTS</div>
                  <h1>Effectuer un virement</h1>
                  <p>Envoyez des fonds fictifs à un autre client SecureBank Lab.</p>
                </div>
              </div>
              <div className="transfer-layout">
                <form className="transfer-card" onSubmit={transferSubmit}>
                  <div className="transfer-block">
                    <div className="transfer-label">
                      <span className="step-number">01</span>
                      <span>
                        <b>Compte à débiter</b>
                        <small>Choisissez le compte source</small>
                      </span>
                    </div>
                    <label className="select-wrap">
                      <select required defaultValue={account?.id}>
                        <option value={account?.id}>
                          {account?.accountType} · {account?.maskedNumber} ·{' '}
                          {money(account?.balance || 0, account?.currency)}
                        </option>
                      </select>
                      <span aria-hidden="true">⌄</span>
                    </label>
                  </div>

                  <div className="transfer-block">
                    <div className="transfer-label">
                      <span className="step-number">02</span>
                      <span>
                        <b>Bénéficiaire</b>
                        <small>Numéro de compte du client</small>
                      </span>
                    </div>
                    <label className="field-label">
                      <span>Numéro de compte</span>
                      <input
                        value={recipient}
                        onChange={(e) => setRecipient(e.target.value)}
                        placeholder="Ex. 7A4F…"
                        required
                        minLength={4}
                        maxLength={40}
                      />
                    </label>
                    <div className="field-hint">Saisissez le numéro de compte partagé par le bénéficiaire.</div>
                  </div>

                  <div className="transfer-block">
                    <div className="transfer-label">
                      <span className="step-number">03</span>
                      <span>
                        <b>Montant et motif</b>
                        <small>Indiquez les détails du transfert</small>
                      </span>
                    </div>
                    <label className="field-label">
                      <span>Montant</span>
                      <div className="input-with-action">
                        <input
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="0"
                          min="1"
                          max="1000000000"
                          step="1"
                          required
                        />
                        <span className="currency-input">XAF</span>
                      </div>
                    </label>
                    <label className="field-label note-label">
                      <span>
                        Motif <span className="optional">Facultatif</span>
                      </span>
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Ex. Partage de frais"
                        maxLength={140}
                      />
                    </label>
                  </div>

                  <div className="transfer-summary">
                    <span>Montant du virement</span>
                    <b>{money(Number(amount) || 0, account?.currency || 'XAF')}</b>
                  </div>
                  <button className="button primary full" disabled={busy || !account}>
                    {busy ? 'Traitement sécurisé…' : 'Confirmer le virement'} <Icon name="arrow" />
                  </button>
                  <div className="secure-caption">
                    <Icon name="shield" /> Virement fictif · Isolation sérialisable & idempotence
                  </div>
                </form>

                <aside className="transfer-aside">
                  <div className="aside-art">
                    <div className="aside-orbit" aria-hidden="true" />
                    <div className="aside-coin" aria-hidden="true">
                      ↗
                    </div>
                    <h3>
                      Un transfert,
                      <br />
                      en toute clarté.
                    </h3>
                    <p>Vérifiez le numéro de compte du bénéficiaire avant de confirmer votre opération.</p>
                  </div>
                  <div className="aside-note">
                    <b>À savoir</b>
                    <p>
                      Chaque transfert est enregistré dans l’historique des deux clients et dans le journal comptable
                      immuable de démonstration.
                    </p>
                  </div>
                </aside>
              </div>
            </>
          )}

          {page === 'transactions' && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">ACTIVITÉ DU COMPTE</div>
                  <h1>Mes transactions</h1>
                  <p>Consultez et filtrez les opérations reçues et envoyées.</p>
                </div>
              </div>
              <section className="transactions-card full-transactions">
                <div className="card-title tx-toolbar">
                  <div>
                    <h3>Historique</h3>
                    <span className="subtle">
                      {filteredTx.length} opération{filteredTx.length === 1 ? '' : 's'} affichée
                      {filteredTx.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="tx-controls">
                    <div className="tx-filters" role="group" aria-label="Filtrer les opérations">
                      {[
                        ['ALL', 'Toutes'],
                        ['RECEIVED', 'Reçues'],
                        ['SENT', 'Envoyées'],
                      ].map(([value, label]) => (
                        <button
                          type="button"
                          key={value}
                          className={txFilter === value ? 'filter-pill active' : 'filter-pill'}
                          onClick={() => setTxFilter(value as 'ALL' | 'RECEIVED' | 'SENT')}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="search-box">
                      <span aria-hidden="true">⌕</span>
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Rechercher nom, motif, réf…"
                        aria-label="Rechercher une opération"
                      />
                    </div>
                  </div>
                </div>
                <Transactions rows={filteredTx} />
              </section>
            </>
          )}

          {page === 'folders' && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">ESPACE PRIVÉ CHIFFRÉ EN TRANSIT</div>
                  <h1>Dossiers des personnes</h1>
                  <p>Organisez des dossiers fictifs et des justificatifs validés par signature binaire.</p>
                </div>
              </div>
              <div className="demo-banner">
                <Icon name="shield" />
                <span>
                  <b>Sécurité renforcée des dossiers · Données fictives uniquement</b>
                  <br />
                  Ne stockez pas de vrais papiers d’identité. Vérification du format réel (PDF, PNG, JPEG jusqu’à 1 Mo
                  par fichier ; 20 fichiers par dossier ; quota total 25 Mo), téléchargements isolés en sandbox.
                </span>
              </div>

              <div className="folders-layout">
                <form className="folder-create" onSubmit={createFolder}>
                  <h3>Créer un dossier</h3>
                  <label className="field-label">
                    <span>Nom de la personne</span>
                    <input
                      name="name"
                      required
                      minLength={2}
                      maxLength={80}
                      placeholder="Ex. Personne de démonstration"
                    />
                  </label>
                  <label className="field-label">
                    <span>
                      E-mail <span className="optional">Facultatif</span>
                    </span>
                    <input name="email" type="email" maxLength={254} placeholder="demo@example.test" />
                  </label>
                  <button className="button primary full" disabled={busy}>
                    {busy ? 'Enregistrement…' : 'Créer le dossier'} <Icon name="arrow" />
                  </button>
                </form>

                <div className="folder-grid">
                  {folders.length === 0 ? (
                    <section className="transactions-card empty-folder">
                      <b>Aucun dossier pour le moment</b>
                      <p>Créez un dossier fictif pour commencer à classer vos pièces de démonstration.</p>
                    </section>
                  ) : (
                    folders.map((folder) => (
                      <section className="person-folder" key={folder.id}>
                        <div className="folder-heading">
                          <span className="folder-icon">
                            <Icon name="folder" />
                          </span>
                          <div className="folder-title-wrap">
                            <h3>{folder.name}</h3>
                            <p>
                              {folder.email || 'Sans e-mail'} · {folder.documents.length} fichier
                              {folder.documents.length === 1 ? '' : 's'}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="icon-danger-btn"
                            title="Supprimer ce dossier"
                            aria-label={`Supprimer le dossier ${folder.name}`}
                            disabled={busy}
                            onClick={() => void deleteFolder(folder.id)}
                          >
                            <Icon name="trash" />
                          </button>
                        </div>

                        <div className="folder-files">
                          {folder.documents.length === 0 ? (
                            <div className="folder-empty-files">Aucun document dans ce dossier.</div>
                          ) : (
                            folder.documents.map((doc) => (
                              <div className="folder-file-row" key={doc.id}>
                                <a
                                  href={`/api/folders/${encodeURIComponent(folder.id)}/documents/${encodeURIComponent(doc.id)}`}
                                >
                                  <span>{doc.fileName}</span>
                                  <small>{Math.max(1, Math.round(doc.size / 1024))} Ko</small>
                                </a>
                                <button
                                  type="button"
                                  className="file-delete-btn"
                                  title="Supprimer le fichier"
                                  aria-label={`Supprimer ${doc.fileName}`}
                                  disabled={busy}
                                  onClick={() => void deleteDocument(folder.id, doc.id)}
                                >
                                  <Icon name="trash" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        <label className="button outline upload-button full">
                          <span>Ajouter un fichier (PDF/PNG/JPG)</span>
                          <input
                            type="file"
                            accept="application/pdf,image/png,image/jpeg"
                            disabled={busy}
                            onChange={(e) => {
                              const file = e.currentTarget.files?.[0];
                              if (file) void uploadDocument(folder.id, file);
                              e.currentTarget.value = '';
                            }}
                          />
                        </label>
                      </section>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {page === 'security' && (
            <>
              <div className="welcome-row">
                <div>
                  <div className="eyebrow">PROTECTION DE VOTRE ESPACE</div>
                  <h1>Centre de sécurité</h1>
                  <p>Gérez votre mot de passe, vos sessions actives et les protections du compte.</p>
                </div>
              </div>

              <div className="security-layout">
                <section className="security-panel">
                  <div className="security-large">
                    <Icon name="shield" />
                  </div>
                  <div>
                    <span className="secure-tag">
                      <i /> Session active protégée
                    </span>
                    <h2>Un espace conçu avec la sécurité en tête.</h2>
                    <p>
                      Authentification Argon2id, sessions serveur en base PostgreSQL, cookies HttpOnly/SameSite, jeton
                      CSRF sur chaque écriture et vérification d’intégrité des dossiers.
                    </p>
                    <div className="security-facts">
                      <span>
                        <b>Connexion</b>
                        <small>{user.email}</small>
                      </span>
                      <span>
                        <b>Rôle</b>
                        <small>{user.role === 'CUSTOMER' ? 'Client' : `Accès privilégié (${user.role})`}</small>
                      </span>
                      <span>
                        <b>Confidentialité</b>
                        <small>Aucun secret exposé</small>
                      </span>
                    </div>
                    <div className="security-actions-row">
                      <button type="button" className="button outline" onClick={() => void logout(true)}>
                        Déconnecter toutes mes sessions
                      </button>
                    </div>
                  </div>
                </section>

                <form className="password-change-card" onSubmit={changePasswordSubmit}>
                  <div className="eyebrow">MOT DE PASSE FORT</div>
                  <h3>Mettre à jour votre mot de passe</h3>
                  <p>
                    Minimum 8 caractères, incluant des lettres, au moins un chiffre et au moins un caractère spécial.
                    Toutes vos autres sessions seront révoquées.
                  </p>

                  <PasswordField
                    label="Mot de passe actuel"
                    name="currentPassword"
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    autoComplete="current-password"
                    placeholder="Saisissez votre mot de passe actuel"
                  />

                  <PasswordField
                    label="Nouveau mot de passe"
                    name="newPassword"
                    value={newPassword}
                    onChange={setNewPassword}
                    autoComplete="new-password"
                    context={{ email: user.email, firstName: user.firstName, lastName: user.lastName }}
                    showRules
                    placeholder="Ex. Kmer#2026"
                  />

                  <PasswordField
                    label="Confirmer le nouveau mot de passe"
                    name="confirmPassword"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    autoComplete="new-password"
                    placeholder="Répétez le nouveau mot de passe"
                  />

                  {isAdmin && (
                    <label className="field-label">
                      <span>Code MFA actuel (6 chiffres)</span>
                      <input
                        value={passwordMfa}
                        onChange={(e) => setPasswordMfa(e.target.value)}
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        required
                        placeholder="Code TOTP requis pour compte privilégié"
                      />
                    </label>
                  )}

                  <button className="button primary full" disabled={busy}>
                    {busy ? 'Mise à jour…' : 'Changer mon mot de passe'} <Icon name="arrow" />
                  </button>
                </form>
              </div>

              {isAdmin && adminStats && (
                <div className="demo-banner">
                  <Icon name="shield" />
                  <span>
                    <b>Alertes de connexion (24 h) :</b> {adminStats.securityAlerts} événement(s) détecté(s).
                  </span>
                </div>
              )}

              <div className="demo-banner">
                <Icon name="shield" />
                <span>
                  <b>Important</b>
                  <br />
                  Cette plateforme ne gère aucune donnée bancaire réelle. N’utilisez pas un mot de passe déjà utilisé
                  ailleurs.
                </span>
              </div>
            </>
          )}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Navigation mobile">
        {nav.map(([label, icon, key]) => (
          <button
            type="button"
            key={key}
            className={page === key ? 'active' : ''}
            onClick={() => {
              setPage(key);
              setError('');
              setSuccess('');
            }}
          >
            <Icon name={icon} />
            <span>{label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      {infoModal && <InfoModal kind={infoModal} onClose={() => setInfoModal(null)} />}
    </div>
  );
}

function Transactions({ rows }: { rows: Transaction[] }) {
  return (
    <div className="transaction-list">
      {rows.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="clock" />
          </span>
          <b>Aucune opération à afficher</b>
          <p>Vos virements effectués ou reçus apparaîtront ici.</p>
        </div>
      ) : (
        rows.map((t) => (
          <div className="transaction-row" key={t.id}>
            <div className={`transaction-symbol ${t.type === 'RECEIVED' ? 'received' : ''}`}>
              <Icon name={t.type === 'RECEIVED' ? 'arrow' : 'send'} />
            </div>
            <div className="transaction-who">
              <b>{t.counterparty}</b>
              <small>
                {t.description || (t.type === 'SENT' ? 'Virement envoyé' : 'Virement reçu')} <span>·</span>{' '}
                {formatDate(t.createdAt)}
              </small>
            </div>
            <div className="transaction-reference">{t.reference}</div>
            <div className={`transaction-amount ${t.type === 'RECEIVED' ? 'positive' : ''}`}>
              {t.type === 'RECEIVED' ? '+' : '−'}
              {money(t.amount, t.currency)}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
