import Link from "next/link";

import { BrandMark } from "./brand-mark";

type CurrentPage = "companies" | "resume" | "targets";

function navClass(active: boolean): string {
  return active
    ? "rounded-full bg-white/[0.08] px-3 py-1.5 font-medium text-white/85"
    : "px-3 py-1.5 transition hover:text-white/70";
}

export function AppHeader({
  email,
  current = "companies",
}: {
  email: string | null;
  current?: CurrentPage;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#06040d]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/companies" className="flex items-center gap-3">
          <BrandMark size="sm" />
          <span className="text-sm font-semibold tracking-tight text-white">
            Resume Tailor
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="ml-4 hidden items-center gap-1 text-xs text-white/40 md:flex"
        >
          <Link href="/companies" className={navClass(current === "companies")}>
            Companies
          </Link>
          <Link href="/resume" className={navClass(current === "resume")}>
            Resume
          </Link>
          <Link href="/targets" className={navClass(current === "targets")}>
            Targets <span className="ml-1 text-[9px] text-white/25">Phase 3</span>
          </Link>
          <span className="px-3 py-1.5">
            Prep <span className="ml-1 text-[9px] text-white/25">Phase 4</span>
          </span>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {email ? (
            <span className="hidden max-w-[220px] truncate text-xs text-white/35 lg:block">
              {email}
            </span>
          ) : null}
          <a
            href="/logout"
            className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-medium text-white/60 transition hover:border-white/25 hover:text-white"
          >
            Sign out
          </a>
        </div>
      </div>
    </header>
  );
}
