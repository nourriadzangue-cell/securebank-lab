import Link from 'next/link';

interface LogoProps {
  variant?: 'dark' | 'light';
  href?: string;
}

export function Logo({ variant = 'dark', href = '/' }: LogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#20232B]';
  const subColor = variant === 'light' ? 'text-[#98A2B3]' : 'text-[#667085]';

  return (
    <Link
      href={href}
      className="inline-flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F15B43] rounded-lg"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20232B] shadow-sm transition-transform duration-200 group-hover:scale-[1.03]">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 2.5L4 6V11.8C4 16.95 7.41 21.68 12 23C16.59 21.68 20 16.95 20 11.8V6L12 2.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 12.2L10.9 14.6L15.8 9.6"
            stroke="#F15B43"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span className={`text-base font-bold tracking-tight ${textColor}`}>
          SecureBank <span className="text-[#F15B43]">Lab</span>
        </span>
        <span className={`text-[11px] font-medium tracking-wide ${subColor}`}>
          Banque Numérique
        </span>
      </span>
    </Link>
  );
}
