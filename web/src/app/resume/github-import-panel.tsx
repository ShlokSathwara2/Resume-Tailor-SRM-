"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import type { GithubRepo } from "@/lib/types";

import {
  importGithubReposAction,
  loadGithubReposAction,
  type GithubImportActionResult,
  type GithubLoadResult,
} from "./github-actions";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

function formatUpdated(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function GithubImportPanel() {
  const [username, setUsername] = useState("");
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [imported, setImported] = useState<GithubImportActionResult | null>(
    null,
  );
  const [loading, startLoad] = useTransition();
  const [importing, startImport] = useTransition();

  function load() {
    setError(null);
    setImported(null);
    startLoad(async () => {
      const result: GithubLoadResult = await loadGithubReposAction(username);
      if (result.error) {
        setError(result.error);
        setRepos([]);
        setLoadedFor(null);
        return;
      }
      setRepos(result.items ?? []);
      setNotes(result.notes ?? []);
      setSelected(new Set());
      setLoadedFor(result.username ?? username.trim());
    });
  }

  function toggle(fullName: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(fullName)) {
        next.delete(fullName);
      } else if (next.size < 10) {
        next.add(fullName);
      }
      return next;
    });
  }

  function submit() {
    setError(null);
    setImported(null);
    const chosen = repos.filter((repo) => selected.has(repo.full_name));
    startImport(async () => {
      const result = await importGithubReposAction(
        chosen.map((repo) => ({
          full_name: repo.full_name,
          name: repo.name,
          html_url: repo.html_url,
          description: repo.description,
          language: repo.language,
          topics: repo.topics,
        })),
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setImported(result);
      setSelected(new Set());
    });
  }

  return (
    <details className="group app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025]">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <p className="eyebrow">Optional import</p>
          <p className="mt-1 text-sm font-semibold text-white/80">
            Import public GitHub projects
          </p>
          <p className="mt-0.5 max-w-2xl text-[11px] leading-5 text-white/35">
            Reads only public repository metadata: name, description, link,
            language, topics and stars. No code and no commit history. You pick
            each repo before anything is added.
          </p>
        </div>
        <span className="rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition group-open:border-violet-300/30 group-open:text-violet-100">
          Open importer
        </span>
      </summary>

      <div className="space-y-4 border-t border-white/[0.06] px-5 py-5">
        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-[12px] text-rose-200"
          >
            {error}
          </p>
        ) : null}
        {imported ? (
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2.5 text-[12px] leading-5 text-emerald-100/80">
            <p className="font-medium">
              Imported {imported.importedCount} project
              {imported.importedCount === 1 ? "" : "s"}.
            </p>
            {(imported.notes ?? []).map((note) => (
              <p key={note} className="mt-1 text-emerald-100/55">
                {note}
              </p>
            ))}
            <Link
              href="/resume#resume-editor"
              className="mt-2 inline-block font-medium text-emerald-100 underline-offset-2 hover:underline"
            >
              Open the proof bank to add dates and bullets →
            </Link>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className={fieldClass}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="GitHub username, e.g. octocat"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={39}
            aria-label="GitHub username"
          />
          <button
            type="button"
            onClick={load}
            disabled={loading || !username.trim()}
            className="shrink-0 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white disabled:cursor-wait disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load public repos"}
          </button>
        </div>

        {notes.length ? (
          <ul className="space-y-1 rounded-xl border border-cyan-300/12 bg-cyan-300/[0.03] px-4 py-3 text-[10px] leading-5 text-cyan-100/50">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}

        {loadedFor ? (
          repos.length === 0 ? (
            <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[12px] text-white/40">
              @{loadedFor} has no public repositories this app can read.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-white/40">
                  {selected.size} of {repos.length} repositories selected. Up to
                  10 at a time.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelected(
                        new Set(repos.slice(0, 10).map((repo) => repo.full_name)),
                      )
                    }
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] text-white/50 transition hover:text-white/80"
                  >
                    Select first 10
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(new Set())}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] text-white/50 transition hover:text-white/80"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {repos.map((repo) => {
                  const checked = selected.has(repo.full_name);
                  const disabled = !checked && selected.size >= 10;
                  return (
                    <li key={repo.full_name}>
                      <label
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition ${
                          checked
                            ? "border-violet-300/30 bg-violet-300/[0.06]"
                            : "border-white/[0.07] bg-white/[0.02] hover:border-white/15"
                        } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 accent-violet-400"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggle(repo.full_name)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[12px] font-semibold text-white/80">
                              {repo.name}
                            </span>
                            {repo.fork ? (
                              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[8px] uppercase tracking-[0.12em] text-white/30">
                                Fork
                              </span>
                            ) : null}
                            {repo.language ? (
                              <span className="rounded-full border border-cyan-300/15 bg-cyan-300/[0.05] px-2 py-0.5 text-[8px] text-cyan-100/60">
                                {repo.language}
                              </span>
                            ) : null}
                          </span>
                          {repo.description ? (
                            <span className="mt-1 block text-[11px] leading-5 text-white/40">
                              {repo.description}
                            </span>
                          ) : null}
                          <span className="mt-1 block text-[9px] text-white/25">
                            {repo.full_name}
                            {repo.stars ? ` · ★ ${repo.stars}` : ""}
                            {repo.updated_at
                              ? ` · updated ${formatUpdated(repo.updated_at)}`
                              : ""}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={submit}
                  disabled={importing || selected.size === 0}
                  className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.24)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
                >
                  {importing
                    ? "Adding projects…"
                    : `Add ${selected.size} selected as project items`}
                </button>
              </div>
            </>
          )
        ) : null}

        <p className="text-[10px] leading-5 text-white/25">
          Imported projects start with only the repository name, link,
          description, language and topics GitHub returns. Add dates, bullets,
          metrics and skills yourself; the importer never invents them.
        </p>
      </div>
    </details>
  );
}
