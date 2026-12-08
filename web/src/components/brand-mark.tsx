export function BrandMark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      className={`brand-mark ${size === "sm" ? "brand-mark--sm" : ""}`}
      aria-hidden="true"
    >
      <span className="brand-mark__ring" />
      <span className="brand-mark__core" />
      <span className="brand-mark__spark" />
      <span className="brand-mark__text">RT</span>
    </span>
  );
}
