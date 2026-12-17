'use client';

import { FormEvent, useState } from 'react';
import { CheckCircle2, AlertCircle, Send } from 'lucide-react';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Anti-spam honeypot
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website,
        }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const errorMsg =
          payload?.error?.message ||
          'Impossible d\'envoyer votre message pour le moment. Vérifiez vos champs.';
        setStatus({ type: 'error', text: errorMsg });
        return;
      }

      setStatus({
        type: 'success',
        text:
          payload?.message ||
          'Votre demande de démonstration a bien été enregistrée.',
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setWebsite('');
    } catch {
      setStatus({
        type: 'error',
        text: 'Le serveur API est temporairement inaccessible. Vérifiez que le backend est démarré.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#DCDCE5] bg-white p-6 shadow-sm sm:p-8"
      noValidate={false}
    >
      <h2 className="text-xl font-bold text-[#20232B]">Envoyer un message</h2>
      <p className="mt-1 text-sm text-[#667085]">
        Formulaire validé côté serveur et protégé contre le spam.
      </p>

      {/* Honeypot anti-spam caché aux utilisateurs légitimes */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Site web</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="contact-name"
              className="mb-1.5 block text-sm font-medium text-[#20232B]"
            >
              Nom complet
            </label>
            <input
              id="contact-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Camille Martin"
              className="w-full rounded-xl border border-[#DCDCE5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#20232B] placeholder:text-[#98A2B3] focus:border-[#F15B43] focus:outline-none focus:ring-2 focus:ring-[#F15B43]/20"
            />
          </div>
          <div>
            <label
              htmlFor="contact-email"
              className="mb-1.5 block text-sm font-medium text-[#20232B]"
            >
              Adresse e-mail
            </label>
            <input
              id="contact-email"
              type="email"
              required
              maxLength={150}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.org"
              className="w-full rounded-xl border border-[#DCDCE5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#20232B] placeholder:text-[#98A2B3] focus:border-[#F15B43] focus:outline-none focus:ring-2 focus:ring-[#F15B43]/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="contact-subject"
            className="mb-1.5 block text-sm font-medium text-[#20232B]"
          >
            Objet
          </label>
          <input
            id="contact-subject"
            type="text"
            required
            minLength={3}
            maxLength={120}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Question sur l'architecture ou la démonstration"
            className="w-full rounded-xl border border-[#DCDCE5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#20232B] placeholder:text-[#98A2B3] focus:border-[#F15B43] focus:outline-none focus:ring-2 focus:ring-[#F15B43]/20"
          />
        </div>

        <div>
          <label
            htmlFor="contact-message"
            className="mb-1.5 block text-sm font-medium text-[#20232B]"
          >
            Message
          </label>
          <textarea
            id="contact-message"
            required
            minLength={10}
            maxLength={1500}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Décrivez votre besoin ou votre question..."
            className="w-full rounded-xl border border-[#DCDCE5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#20232B] placeholder:text-[#98A2B3] focus:border-[#F15B43] focus:outline-none focus:ring-2 focus:ring-[#F15B43]/20"
          />
        </div>

        {status && (
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
              status.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{status.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F15B43] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#E04B33] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          <Send className="h-4 w-4" />
          {submitting ? 'Envoi en cours...' : 'Envoyer le message'}
        </button>
      </div>
    </form>
  );
}
