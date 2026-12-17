import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { PublicHeader } from '@/components/public/PublicHeader';
import { PublicFooter } from '@/components/public/PublicFooter';

export default function RegisterPlaceholderPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F5] text-[#20232B]">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border border-[#DCDCE5] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FDEEEB] text-[#F15B43]">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#20232B]">Devenir client</h1>
          <p className="mt-2 text-sm text-[#667085]">
            Le formulaire d&apos;inscription sécurisé et la création automatique du compte
            bancaire fictif seront activés à la Phase 04.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/login"
              className="rounded-xl bg-[#F15B43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E04B33]"
            >
              Aller à la connexion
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
