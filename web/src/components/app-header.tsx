import Link from "next/link";

import { BrandMark } from "./brand-mark";

function IconCompanies({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function IconResume({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M6.5 3.5h7.2l4.3 4.3v12.7a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M13.5 3.8V8h4.2" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8.5 12h7M8.5 15.2h7M8.5 18.4h4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconTargets({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="4.7" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconLiveJd({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 8V5.5a1.5 1.5 0 0 1 1.5-1.5H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="m12 8.2 1.15 2.65L15.8 12l-2.65 1.15L12 15.8l-1.15-2.65L8.2 12l2.65-1.15L12 8.2Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSignOut({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M14.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h7a1.5 1.5 0 0 0 1.5-1.5v-2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 12h10M17 8.5 20.5 12 17 15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV_ITEMS = [
  { key: "companies", href: "/companies", label: "Companies", icon: IconCompanies },
  { key: "resume", href: "/resume", label: "Master resume", icon: IconResume },
  { key: "targets", href: "/targets", label: "Targets", icon: IconTargets },
  { key: "jd", href: "/jd", label: "Live JD", icon: IconLiveJd },
] as const;

export type CurrentPage = (typeof NAV_ITEMS)[number]["key"];

export function AppHeader({
  email,
  current = "companies",
}: {
  email: string | null;
  current?: CurrentPage;
}) {
  return (
    <header className="app-header sticky top-0 z-50 w-full px-3 pt-3 sm:px-5">
      <div className="app-nav mx-auto flex h-14 w-full items-center gap-1.5 rounded-2xl border border-white/[0.09] bg-[#0b0716]/65 px-2 shadow-[0_20px_60px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-2xl sm:gap-2 sm:px-2.5">
        <Link
          href="/companies"
          aria-label="Resume Tailor — go to the dashboard"
          title="Go to dashboard"
          className="brand group flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 outline-none transition focus-visible:ring-2 focus-visible:ring-violet-300/50"
        >
          <span className="transition duration-300 group-hover:scale-105 group-active:scale-95">
            <BrandMark size="sm" />
          </span>
          <span className="brand-wordmark hidden min-w-0 flex-col leading-none sm:flex">
            <span className="brand-wordmark__title truncate text-[14px] font-semibold tracking-[-0.025em] text-white">
              Resume <span className="text-gradient">Tailor</span>
            </span>
            <span className="brand-wordmark__sub mt-1 text-[8px] font-medium uppercase tracking-[0.24em] text-white/30">
              Placement OS
            </span>
          </span>
        </Link>

        <span className="mx-0.5 hidden h-7 w-px bg-gradient-to-b from-transparent via-white/15 to-transparent sm:block" />

        <nav aria-label="Primary" className="flex items-center gap-0.5 sm:gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = current === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                title={item.label}
                className={`nav-icon group relative flex h-10 w-10 items-center justify-center rounded-xl outline-none transition duration-200 focus-visible:ring-2 focus-visible:ring-violet-300/50 ${
                  active
                    ? "nav-icon--active text-white"
                    : "text-white/40 hover:text-white/85"
                }`}
              >
                <span className="nav-icon__glyph transition duration-200 group-hover:scale-125 group-focus-visible:scale-125">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="nav-tooltip" role="tooltip">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          {email ? (
            <span className="hidden max-w-[200px] truncate text-[11px] text-white/30 lg:block">
              {email}
            </span>
          ) : null}
          <a
            href="/logout"
            className="signout-button inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-2.5 py-2 text-[11px] font-semibold text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.12)] outline-none transition hover:border-rose-300/50 hover:bg-rose-500/20 hover:text-white focus-visible:ring-2 focus-visible:ring-rose-300/50 sm:px-3.5"
          >
            <IconSignOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </a>
        </div>
      </div>
    </header>
  );
}
