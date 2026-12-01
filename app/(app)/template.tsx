import { PageTransition } from "@/components/motion";

// A template remounts on every navigation, so each page fades + slides in.
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
