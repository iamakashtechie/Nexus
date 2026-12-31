import { WorkspaceProvider } from "@/components/workspace/WorkspaceProvider";
import "./notes/workspace.css";
import "./workspace-mobile.css";
import { SessionGuard } from "@/components/SessionGuard";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionGuard>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </SessionGuard>
  );
}
