"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { deleteResumeItemAction } from "@/app/resume/actions";
import {
  KIND_LABELS,
  ResumeItemCard,
} from "@/components/resume-item-card";
import { ResumeItemForm } from "@/components/resume-item-form";
import type {
  ResumeCatalogGroup,
  ResumeItem,
  ResumeKind,
} from "@/lib/types";

const GROUPS: {
  kind: ResumeKind;
  description: string;
}[] = [
  { kind: "education", description: "Degree, coursework and graduation month." },
  { kind: "experience", description: "Internships, leadership and delivery." },
  { kind: "project", description: "Shipped work with a repository or demo." },
  { kind: "research", description: "Papers, experiments and findings." },
  { kind: "achievement", description: "Awards, ranks and external proof." },
  { kind: "certification", description: "Verified credentials and courses." },
];

type EditorState = {
  item: ResumeItem | null;
} | null;

export function ResumeItems({
  items,
  catalog,
}: {
  items: ResumeItem[];
  catalog: ResumeCatalogGroup[];
}) {
  const router = useRouter();
  const [editor, setEditor] = useState<EditorState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [, startDelete] = useTransition();

  const grouped = GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.kind === group.kind),
  })).filter((group) => group.items.length > 0);

  function scrollToEditor() {
    requestAnimationFrame(() => {
      document
        .getElementById("resume-editor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function handleDelete(item: ResumeItem) {
    const confirmed = window.confirm(
      `Delete “${item.title}”? This removes it from the master resume and all archetype checks.`,
    );
    if (!confirmed) return;

    setActionError(null);
    setNotice(null);
    setDeletingId(item.id);
    startDelete(async () => {
      const result = await deleteResumeItemAction(item.id);
      setDeletingId(null);
      if (result.error) {
        setActionError(result.error);
        return;
      }
      setNotice(`Deleted “${item.title}”.`);
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="resume-items-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Proof bank</p>
          <h2
            id="resume-items-heading"
            className="mt-1 text-xl font-semibold tracking-tight text-white"
          >
            Master resume items
          </h2>
          <p className="mt-1 text-[11px] text-white/30">
            {items.length} item{items.length === 1 ? "" : "s"} across{" "}
            {grouped.length} categor{grouped.length === 1 ? "y" : "ies"}. Edit
            once, tailor per role later.
          </p>
        </div>
        {!editor ? (
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setActionError(null);
              setEditor({ item: null });
              scrollToEditor();
            }}
            className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.22)] transition hover:brightness-110"
          >
            + Add item
          </button>
        ) : null}
      </div>

      {actionError ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {actionError}
        </p>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
        >
          {notice}
        </p>
      ) : null}

      {editor ? (
        <div id="resume-editor" className="mt-5 scroll-mt-24">
          <ResumeItemForm
            key={editor.item?.id ?? "new"}
            item={editor.item}
            catalog={catalog}
            onSaved={() => {
              setEditor(null);
              setNotice(
                editor.item ? "Resume item updated." : "Resume item added.",
              );
            }}
            onCancel={() => setEditor(null)}
          />
        </div>
      ) : null}

      <div className="mt-7 space-y-8">
        {grouped.length ? (
          grouped.map((group) => (
            <section key={group.kind} aria-labelledby={`group-${group.kind}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.07] pb-2">
                <div className="flex items-baseline gap-2.5">
                  <h3
                    id={`group-${group.kind}`}
                    className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65"
                  >
                    {KIND_LABELS[group.kind]}
                  </h3>
                  <span className="font-mono text-[10px] text-white/25">
                    {group.items.length}
                  </span>
                </div>
                <p className="text-[10px] text-white/25">
                  {group.description}
                </p>
              </div>
              <div className="mt-3 grid gap-3">
                {group.items.map((item) => (
                  <ResumeItemCard
                    key={item.id}
                    item={item}
                    deleting={deletingId === item.id}
                    onEdit={() => {
                      setNotice(null);
                      setActionError(null);
                      setEditor({ item });
                      scrollToEditor();
                    }}
                    onDelete={() => handleDelete(item)}
                  />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-10 text-center">
            <p className="text-sm font-medium text-white/65">
              The proof bank is empty.
            </p>
            <p className="mt-1 text-xs text-white/30">
              Add an education item or project to start the master resume.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
