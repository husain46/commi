"use client"; // Error boundaries must be Client Components

import { motion } from "framer-motion";
import { useEffect } from "react";

// Calm fallback if a page crashes (e.g. the network drops mid-load).
// The sidebar / bottom nav stay usable; "Try again" re-renders just this page.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto mt-10 max-w-md rounded-2xl border border-line bg-card p-6 text-center md:mt-20"
      role="alert"
    >
      <h1 className="text-lg font-semibold tracking-tight text-ink">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">
        Usually a dropped connection. Your saved data is safe.
      </p>
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={() => retry()}
        className="mt-5 h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft"
      >
        Try again
      </motion.button>
    </motion.div>
  );
}
