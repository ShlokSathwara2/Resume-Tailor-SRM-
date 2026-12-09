"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";

import type { JDCompanyOption, UploadSummary } from "@/lib/types";

import {
  generateResumesAction,
  type GenerateActionState,
} from "./actions";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[10px] font-medium uppercase tracking-[0.14em] text-white/35";

function GenerateButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.25)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Generating both copies..." : "Generate light + rebuild"}
    </button>
  );
}

export function GeneratePanel({
  companies,
  uploads,
  initialCompanyId,
  initialJdId,
  initialPageBudget,
  identityReady,
}: {
  companies: JDCompanyOption[];
  uploads: UploadSummary[];
  initialCompanyId?: string;
  initialJdId?: string;
  initialPageBudget: 1 | 2;
  identityReady: boolean;
}) {
  const [state, action] = useActionState<GenerateActionState, FormData>(
    generateResumesAction,
    {},
  );
  const initialCompany = companies.find(
    (company) => company.id === initialCompanyId,
  );
  const [query, setQuery] = useState(initialCompany?.name ?? "");
  const [companyId, setCompanyId] = useState(initialCompany?.id ?? "");
  const [open, setOpen] = useState(false);
  const [pageBudget, setPageBudget] = useState<1 | 2>(initialPageBudget);
  const [source, setSource] = useState<"master" | "upload">("master");
  const [sourceUploadId, setSourceUploadId] = useState(
    uploads[0]?.id ?? "",
  );
  const [prompt, setPrompt] = useState("");

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    const pool = term
      ? companies.filter((company) =>
          `${company.name} ${company.segment}`
            .toLowerCase()
            .includes(term),
        )
      : companies;
    return pool.slice(0, 8);
  }, [companies, query]);

  return (
    <section className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/50 to-transparent" />
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="eyebrow">One run, two saved copies</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Generate a light edit and a full rebuild
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-white/40">
            Both copies use the app&apos;s ATS template and save frozen snapshots
            you can download later. The light edit keeps the chosen source; the
            rebuild reranks your verified master items and only applies
            mechanical, guardrail-checked rewrites.
          </p>
        </div>
        <Link
          href="/resumes"
          className="shrink-0 self-start rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
        >
          Saved resumes &rarr;
        </Link>
      </div>

      <form action={action} className="mt-5 space-y-4">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="space-y-4">
            <div className="relative">
              <label htmlFor="tailor-company" className={labelClass}>
                Company (searchable)
              </label>
              <input
                id="tailor-company"
                role="combobox"
                aria-expanded={open}
                aria-controls="tailor-company-list"
                autoComplete="off"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCompanyId("");
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                placeholder="Type a company name or segment..."
                className={`${fieldClass} mt-1.5`}
              />
              <input type="hidden" name="company_id" value={companyId} />
              {open ? (
                <div
                  id="tailor-company-list"
                  role="listbox"
                  className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-white/10 bg-[#15121f] p-1 shadow-2xl"
                >
                  {matches.length ? (
                    matches.map((company) => (
                      <button
                        key={company.id}
                        type="button"
                        role="option"
                        aria-selected={company.id === companyId}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setCompanyId(company.id);
                          setQuery(company.name);
                          setOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs text-white/70 transition hover:bg-white/[0.06]"
                      >
                        <span>{company.name}</span>
                        <span className="text-[10px] text-white/30">
                          T{company.tier} &middot; {company.segment}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-2 text-[11px] text-white/35">
                      No company matches that search.
                    </p>
                  )}
                </div>
              ) : null}
              {initialJdId ? (
                <input type="hidden" name="jd_id" value={initialJdId} />
              ) : null}
              <p className="mt-1.5 text-[10px] text-white/30">
                {companyId
                  ? "Company selected."
                  : "Pick a company from the list so the request has an id."}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className={labelClass}>Page budget</p>
                <input type="hidden" name="page_budget" value={pageBudget} />
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1">
                  {([1, 2] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPageBudget(value)}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                        pageBudget === value
                          ? "bg-white/[0.08] text-white"
                          : "text-white/35 hover:text-white/60"
                      }`}
                    >
                      {value} page{value === 2 ? "s" : ""}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className={labelClass}>Light-edit source</p>
                <input type="hidden" name="source" value={source} />
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1">
                  {(["master", "upload"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSource(value)}
                      disabled={value === "upload" && uploads.length === 0}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                        source === value
                          ? "bg-white/[0.08] text-white"
                          : "text-white/35 hover:text-white/60"
                      } disabled:cursor-not-allowed disabled:opacity-30`}
                    >
                      {value === "master" ? "Master" : "Upload"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {source === "upload" ? (
              <label className={labelClass}>
                Uploaded resume for this run
                <select
                  name="source_upload_id"
                  value={sourceUploadId}
                  onChange={(event) => setSourceUploadId(event.target.value)}
                  className={`${fieldClass} mt-1.5`}
                >
                  {uploads.map((upload) => (
                    <option key={upload.id} value={upload.id}>
                      {upload.filename}
                      {upload.is_master ? " (first/master source)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label className={labelClass}>
              Optional prompt (recorded, not free-form model input)
              <textarea
                name="prompt"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="e.g. emphasise Python, SQL and data pipelines"
                className={`${fieldClass} mt-1.5 resize-y`}
              />
            </label>
          </div>

          <div className="space-y-2">
            {[
              [
                "Light edit",
                "Keeps the chosen source's items and bullets, trims to the page budget, and renders the ATS template. No rewriting.",
              ],
              [
                "Full rebuild",
                "Scores verified master items for this company/JD, reorders them, and applies only rewrites that pass the honesty guardrails.",
              ],
              [
                "Prompt behaviour",
                "Known skill names and JD terms found in the prompt influence ranking. Free-form instructions are not sent to a model, so they cannot add claims.",
              ],
            ].map(([title, copy]) => (
              <div
                key={title}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
              >
                <p className="text-[11px] font-semibold text-white/75">{title}</p>
                <p className="mt-1 text-[10px] leading-5 text-white/35">{copy}</p>
              </div>
            ))}
            {!identityReady ? (
              <p className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-[10px] leading-5 text-amber-100/65">
                Add your full name and contact email first -{" "}
                <Link
                  href="/resume#identity"
                  className="underline underline-offset-2 hover:text-amber-100"
                >
                  resume identity
                </Link>
                . Exports cannot be built without them.
              </p>
            ) : null}
          </div>
        </div>

        {state.error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
          >
            {state.error}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 rounded-2xl border border-violet-300/20 bg-[linear-gradient(120deg,rgba(76,29,149,0.22),rgba(8,145,178,0.10))] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10px] leading-5 text-white/40">
            Generation stores two private snapshots. Nothing is written to your
            master resume, and saved downloads regenerate from the frozen copy.
          </p>
          <GenerateButton />
        </div>
      </form>
    </section>
  );
}
