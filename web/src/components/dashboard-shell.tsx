import type { SessionUser } from "@/lib/types";

import { AppBackdrop } from "./app-backdrop";
import { AppHeader, type CurrentPage } from "./app-header";

export function DashboardShell({
  user,
  current,
  children,
}: {
  user: SessionUser | null;
  current?: CurrentPage;
  children: React.ReactNode;
}) {
  return (
    <div className="dashboard-root relative isolate min-h-screen w-full overflow-x-clip">
      <AppBackdrop />
      <AppHeader user={user} current={current} />
      <main className="dashboard-main relative z-10 w-full">{children}</main>
    </div>
  );
}
