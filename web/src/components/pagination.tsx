import Link from "next/link";

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  total: number;
  limit: number;
  prevHref: string | null;
  nextHref: string | null;
};

const linkClass =
  "rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-white/60 transition hover:border-white/20 hover:text-white";
const disabledClass =
  "rounded-lg border border-white/[0.05] px-3 py-1.5 text-xs font-medium text-white/20";

export function Pagination({
  currentPage,
  totalPages,
  total,
  limit,
  prevHref,
  nextHref,
}: PaginationProps) {
  if (totalPages <= 1) {
    return (
      <p className="mt-5 text-center text-[11px] text-white/25">
        {total.toLocaleString("en-IN")} companies · all batches
      </p>
    );
  }

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-xs text-white/35"
    >
      <span>
        Page {currentPage} of {totalPages} ·{" "}
        {(currentPage - 1) * limit + 1}–
        {Math.min(currentPage * limit, total)} of {total.toLocaleString("en-IN")}
      </span>
      <div className="flex items-center gap-2">
        {prevHref ? (
          <Link href={prevHref} className={linkClass}>
            Previous
          </Link>
        ) : (
          <span className={disabledClass}>Previous</span>
        )}
        {nextHref ? (
          <Link href={nextHref} className={linkClass}>
            Next
          </Link>
        ) : (
          <span className={disabledClass}>Next</span>
        )}
      </div>
    </nav>
  );
}
