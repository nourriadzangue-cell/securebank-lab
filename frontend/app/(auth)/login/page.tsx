import Link from 'next/link';
import { Lock } from 'lucide-react';
import { PublicHeader } from '@/components/public/PublicHeader';
import { PublicFooter } from '@/components/public/PublicFooter';

export default function LoginPlaceholderPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F5] text-[#20232B]">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border border-[#DCDCE5] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#20232B]">Connexion</h1>
          <p className="mt-2 text-sm text-[#667085]">
            Le module complet d&apos;authentification (Argon2id et sessions HttpOnly) sera
            activé à la Phase 04.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/register"
              className="rounded-xl bg-[#F15B43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E04B33]"
            >
              Devenir client (aperçu)
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-[#DCDCE5] px-5 py-2.5 text-sm font-semibold text-[#20232B] hover:bg-[#F5F5F5]"
            >
              Retour à l&apos;accueil
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
