"use client";

import { motion } from "framer-motion";
import { useState } from "react";

// One tap → downloads dopeorca-backup-<date>.zip (leads, activities, payments as CSV).
export function BackupButton({ className = "" }: { className?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  async function download() {
    if (state === "busy") return;
    setState("busy");
    try {
      const res = await fetch("/api/backup", { cache: "no-store" });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const name =
        /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "dopeorca-backup.zip";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className={`flex flex-col items-start gap-1 sm:items-end ${className}`}>
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={download}
        disabled={state === "busy"}
        className="flex h-11 items-center gap-2 rounded-xl border border-line bg-base px-4 text-sm font-semibold text-chiffon transition-colors hover:border-accent hover:bg-accent/15 disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
        {state === "busy" ? "Preparing…" : "Download backup"}
      </motion.button>
      {state === "done" && <span className="text-xs text-muted">Saved. Keep it somewhere safe.</span>}
      {state === "error" && <span role="alert" className="text-xs text-accent-soft">Couldn&apos;t make the backup — try again.</span>}
    </div>
  );
}
