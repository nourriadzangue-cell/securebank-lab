export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-[#F5F5F5]">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-[#DCDCE5] p-8 text-center">
        <div className="w-12 h-12 bg-[#F15B43]/10 text-[#F15B43] rounded-xl flex items-center justify-center mx-auto mb-4 font-bold text-xl">
          SB
        </div>
        <h1 className="text-2xl font-bold text-[#20232B] mb-2">SecureBank Lab</h1>
        <p className="text-[#667085] text-sm mb-6">
          Plateforme bancaire numérique sécurisée — Environnement de démonstration et d'audit TechBros.
        </p>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Système initialisé — Phase 01 OK
        </div>
      </div>
    </main>
  );
}
