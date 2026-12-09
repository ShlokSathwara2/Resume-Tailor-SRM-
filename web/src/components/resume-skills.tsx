import type { ResumeSkillGroup } from "@/lib/types";

function LevelMeter({ level }: { level: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`Level ${level} of 4`}
    >
      {[1, 2, 3, 4].map((step) => (
        <span
          key={step}
          className={`h-1.5 w-1 rounded-sm ${
            step <= level
              ? "bg-violet-300/80 shadow-[0_0_6px_rgba(196,181,253,0.35)]"
              : "bg-white/[0.08]"
          }`}
        />
      ))}
    </span>
  );
}

export function ResumeSkills({ groups }: { groups: ResumeSkillGroup[] }) {
  const skillCount = groups.reduce(
    (total, group) => total + group.skills.length,
    0,
  );

  return (
    <section aria-labelledby="skills-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Derived view</p>
          <h2
            id="skills-heading"
            className="mt-1 text-xl font-semibold tracking-tight text-white"
          >
            Master skills
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-white/30">
            Grouped by role-relevant category. Each level is the strongest
            self-assessment attached to any proof item.
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] text-white/30">
          {skillCount} skills with evidence
        </span>
      </div>

      {groups.length ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => (
            <article
              key={group.category}
              className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.13em] text-white/60">
                  {group.category}
                </h3>
                <span className="font-mono text-[9px] text-white/25">
                  {group.skills.length}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {group.skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="flex items-center justify-between gap-3"
                    title={`${skill.name}: L${skill.level}, used in ${skill.item_count} item${skill.item_count === 1 ? "" : "s"}`}
                  >
                    <span className="min-w-0 truncate text-xs text-white/50">
                      {skill.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-[9px] text-violet-200/60">
                        L{skill.level}
                      </span>
                      <LevelMeter level={skill.level} />
                    </span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-xs text-white/30">
          Add skills to an item and the grouped master list will appear here.
        </div>
      )}
    </section>
  );
}
