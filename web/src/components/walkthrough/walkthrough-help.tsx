"use client";

import {
  requestWalkthrough,
  WALKTHROUGH_CHAPTERS,
} from "@/lib/walkthrough";

import s from "./walkthrough.module.css";

function PlayIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M7 4.5v11l8-5.5-8-5.5Z" fill="currentColor" />
    </svg>
  );
}

function TourIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle
        cx="10"
        cy="10"
        r="6.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="10" cy="10" r="2.4" fill="currentColor" />
      <path
        d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WalkthroughHelp() {
  return (
    <div className={s.helpPanel}>
      <div className={s.helpHero}>
        <div className={s.helpHeroCopy}>
          <p className={s.helpPill}>
            <span className={s.pulseDot} />
            90-second product walkthrough
          </p>
          <h3 className={s.helpTitle}>
            See every tab before you use it.
          </h3>
          <p className={s.helpLead}>
            A short animated walkthrough explains what all nine tabs are for
            and how the workflow connects. Then the guided tour highlights each
            tab in the live header, one by one.
          </p>
          <div className={s.helpActions}>
            <button
              type="button"
              className={s.helpPrimary}
              onClick={() => requestWalkthrough({ mode: "intro" })}
            >
              <PlayIcon />
              Play the walkthrough
              <span>~90 sec</span>
            </button>
            <button
              type="button"
              className={s.helpSecondary}
              onClick={() => requestWalkthrough({ mode: "tour" })}
            >
              <TourIcon />
              Start guided tour
            </button>
          </div>
          <p className={s.helpNote}>
            Replay either at any time. The account avatar in the top-right
            holds invites, data export and sign-out.
          </p>
        </div>

        <div aria-hidden="true" className={s.helpPreview}>
          <span className={s.helpPreviewGlow} />
          <div className={s.helpPreviewFrame}>
            <span className={s.helpPreviewBar}>
              <i />
              <i />
              <i />
              <em>resume-tailor / walkthrough</em>
            </span>
            <div className={s.helpPreviewBody}>
              <span className={s.helpPreviewNumber}>01</span>
              <strong>Companies</strong>
              <em>Atlas → dossier → readiness</em>
              <div className={s.helpPreviewStrip}>
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <span className={s.helpPreviewPlay}>
                <PlayIcon />
              </span>
            </div>
          </div>
          <span className={s.helpPreviewTag}>9 chapters · 1 live tour</span>
        </div>
      </div>

      <div className={s.helpChapters}>
        {WALKTHROUGH_CHAPTERS.map((chapter, index) => (
          <button
            key={chapter.key}
            type="button"
            className={s.helpChapter}
            onClick={() =>
              requestWalkthrough({ mode: "intro", chapter: index })
            }
            aria-label={`Play chapter ${index + 1}, ${chapter.label}: ${chapter.headline}`}
            style={{ "--accent": chapter.accent } as React.CSSProperties}
          >
            <span className={s.helpChapterNumber}>
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className={s.helpChapterCopy}>
              <strong>{chapter.label}</strong>
              <span>{chapter.kicker}</span>
            </span>
            <span className={s.helpChapterPlay}>
              Play
              <PlayIcon />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
