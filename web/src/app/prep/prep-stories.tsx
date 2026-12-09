"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import {
  deleteStoryAction,
  saveStoryAction,
} from "@/app/prep/actions";
import type {
  PrepCompany,
  PrepResumeItem,
  PrepStory,
} from "@/lib/types";

import {
  EmptyState,
  SectionHeading,
  StatCard,
  SubmitButton,
} from "./prep-ui";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

function CopyStoryButton({ story }: { story: PrepStory }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const text = [
      story.title,
      story.value ? `Value: ${story.value}` : "",
      story.situation ? `Situation: ${story.situation}` : "",
      story.task ? `Task: ${story.task}` : "",
      story.action ? `Action: ${story.action}` : "",
      story.result ? `Result: ${story.result}` : "",
      story.resume_bullet ? `Resume bullet: ${story.resume_bullet}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition hover:border-white/20 hover:text-white/75"
    >
      {copied ? "Copied" : "Copy STAR"}
    </button>
  );
}

function StoryLinkFields({
  story,
  resumeItems,
}: {
  story?: PrepStory;
  resumeItems: PrepResumeItem[];
}) {
  const [itemId, setItemId] = useState(story?.resume_item_id ?? "");
  const [bulletIndex, setBulletIndex] = useState(
    story?.bullet_index != null ? String(story.bullet_index) : "",
  );
  const selectedItem = resumeItems.find((item) => item.id === itemId);

  return (
    <div className="app-surface rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
      <p className="text-[11px] font-medium tracking-wide text-white/50">
        Link to the master resume (optional)
      </p>
      <p className="mt-1 text-[10px] leading-4 text-white/25">
        The best story is the one you can defend with a bullet that already
        exists. Linking does not edit the resume.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Resume item
          <select
            className={`${fieldClass} mt-1.5`}
            name="resume_item_id"
            value={itemId}
            onChange={(event) => {
              setItemId(event.target.value);
              setBulletIndex("");
            }}
          >
            <option value="">No resume link</option>
            {resumeItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.kind})
                {item.bullets.length ? "" : " — no bullets"}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Bullet
          <select
            className={`${fieldClass} mt-1.5`}
            name="bullet_index"
            value={bulletIndex}
            onChange={(event) => setBulletIndex(event.target.value)}
            disabled={!itemId}
          >
            <option value="">
              {itemId ? "Choose the bullet" : "Choose a resume item first"}
            </option>
            {selectedItem?.bullets.map((bullet, index) => (
              <option key={`${selectedItem.id}-${index}`} value={index}>
                {bullet.length > 120 ? `${bullet.slice(0, 117)}…` : bullet}
              </option>
            ))}
          </select>
          {selectedItem && !selectedItem.bullets.length ? (
            <span className="mt-1 block text-[10px] font-normal text-amber-200/70">
              This item has no bullets. Add a bullet in Resume first.
            </span>
          ) : null}
        </label>
      </div>
      {selectedItem && bulletIndex !== "" && selectedItem.bullets[Number(bulletIndex)] ? (
        <p className="mt-3 rounded-xl border border-violet-300/15 bg-violet-300/[0.04] px-3 py-2 text-[11px] leading-5 text-white/45">
          {selectedItem.bullets[Number(bulletIndex)]}
        </p>
      ) : null}
    </div>
  );
}

function StoryForm({
  story,
  companies,
  resumeItems,
  initialCompanyId,
}: {
  story?: PrepStory;
  companies: PrepCompany[];
  resumeItems: PrepResumeItem[];
  initialCompanyId?: string;
}) {
  const [state, formAction] = useActionState(saveStoryAction, {});
  const formKey = !story && state.ok ? `saved-${state.nonce}` : "form";

  const companyMissing =
    initialCompanyId &&
    !companies.some((company) => company.id === initialCompanyId);
  const storyCompanyMissing =
    story?.company_id &&
    !companies.some((company) => company.id === story.company_id);

  return (
    <form key={formKey} action={formAction} className="space-y-3">
      {story ? <input type="hidden" name="story_id" value={story.id} /> : null}
      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-200"
        >
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p
          aria-live="polite"
          className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200"
        >
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className={`${labelClass} sm:col-span-2`}>
          Title
          <input
            className={`${fieldClass} mt-1.5`}
            name="title"
            defaultValue={story?.title ?? ""}
            placeholder="e.g. Cut query latency for the analytics dashboard"
            required
            maxLength={160}
          />
        </label>
        <label className={labelClass}>
          Company (optional)
          <select
            className={`${fieldClass} mt-1.5`}
            name="company_id"
            defaultValue={story?.company_id ?? initialCompanyId ?? ""}
          >
            <option value="">Reusable / no company</option>
            {storyCompanyMissing ? (
              <option value={story.company_id ?? ""}>
                {story.company_name ?? "Saved company"}
              </option>
            ) : null}
            {companyMissing ? (
              <option value={initialCompanyId}>Selected company</option>
            ) : null}
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Value / theme
          <input
            className={`${fieldClass} mt-1.5`}
            name="value"
            defaultValue={story?.value ?? ""}
            placeholder="Ownership, customer obsession…"
            maxLength={80}
          />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>
          Tags
          <input
            className={`${fieldClass} mt-1.5`}
            name="tags"
            defaultValue={story?.tags.join(", ") ?? ""}
            placeholder="Amazon, ownership, failure, leadership (comma-separated)"
          />
          <span className="mt-1 block text-[10px] font-normal text-white/25">
            Tags are searchable and also link this story to a company dossier
            when a tag matches the company name.
          </span>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Situation
          <textarea
            className={`${fieldClass} mt-1.5 min-h-20 resize-y`}
            name="situation"
            defaultValue={story?.situation ?? ""}
            maxLength={4000}
            placeholder="Context and constraints. Be factual."
          />
        </label>
        <label className={labelClass}>
          Task
          <textarea
            className={`${fieldClass} mt-1.5 min-h-20 resize-y`}
            name="task"
            defaultValue={story?.task ?? ""}
            maxLength={4000}
            placeholder="What were you responsible for?"
          />
        </label>
        <label className={labelClass}>
          Action
          <textarea
            className={`${fieldClass} mt-1.5 min-h-24 resize-y`}
            name="action"
            defaultValue={story?.action ?? ""}
            maxLength={4000}
            placeholder="What did you actually do? First person, no team blur."
          />
        </label>
        <label className={labelClass}>
          Result
          <textarea
            className={`${fieldClass} mt-1.5 min-h-24 resize-y`}
            name="result"
            defaultValue={story?.result ?? ""}
            maxLength={4000}
            placeholder="Measured outcome, or the honest qualitative result."
          />
        </label>
      </div>

      <StoryLinkFields
        key={formKey}
        story={story}
        resumeItems={resumeItems}
      />

      <SubmitButton
        pendingLabel="Saving…"
        className="rounded-full border border-violet-300/25 bg-violet-300/10 px-4 py-2 text-[11px] font-semibold text-violet-100 transition hover:border-violet-300/45 hover:bg-violet-300/15 disabled:cursor-wait disabled:opacity-50"
      >
        {story ? "Save story" : "Add story"}
      </SubmitButton>
    </form>
  );
}

export function PrepStories({
  stories,
  resumeItems,
  companies,
  initialCompanyId = "",
}: {
  stories: PrepStory[];
  resumeItems: PrepResumeItem[];
  companies: PrepCompany[];
  initialCompanyId?: string;
}) {
  const [showForm, setShowForm] = useState(Boolean(initialCompanyId));
  const linked = stories.filter((story) => story.resume_item_id).length;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Story bank"
        title="STAR answers with proof"
        aside={
          <button
            type="button"
            onClick={() => setShowForm((value) => !value)}
            className="rounded-full border border-violet-300/25 bg-violet-300/10 px-4 py-2 text-[11px] font-semibold text-violet-100 transition hover:border-violet-300/45 hover:bg-violet-300/15"
          >
            {showForm ? "Close form" : "Add a story"}
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Stories"
          value={stories.length}
          hint="Reusable across company processes"
        />
        <StatCard
          label="Linked to a bullet"
          value={linked}
          hint={`${stories.length - linked} still unlinked`}
        />
        <StatCard
          label="Values tagged"
          value={stories.filter((story) => story.value).length}
          hint="Behavioural / Leadership Principles"
        />
      </div>

      {showForm ? (
        <div className="rounded-3xl border border-violet-300/20 bg-[linear-gradient(180deg,rgba(48,28,76,0.45),rgba(14,10,26,0.8))] p-5 sm:p-6">
          <p className="eyebrow">New story</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
            Build a STAR answer from proof
          </h3>
          <p className="mt-1 mb-4 max-w-2xl text-xs leading-5 text-white/35">
            Use a real project or experience. If a field is unknown, leave it
            unknown; the app will not invent the missing result.
          </p>
          <StoryForm
            companies={companies}
            resumeItems={resumeItems}
            initialCompanyId={initialCompanyId}
          />
        </div>
      ) : null}

      {stories.length ? (
        <div className="space-y-2">
          {stories.map((story) => (
            <article
              key={story.id}
              className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white/85">
                      {story.title}
                    </h3>
                    {story.value ? (
                      <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] text-violet-200/80">
                        {story.value}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-white/30">
                    {story.company_id ? (
                      <Link
                        href={`/companies/${story.company_id}`}
                        className="text-violet-200/60 transition hover:text-violet-200"
                      >
                        {story.company_name ?? "Company"}
                      </Link>
                    ) : (
                      <span>Reusable story</span>
                    )}
                    {story.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-white/35"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  {story.resume_item_title ? (
                    <div className="mt-2 rounded-xl border border-white/[0.07] bg-black/15 px-3 py-2">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/25">
                        Linked proof · {story.resume_item_title}
                      </p>
                      {story.resume_bullet ? (
                        <p className="mt-1 text-[11px] leading-5 text-white/45">
                          {story.resume_bullet}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-white/25">
                          The linked bullet no longer exists. Re-link this story.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-[10px] text-amber-200/60">
                      Not linked to a resume bullet yet.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <CopyStoryButton story={story} />
                  <details>
                    <summary className="cursor-pointer list-none rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition hover:border-white/20 hover:text-white/75">
                      Edit
                    </summary>
                    <div className="mt-3 w-full min-w-[280px] rounded-2xl border border-white/[0.08] bg-[#0b0716]/95 p-3 sm:min-w-[640px]">
                      <StoryForm
                        story={story}
                        companies={companies}
                        resumeItems={resumeItems}
                      />
                    </div>
                  </details>
                  <form
                    action={deleteStoryAction}
                    onSubmit={(event) => {
                      if (!window.confirm("Delete this story?")) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <input type="hidden" name="story_id" value={story.id} />
                    <button
                      type="submit"
                      className="rounded-full border border-rose-300/15 bg-rose-300/[0.05] px-3 py-1.5 text-[10px] font-medium text-rose-200/60 transition hover:border-rose-300/35 hover:text-rose-200"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </div>

              <details className="mt-2">
                <summary className="cursor-pointer list-none text-[10px] font-medium text-violet-200/60 transition hover:text-violet-200">
                  Read STAR →
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {[
                    ["Situation", story.situation],
                    ["Task", story.task],
                    ["Action", story.action],
                    ["Result", story.result],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-white/[0.07] bg-black/10 px-3 py-2"
                    >
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/25">
                        {label}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-[11px] leading-5 text-white/50">
                        {value || "Unknown — do not invent."}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState>
          No stories yet. Start with one project you can explain end to end, then
          add the company value or Leadership Principle it proves. A story can
          stay partial; it just cannot claim a result you do not have.
        </EmptyState>
      )}
    </div>
  );
}
