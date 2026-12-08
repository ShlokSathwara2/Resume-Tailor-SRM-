import { AppBackdrop } from "./app-backdrop";
import { AppHeader, type CurrentPage } from "./app-header";

export function DashboardShell({
  email,
  current = "companies",
  children,
}: {
  email: string | null;
  current?: CurrentPage;
  children: React.ReactNode;
}) {
  return (
    <div className="dashboard-root relative isolate min-h-screen w-full overflow-x-clip">
      <AppBackdrop />
      <AppHeader email={email} current={current} />
      <main className="dashboard-main relative z-10 w-full">{children}</main>
    </div>
  );
}
