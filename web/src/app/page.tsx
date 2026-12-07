import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/brand-mark";
import FlexCarousel from "@/components/flex-carousel";
import { ScrollProgress } from "@/components/scroll-progress";
import { ScrollReveal } from "@/components/scroll-reveal";
import { WelcomeHero } from "@/components/welcome-hero";
import { getSessionToken } from "@/lib/session";

import "./welcome.css";

export const metadata: Metadata = {
  title: "The proof-first placement workspace",
  description:
    "A living company atlas, master resume and proof bank for SRMIST KTR CSE placements. Every claim measured. Every target mapped.",
};

export const dynamic = "force-dynamic";

const carouselItems = [
  {
    src: "/welcome/atlas.svg",
    alt: "Company Atlas poster with a wireframe globe and placement counts",
    title: "Company Atlas",
    subtitle: "611 companies · 1,048 roles",
  },
  {
    src: "/welcome/master-resume.svg",
    alt: "Master Resume poster with layered paper documents",
    title: "Master Resume",
    subtitle: "One source of truth for every version",
  },
  {
    src: "/welcome/proof-bank.svg",
    alt: "Proof Bank poster with a vault ring and evidence cards",
    title: "Proof Bank",
    subtitle: "Metric + how measured + receipt",
  },
  {
    src: "/welcome/readiness.svg",
    alt: "Readiness Engine poster with radial progress arcs",
    title: "Readiness Engine",
    subtitle: "Six archetypes, gap-checked in real time",
  },
  {
    src: "/welcome/skill-graph.svg",
    alt: "Skill Graph poster with a glowing capability path",
    title: "Skill Graph",
    subtitle: "L1 to L4 depth, derived from evidence",
  },
  {
    src: "/welcome/private-workspace.svg",
    alt: "Private Workspace poster with a silver shield and lock",
    title: "Private Workspace",
    subtitle: "One account · no third-party auth",
  },
];

const features = [
  {
    index: "01",
    eyebrow: "Capture",
    title: "One source of truth.",
    copy:
      "Education, experience, projects, research, achievements, certifications and grouped skills. One structured master resume that every future version starts from.",
    note: "6 item types · 10 skill groups",
    accent: "violet",
  },
  {
    index: "02",
    eyebrow: "Evidence",
    title: "Proof, not adjectives.",
    copy:
      "Every metric carries how it was measured and, where possible, a receipt. A number without a method is flagged as a gap before it can become a hollow bullet on a resume.",
    note: "Metric · method · link",
    accent: "mint",
  },
  {
    index: "03",
    eyebrow: "Decide",
    title: "Read the target.",
    copy:
      "Six active archetypes translate company patterns into concrete completeness checks. See what is missing, what is strong, and the next action worth taking.",
    note: "6 active archetypes",
    accent: "amber",
  },
];

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 10h11M11 5.5 15.5 10 11 14.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function HomePage() {
  const token = await getSessionToken();
  const hasSession = Boolean(token);
  const entryHref = hasSession ? "/resume" : "/login?next=/resume";

  return (
    <main className="welcome-page">
      <div className="welcome-backdrop" aria-hidden="true">
        <span className="welcome-backdrop__orb welcome-backdrop__orb--a" />
        <span className="welcome-backdrop__orb welcome-backdrop__orb--b" />
        <span className="welcome-backdrop__orb welcome-backdrop__orb--c" />
        <div className="welcome-backdrop__mesh" />
      </div>
      <ScrollProgress />
      <WelcomeHero hasSession={hasSession} entryHref={entryHref} />

      <section id="proof" className="welcome-proof">
        <div className="welcome-shell">
          <ScrollReveal>
            <div className="welcome-section-head">
              <div>
                <p className="welcome-section-kicker">02 / The artefacts</p>
                <h2>
                  A placement system
                  <span className="text-gradient"> you can inspect.</span>
                </h2>
              </div>
              <p className="welcome-section-copy">
                Not another list of resume tips. A working surface for the
                company data, the proof behind your claims and the gaps that
                stand between them.
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={120}>
            <div className="welcome-carousel-wrap">
              <div className="welcome-carousel-glow" aria-hidden="true" />
              <div className="welcome-carousel">
                <FlexCarousel
                  items={carouselItems}
                  preset="liquid"
                  intro="rise"
                  cardHeight={0.52}
                  gap={16}
                  radius={16}
                  fit="natural"
                  squeeze={0.34}
                  focusOnClick
                  autoplay
                  interval={5.5}
                  captions
                  captureWheel={false}
                  scrollDrive
                  ariaLabel="Resume Tailor capabilities"
                />
              </div>
              <div className="welcome-carousel-hint">
                <span>Scroll up or down, drag sideways or click a card</span>
                <span>06 artefacts</span>
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={200}>
            <dl className="welcome-stats">
              <div>
                <dt>Proof artefacts</dt>
                <dd>20</dd>
              </div>
              <div>
                <dt>Core skills mapped</dt>
                <dd>57</dd>
              </div>
              <div>
                <dt>Evidence links</dt>
                <dd>71</dd>
              </div>
              <div>
                <dt>Active archetypes</dt>
                <dd>06</dd>
              </div>
            </dl>
          </ScrollReveal>
        </div>
      </section>

      <div className="welcome-ticker" aria-hidden="true">
        <div className="welcome-ticker__track">
          {Array.from({ length: 2 }).map((_, group) => (
            <div className="welcome-ticker__group" key={group}>
              {[
                "COMPANY ATLAS",
                "MASTER RESUME",
                "PROOF BANK",
                "SKILL GRAPH",
                "READINESS ENGINE",
                "PRIVATE WORKSPACE",
              ].map((label) => (
                <span key={label}>
                  {label}
                  <i />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section id="system" className="welcome-system">
        <div className="welcome-shell">
          <ScrollReveal>
            <div className="welcome-system-head">
              <p className="welcome-section-kicker">03 / The system</p>
              <h2>
                Built to replace
                <span className="text-gradient"> resume guesswork.</span>
              </h2>
            </div>
          </ScrollReveal>

          <div className="welcome-feature-grid">
            {features.map((feature, index) => (
              <ScrollReveal key={feature.index} delay={index * 110}>
                <article
                  className={`welcome-feature welcome-feature--${feature.accent}`}
                >
                  <div className="welcome-feature__top">
                    <span className="welcome-feature__index">
                      {feature.index}
                    </span>
                    <span className="welcome-feature__eyebrow">
                      {feature.eyebrow}
                    </span>
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.copy}</p>
                  <div className="welcome-feature__footer">
                    <span>{feature.note}</span>
                    <span aria-hidden="true">↗</span>
                  </div>
                </article>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal delay={220}>
            <div className="welcome-proof-line">
              <span className="welcome-proof-line__label">
                The rule that holds it together
              </span>
              <p>
                If a claim cannot name its measurement, it does not get to
                pretend it is proof.
              </p>
              <span className="welcome-proof-line__stamp">RT / 01</span>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section id="enter" className="welcome-cta">
        <div className="welcome-cta__halo" aria-hidden="true" />
        <div className="welcome-cta__orbit" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <ScrollReveal className="welcome-cta__inner">
          <p className="welcome-section-kicker">04 / Enter</p>
          <h2>
            Make every claim
            <span className="text-gradient"> provable.</span>
          </h2>
          <p>
            Open the master resume, inspect the proof bank and see what the
            companies in front of you are actually asking for.
          </p>
          <Link href={entryHref} className="welcome-button welcome-button--primary">
            <span>{hasSession ? "Open the workspace" : "Enter the proof room"}</span>
            <Arrow />
          </Link>
          <p className="welcome-cta__fine">
            Private workspace · SRMIST KTR CSE · Built for the 2027 intern and
            2028 FTE cycles
          </p>
        </ScrollReveal>
      </section>

      <footer className="welcome-footer">
        <div className="welcome-footer__brand">
          <BrandMark size="sm" />
          <div>
            <p>Resume Tailor</p>
            <span>Proof-first placement workspace</span>
          </div>
        </div>
        <nav aria-label="Footer">
          <a href="#proof">Proof room</a>
          <a href="#system">System</a>
          <Link href={hasSession ? "/resume" : `/login?next=/resume`}>
            {hasSession ? "Workspace" : "Sign in"}
          </Link>
        </nav>
        <p className="welcome-footer__meta">
          Phase 1 live · Company data read-only at runtime · Built for SRMIST KTR CSE
        </p>
      </footer>
    </main>
  );
}
