import type { EligibilityStatus } from "./types";

export const eligibilityLabel: Record<EligibilityStatus, string> = {
  eligible: "Eligible",
  borderline: "Borderline",
  not_eligible: "Not eligible",
  unknown: "Unknown",
};

export function eligibilityBadgeClass(status: EligibilityStatus): string {
  switch (status) {
    case "eligible":
      return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
    case "borderline":
      return "border-amber-400/25 bg-amber-400/10 text-amber-200";
    case "not_eligible":
      return "border-rose-400/25 bg-rose-400/10 text-rose-200";
    default:
      return "border-white/10 bg-white/[0.04] text-white/55";
  }
}

export function eligibilityDotClass(status: EligibilityStatus): string {
  switch (status) {
    case "eligible":
      return "bg-emerald-300";
    case "borderline":
      return "bg-amber-300";
    case "not_eligible":
      return "bg-rose-300";
    default:
      return "bg-white/35";
  }
}
