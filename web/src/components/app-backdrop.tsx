export function AppBackdrop() {
  return (
    <div className="dashboard-backdrop" aria-hidden="true">
      <div className="dashboard-backdrop__grid" />
      <div className="dashboard-backdrop__aurora" />
      <div className="dashboard-backdrop__aurora dashboard-backdrop__aurora--reverse" />
      <div className="dashboard-backdrop__stars" />
      <span className="dashboard-backdrop__orb dashboard-backdrop__orb--a" />
      <span className="dashboard-backdrop__orb dashboard-backdrop__orb--b" />
      <span className="dashboard-backdrop__orb dashboard-backdrop__orb--c" />
      <span className="dashboard-backdrop__beam" />
      <span className="dashboard-backdrop__orbit" />
      <span className="dashboard-backdrop__sweep" />
      <div className="dashboard-backdrop__noise" />
    </div>
  );
}
