import { Mail, MapPin } from 'lucide-react';
import { ContactForm } from '@/components/public/ContactForm';

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#F15B43]">
          Contact & Démonstration
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#20232B] sm:text-4xl">
          Échanger avec l&apos;équipe SecureBank Lab
        </h1>
        <p className="mt-4 text-base text-[#667085]">
          Les coordonnées ci-dessous sont exclusivement destinées à l&apos;environnement de
          démonstration TechBros.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#DCDCE5] bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-[#20232B]">
              Coordonnées de démonstration
            </h2>
            <ul className="mt-4 space-y-4 text-sm text-[#667085]">
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#F15B43]" />
                <div>
                  <p className="font-medium text-[#20232B]">Support démonstration</p>
                  <p>support-demo@securebank-lab.local</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F15B43]" />
                <div>
                  <p className="font-medium text-[#20232B]">Projet TechBros</p>
                  <p>Laboratoire Développement & Cybersécurité</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#DCDCE5] bg-white p-6 text-sm text-[#667085] shadow-sm">
            <p className="font-semibold text-[#20232B]">Protection anti-spam active</p>
            <p className="mt-1.5 leading-relaxed">
              Ce formulaire applique une validation Zod côté serveur, une limitation du débit
              par IP et un champ leurre anti-automatisation. Ne transmettez jamais de
              véritable donnée bancaire ou de mot de passe.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
