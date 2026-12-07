"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  saveResumeItemAction,
  type ResumeActionState,
} from "@/app/resume/actions";
import type {
  ResumeCatalogGroup,
  ResumeItem,
  ResumeKind,
} from "@/lib/types";

const KIND_OPTIONS: { value: ResumeKind; label: string }[] = [
  { value: "education", label: "Education" },
  { value: "experience", label: "Experience" },
  { value: "project", label: "Project" },
  { value: "research", label: "Research" },
  { value: "achievement", label: "Achievement" },
  { value: "certification", label: "Certification" },
];

const LEVELS = [
  { value: 1, label: "L1 · Familiar" },
  { value: 2, label: "L2 · Working" },
  { value: 3, label: "L3 · Strong" },
  { value: 4, label: "L4 · Deep" },
];

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

function monthValue(value: string | null): string {
  return value ? value.slice(0, 7) : "";
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.25)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Saving…" : "Save item"}
    </button>
  );
}

export function ResumeItemForm({
  item,
  catalog,
  onSaved,
  onCancel,
}: {
  item: ResumeItem | null;
  catalog: ResumeCatalogGroup[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const initialState: ResumeActionState = {};
  const [state, formAction] = useActionState(
    saveResumeItemAction,
    initialState,
  );
  const [kind, setKind] = useState<ResumeKind>(item?.kind ?? "project");
  const [isCurrent, setIsCurrent] = useState(item?.is_current ?? false);
  const [pendingSkill, setPendingSkill] = useState("");
  const [selectedSkills, setSelectedSkills] = useState<Record<string, number>>(
    () =>
      Object.fromEntries(
        (item?.skills ?? []).map((skill) => [skill.id, skill.level]),
      ),
  );

  const savedRef = useRef(onSaved);
  useEffect(() => {
    savedRef.current = onSaved;
  }, [onSaved]);

  useEffect(() => {
    if (!state.ok) return;
    router.refresh();
    savedRef.current();
  }, [state.ok, router]);

  const flatCatalog = useMemo(
    () =>
      catalog.flatMap((group) =>
        group.skills.map((skill) => ({
          ...skill,
          category: group.category,
        })),
      ),
    [catalog],
  );

  const skillById = useMemo(
    () => new Map(flatCatalog.map((skill) => [skill.id, skill])),
    [flatCatalog],
  );

  const selectedRows = Object.entries(selectedSkills)
    .map(([skillId, level]) => {
      const skill = skillById.get(skillId);
      return skill ? { ...skill, level } : null;
    })
    .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill));

  const availableGroups = catalog
    .map((group) => ({
      category: group.category,
      skills: group.skills.filter((skill) => !(skill.id in selectedSkills)),
    }))
    .filter((group) => group.skills.length > 0);

  function addSkill() {
    if (!pendingSkill) return;
    setSelectedSkills((current) => ({ ...current, [pendingSkill]: 2 }));
    setPendingSkill("");
  }

  function removeSkill(skillId: string) {
    setSelectedSkills((current) => {
      const next = { ...current };
      delete next[skillId];
      return next;
    });
  }

  return (
    <form
      action={formAction}
      className="relative overflow-hidden rounded-2xl border border-violet-300/20 bg-[linear-gradient(180deg,rgba(48,28,76,0.55),rgba(14,10,26,0.8))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:p-6"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/60 to-transparent" />
      {item ? <input type="hidden" name="item_id" value={item.id} /> : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{item ? "Edit proof" : "New proof"}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
            {item ? item.title : "Add a master-resume item"}
          </h2>
          <p className="mt-1 text-xs leading-5 text-white/35">
            Every item can feed a different archetype. Include a metric and its
            measurement method whenever the claim is quantitative.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-white/10 px-3.5 py-1.5 text-[11px] font-medium text-white/45 transition hover:border-white/25 hover:text-white"
        >
          Close
        </button>
      </div>

      {state.error ? (
        <p
          role="alert"
          aria-live="polite"
          className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {state.error}
        </p>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="resume-kind" className={labelClass}>
                Category
              </label>
              <select
                id="resume-kind"
                name="kind"
                value={kind}
                onChange={(event) => {
                  const next = event.target.value as ResumeKind;
                  setKind(next);
                  if (next === "education") setIsCurrent(false);
                }}
                className={fieldClass}
              >
                {KIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="resume-title" className={labelClass}>
                Title <span className="text-violet-300/70">*</span>
              </label>
              <input
                id="resume-title"
                name="title"
                defaultValue={item?.title ?? ""}
                required
                maxLength={200}
                placeholder="Software Engineering Intern"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="resume-org" className={labelClass}>
                Organisation
              </label>
              <input
                id="resume-org"
                name="organization"
                defaultValue={item?.organization ?? ""}
                maxLength={200}
                placeholder="Acme Corp"
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="resume-location" className={labelClass}>
                Location
              </label>
              <input
                id="resume-location"
                name="location"
                defaultValue={item?.location ?? ""}
                maxLength={200}
                placeholder="Bengaluru, India"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="resume-start" className={labelClass}>
                Start month
              </label>
              <input
                id="resume-start"
                name="start_month"
                type="month"
                defaultValue={monthValue(item?.start_date ?? null)}
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="resume-end" className={labelClass}>
                End month {kind === "education" ? "· required" : ""}
              </label>
              <input
                id="resume-end"
                name="end_month"
                type="month"
                required={kind === "education"}
                disabled={isCurrent}
                defaultValue={monthValue(item?.end_date ?? null)}
                className={`${fieldClass} disabled:opacity-40`}
              />
            </div>
          </div>

          {kind !== "education" ? (
            <label className="flex items-center gap-2.5 text-xs text-white/55">
              <input
                type="checkbox"
                name="is_current"
                checked={isCurrent}
                onChange={(event) => setIsCurrent(event.target.checked)}
                className="h-4 w-4 rounded border-white/20 accent-violet-500"
              />
              Currently ongoing — show “Present” as the end date
            </label>
          ) : (
            <p className="text-[11px] leading-5 text-white/30">
              Education needs an exact graduation month, not an ongoing flag.
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="resume-summary" className={labelClass}>
              Summary
            </label>
            <textarea
              id="resume-summary"
              name="summary"
              defaultValue={item?.summary ?? ""}
              rows={3}
              maxLength={4000}
              placeholder="One or two lines of context for a recruiter."
              className={fieldClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="resume-bullets" className={labelClass}>
              Bullets{" "}
              <span className="font-normal text-white/25">one per line</span>
            </label>
            <textarea
              id="resume-bullets"
              name="bullets"
              defaultValue={(item?.bullets ?? []).join("\n")}
              rows={5}
              placeholder={"Owned feature planning and delivery\nRebuilt the frontend workflow"}
              className={fieldClass}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="resume-url" className={labelClass}>
                Proof link
              </label>
              <input
                id="resume-url"
                name="url"
                type="url"
                defaultValue={item?.url ?? ""}
                maxLength={500}
                placeholder="https://github.com/…"
                className={fieldClass}
              />
              <p className="text-[10px] leading-4 text-white/25">
                Repo, demo, certificate or paper. Projects and research need
                one.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="resume-tags" className={labelClass}>
                Tags <span className="font-normal text-white/25">comma-separated</span>
              </label>
              <input
                id="resume-tags"
                name="tags"
                defaultValue={item?.tags.join(", ") ?? ""}
                placeholder="backend, full-stack, leadership"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.04] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-200/60">
              Proof metric
            </p>
            <div className="mt-3 space-y-1.5">
              <label htmlFor="resume-metric" className={labelClass}>
                Metric
              </label>
              <input
                id="resume-metric"
                name="metric"
                defaultValue={item?.metric ?? ""}
                maxLength={300}
                placeholder="3-month delivery · 8.7 CGPA · 40% less manual work"
                className={fieldClass}
              />
            </div>
            <div className="mt-3 space-y-1.5">
              <label htmlFor="resume-metric-how" className={labelClass}>
                How it was measured
              </label>
              <textarea
                id="resume-metric-how"
                name="metric_how_measured"
                defaultValue={item?.metric_how_measured ?? ""}
                rows={2}
                maxLength={1000}
                placeholder="Completion certificate; batch timestamps; before/after benchmark…"
                className={fieldClass}
              />
            </div>
            <div className="mt-3 space-y-1.5">
              <label htmlFor="resume-metric-link" className={labelClass}>
                Metric proof link
              </label>
              <input
                id="resume-metric-link"
                name="metric_link"
                type="url"
                defaultValue={item?.metric_link ?? ""}
                maxLength={500}
                placeholder="https://…"
                className={fieldClass}
              />
            </div>
            <p className="mt-3 text-[10px] leading-4 text-amber-200/45">
              A metric without a measurement method is saved, but flagged on
              the card until you explain how it was measured.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
                  Skills proven by this item
                </p>
                <p className="mt-1 text-[10px] text-white/25">
                  {selectedRows.length} selected · L1 familiar → L4 deep
                </p>
              </div>
            </div>

            {selectedRows.length ? (
              <div className="mt-3 space-y-2">
                {selectedRows.map((skill) => (
                  <div
                    key={skill.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs text-white/65">
                      {skill.name}
                      <span className="ml-1.5 text-[9px] text-white/25">
                        {skill.category}
                      </span>
                    </span>
                    <select
                      aria-label={`Level for ${skill.name}`}
                      value={skill.level}
                      onChange={(event) =>
                        setSelectedSkills((current) => ({
                          ...current,
                          [skill.id]: Number(event.target.value),
                        }))
                      }
                      className="rounded-lg border border-white/10 bg-[#120e20] px-2 py-1 text-[10px] text-white/60 outline-none"
                    >
                      {LEVELS.map((level) => (
                        <option key={level.value} value={level.value}>
                          {level.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="hidden"
                      name="skill"
                      value={skill.id}
                    />
                    <input
                      type="hidden"
                      name={`level.${skill.id}`}
                      value={skill.level}
                    />
                    <button
                      type="button"
                      onClick={() => removeSkill(skill.id)}
                      aria-label={`Remove ${skill.name}`}
                      className="rounded-full px-1.5 text-sm leading-none text-white/25 transition hover:text-rose-200"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[11px] text-white/25">
                No skills linked yet. Add the skills this item proves.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <select
                aria-label="Add a skill"
                value={pendingSkill}
                onChange={(event) => setPendingSkill(event.target.value)}
                className={`${fieldClass} min-w-[180px] flex-1 py-2 text-xs`}
              >
                <option value="">Add a skill…</option>
                {availableGroups.map((group) => (
                  <optgroup key={group.category} label={group.category}>
                    {group.skills.map((skill) => (
                      <option key={skill.id} value={skill.id}>
                        {skill.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                onClick={addSkill}
                disabled={!pendingSkill}
                className="rounded-xl border border-violet-300/25 bg-violet-300/10 px-3.5 py-2 text-xs font-medium text-violet-100 transition hover:border-violet-300/45 disabled:cursor-not-allowed disabled:opacity-35"
              >
                Add skill
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
        <p className="text-[10px] text-white/25">
          <span className="text-violet-300/60">*</span> Required. Writes use the
          restricted resume-only database role.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/10 px-4 py-2.5 text-xs font-medium text-white/45 transition hover:border-white/25 hover:text-white"
          >
            Cancel
          </button>
          <SubmitButton />
        </div>
      </div>
    </form>
  );
}
