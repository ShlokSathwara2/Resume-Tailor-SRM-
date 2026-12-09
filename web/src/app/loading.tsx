export default function Loading() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span className="route-loading__bar" aria-hidden="true" />
      <div className="route-loading__core">
        <span className="route-loading__ring" aria-hidden="true" />
        <p className="route-loading__label">Opening your workspace</p>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
