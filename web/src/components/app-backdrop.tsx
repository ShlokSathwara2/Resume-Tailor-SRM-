export function AppBackdrop() {
  return (
    <div className="dashboard-backdrop" aria-hidden="true">
      <div className="dashboard-backdrop__grid" />
      <div className="dashboard-backdrop__aurora" />
      <span className="dashboard-backdrop__orb dashboard-backdrop__orb--a" />
      <span className="dashboard-backdrop__orb dashboard-backdrop__orb--b" />
      <span className="dashboard-backdrop__orb dashboard-backdrop__orb--c" />
      <span className="dashboard-backdrop__beam" />
      <div className="dashboard-backdrop__noise" />
    </div>
  );
}
