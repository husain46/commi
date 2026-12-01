import { AppShell } from "@/components/app-shell";

// Every page in this folder is protected by proxy.ts and wrapped in the app shell.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
