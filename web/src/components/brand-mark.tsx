export function BrandMark({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  return (
    <span
      className={`relative inline-flex ${box} shrink-0 items-center justify-center overflow-hidden border border-white/15 bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_28px_rgba(168,85,247,0.35)]`}
      aria-hidden="true"
    >
      <span className="absolute inset-[1px] rounded-[inherit] bg-[#0b0814]/50" />
      <span className="relative font-mono text-[11px] font-bold tracking-tighter text-white">
        RT
      </span>
    </span>
  );
}
