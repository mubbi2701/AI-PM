import { ControlCenter } from "../components/ControlCenter";

export function DashboardPage() {
  return (
    <ControlCenter
      userEmail="pm-demo@agency.local"
      authMode="local-demo-workspace"
    />
  );
}
