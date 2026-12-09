"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { SessionUser } from "@/lib/types";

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

function IconTailor({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="m12 3.5 1.45 3.2 3.2 1.45-3.2 1.45L12 12.8l-1.45-3.2-3.2-1.45 3.2-1.45L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="m18.2 12.7.95 2.1 2.1.95-2.1.95-.95 2.1-.95-2.1-2.1-.95 2.1-.95.95-2.1ZM5.8 13.6l.75 1.65 1.65.75-1.65.75-.75 1.65-.75-1.65-1.65-.75 1.65-.75.75-1.65Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconPrep({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M7.5 4.5h9A1.5 1.5 0 0 1 18 6v13.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5V6a1.5 1.5 0 0 1 1.5-1.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M9 4.5V3.8c0-.72.58-1.3 1.3-1.3h3.4c.72 0 1.3.58 1.3 1.3v.7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="m9 9 1.2 1.2L12.5 8m-3.5 6.5 1.2 1.2 2.3-2.2M14 10h1.5M14 15h1.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconTracker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="4" y="5.5" width="16" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 3.5v4M16 3.5v4M4 10h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="m8 14.5 1.4 1.4L12 13.3M13.5 15h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconHelp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M9.6 9.2a2.5 2.5 0 1 1 3.6 2.25c-.75.4-1.2.88-1.2 1.7v.35"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="16.8" r="1" fill="currentColor" />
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
  { key: "resumes", href: "/resumes", label: "Saved", icon: IconResume },
  { key: "targets", href: "/targets", label: "Targets", icon: IconTargets },
  { key: "prep", href: "/prep", label: "Prep", icon: IconPrep },
  { key: "jd", href: "/jd", label: "Live JD", icon: IconLiveJd },
  { key: "tailor", href: "/tailor", label: "Tailor", icon: IconTailor },
  { key: "tracker", href: "/tracker", label: "Tracker", icon: IconTracker },
  { key: "help", href: "/help", label: "Help", icon: IconHelp },
] as const;

export type CurrentPage = (typeof NAV_ITEMS)[number]["key"];

type NavItem = (typeof NAV_ITEMS)[number];

type FollowState = {
  left: number;
  width: number;
  visible: boolean;
};

const HIDDEN_FOLLOW: FollowState = { left: 3, width: 48, visible: false };

// The floating pill may spill slightly past the nav's content edge so the
// first and last tabs can still get a centred pill instead of a clamped one.
const EDGE_OVERFLOW = 6;

// Transient docks that appear when the cursor reaches a viewport edge. They
// are generated from NAV_ITEMS, so any tab added later shows up in all docks.
const EDGE_DOCKS = [
  { edge: "left", label: "Left edge quick navigation", tooltipSide: "right" },
  { edge: "right", label: "Right edge quick navigation", tooltipSide: "left" },
  { edge: "bottom", label: "Bottom edge quick navigation", tooltipSide: "above" },
] as const;

type DockEdge = (typeof EDGE_DOCKS)[number]["edge"];
type TooltipSide = "below" | "right" | "left" | "above";

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

function NavTab({
  item,
  active,
  tooltipSide = "below",
  linkRef,
  onFocus,
  onBlur,
}: {
  item: NavItem;
  active: boolean;
  tooltipSide?: TooltipSide;
  linkRef?: (node: HTMLAnchorElement | null) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      title={item.label}
      data-nav-key={item.key}
      ref={linkRef}
      onFocus={onFocus}
      onBlur={onBlur}
      className={`nav-icon group relative z-10 flex h-9 w-9 items-center justify-center rounded-xl outline-none transition duration-200 focus-visible:ring-2 focus-visible:ring-violet-300/50 sm:h-10 sm:w-10 ${
        active
          ? "nav-icon--active text-white"
          : "text-white/40 hover:text-white/85"
      }`}
    >
      <span className="nav-icon__glyph transition duration-200 group-hover:scale-125 group-focus-visible:scale-125">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      {active ? (
        <span aria-hidden="true" className="nav-status">
          <span className="nav-status__dot" />
        </span>
      ) : null}
      <span
        className={`nav-tooltip ${
          tooltipSide === "below" ? "" : `nav-tooltip--${tooltipSide}`
        }`}
        role="tooltip"
      >
        <span className="nav-tooltip__text">{item.label}</span>
      </span>
    </Link>
  );
}

function accountInitials(user: SessionUser): string {
  const source = user.display_name.trim() || user.handle;
  const parts = source.split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "");
}

export function AppHeader({
  user,
  current,
}: {
  user: SessionUser | null;
  current?: CurrentPage;
}) {
  const headerRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const dockRefs = useRef<Record<DockEdge, HTMLDivElement | null>>({
    left: null,
    right: null,
    bottom: null,
  });
  const dockStateRef = useRef<DockEdge | null>(null);
  const [follow, setFollow] = useState<FollowState>(HIDDEN_FOLLOW);
  const [dock, setDock] = useState<DockEdge | null>(null);

  function followTab(key: string) {
    const nav = navRef.current;
    const link = linkRefs.current[key];
    if (!nav || !link) return;
    const width = Math.min(link.offsetWidth + 10, nav.clientWidth - 6);
    const left = clamp(
      link.offsetLeft - (width - link.offsetWidth) / 2,
      -EDGE_OVERFLOW,
      nav.clientWidth - width + EDGE_OVERFLOW,
    );
    setFollow({ left, width, visible: true });
  }

  function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    const nav = navRef.current;
    if (!nav) return;

    const target = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      "[data-nav-key]",
    );
    const width = Math.min(
      (target?.offsetWidth ?? 38) + 10,
      nav.clientWidth - 6,
    );
    const rect = nav.getBoundingClientRect();
    const rawLeft = event.clientX - rect.left - width / 2;
    const left = clamp(
      rawLeft,
      -EDGE_OVERFLOW,
      nav.clientWidth - width + EDGE_OVERFLOW,
    );
    setFollow({ left, width, visible: true });
  }

  function hideFollow() {
    setFollow((previous) => ({ ...previous, visible: false }));
  }

  useEffect(() => {
    // Edge hot zones are intentionally tight; the right one is a little wider
    // so a classic OS scrollbar does not eat the whole trigger area.
    const LEFT_ZONE = 20;
    const RIGHT_ZONE = 34;
    const BOTTOM_ZONE = 24;

    function updateDock(edge: DockEdge | null) {
      if (dockStateRef.current === edge) return;
      dockStateRef.current = edge;
      setDock(edge);
    }

    function insidePanel(edge: DockEdge, x: number, y: number) {
      const panel = dockRefs.current[edge];
      if (!panel) return false;
      const rect = panel.getBoundingClientRect();
      return (
        x >= rect.left - 8 &&
        x <= rect.right + 8 &&
        y >= rect.top - 8 &&
        y <= rect.bottom + 8
      );
    }

    function handleMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const x = event.clientX;
      const y = event.clientY;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const open = dockStateRef.current;
      if (open) {
        const inZone =
          (open === "left" && x <= LEFT_ZONE) ||
          (open === "right" && x >= vw - RIGHT_ZONE) ||
          (open === "bottom" && y >= vh - BOTTOM_ZONE);
        if (insidePanel(open, x, y) || inZone) return;
        updateDock(null);
      }

      const headerBottom =
        headerRef.current?.getBoundingClientRect().bottom ?? 84;
      const belowHeader = y > headerBottom + 6;

      // Bottom wins at the corners so the bar reads as deliberate.
      if (y >= vh - BOTTOM_ZONE) {
        updateDock("bottom");
        return;
      }
      if (belowHeader && x <= LEFT_ZONE) {
        updateDock("left");
        return;
      }
      if (belowHeader && x >= vw - RIGHT_ZONE) {
        updateDock("right");
      }
    }

    function handleWindowOut(event: MouseEvent) {
      if (!event.relatedTarget) updateDock(null);
    }

    function handleBlur() {
      updateDock(null);
    }

    document.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("mouseout", handleWindowOut);
    window.addEventListener("blur", handleBlur);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      window.removeEventListener("mouseout", handleWindowOut);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  return (
    <>
      <header
        ref={headerRef}
        className={`app-header sticky top-0 z-50 w-full px-3 pt-3 sm:px-5 ${
          dock ? "app-header--docked" : ""
        }`}
      >
        <div className="app-nav mx-auto flex h-14 w-full items-center gap-1.5 rounded-2xl border border-white/[0.09] bg-[#0b0716]/65 px-2 shadow-[0_20px_60px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-2xl sm:gap-2 sm:px-2.5">
          <Link
            href="/companies"
            aria-label="Resume Tailor — go to the dashboard"
            title="Go to dashboard"
            className="brand group flex shrink-0 items-center gap-2.5 rounded-xl px-1.5 py-1 outline-none transition focus-visible:ring-2 focus-visible:ring-violet-300/50"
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

          <nav
            aria-label="Primary"
            ref={navRef}
            className={`app-nav__tabs relative flex items-center gap-0.5 sm:gap-1 ${
              follow.visible ? "app-nav__tabs--floating" : ""
            }`}
            onPointerMove={handlePointerMove}
            onPointerLeave={hideFollow}
          >
            <span
              aria-hidden="true"
              className={`nav-float ${follow.visible ? "nav-float--visible" : ""}`}
              style={{
                transform: `translate3d(${follow.left}px, 0, 0)`,
                width: `${follow.width}px`,
              }}
            >
              <span className="nav-float__shine" />
            </span>

            {NAV_ITEMS.map((item) => (
              <NavTab
                key={item.key}
                item={item}
                active={current === item.key}
                linkRef={(node) => {
                  linkRefs.current[item.key] = node;
                }}
                onFocus={() => followTab(item.key)}
                onBlur={hideFollow}
              />
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {user ? (
              <Link
                href="/account"
                title={`Account · @${user.handle}`}
                className="group flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-1.5 py-1.5 outline-none transition hover:border-white/20 hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-violet-300/50 sm:px-2"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500/85 to-fuchsia-500/85 text-[9px] font-bold uppercase tracking-wide text-white shadow-[0_0_16px_rgba(168,85,247,0.25)]">
                  {accountInitials(user)}
                </span>
                <span className="hidden min-w-0 flex-col leading-tight lg:flex">
                  <span className="max-w-[140px] truncate text-[11px] font-medium text-white/75 group-hover:text-white">
                    {user.display_name}
                  </span>
                  <span className="max-w-[140px] truncate text-[9px] text-white/30">
                    @{user.handle}
                  </span>
                </span>
              </Link>
            ) : null}
            <a
              href="/logout"
              title="Sign out"
              className="signout-button inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-2.5 py-2 text-[11px] font-semibold text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.12)] outline-none transition hover:border-rose-300/50 hover:bg-rose-500/20 hover:text-white focus-visible:ring-2 focus-visible:ring-rose-300/50 sm:px-3.5"
            >
              <IconSignOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </a>
          </div>
        </div>
      </header>

      {EDGE_DOCKS.map((config) => {
        const open = dock === config.edge;
        return (
          <div
            key={config.edge}
            ref={(node) => {
              dockRefs.current[config.edge] = node;
            }}
            aria-hidden={!open}
            inert={!open}
            className={`edge-dock edge-dock--${config.edge} ${
              open ? "edge-dock--open" : ""
            }`}
          >
            <nav aria-label={config.label} className="edge-dock__nav">
              {NAV_ITEMS.map((item) => (
                <NavTab
                  key={item.key}
                  item={item}
                  active={current === item.key}
                  tooltipSide={config.tooltipSide}
                />
              ))}
            </nav>
          </div>
        );
      })}
    </>
  );
}
