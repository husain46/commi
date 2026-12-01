"use client";

import { MotionConfig } from "framer-motion";

// reducedMotion="user" → Framer Motion skips movement when the
// device has "reduce motion" turned on.
export function Providers({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
