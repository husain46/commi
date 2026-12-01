"use client";

import { motion } from "framer-motion";
import { useEffect } from "react";

const spring = { type: "spring", stiffness: 380, damping: 38 } as const;

// Right-hand panel (full width on phones). Render inside <AnimatePresence>.
// Esc closes it, and the page behind doesn't scroll while it's open.
export function SlideOver({
  label,
  onClose,
  children,
  wide,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50">
      <motion.div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={label}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={spring}
        className={`absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-card ${
          wide ? "sm:max-w-lg" : "sm:max-w-md"
        }`}
      >
        {children}
      </motion.aside>
    </div>
  );
}

export function PanelHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="min-w-0">
        <h2 className="truncate text-lg font-semibold tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs font-medium text-chiffon">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-base hover:text-ink"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

// Delete (two taps) on the left, Cancel + primary on the right.
export function PanelFooter({
  saving,
  canSave,
  saveLabel,
  onCancel,
  onDelete,
  confirmDelete,
}: {
  saving: boolean;
  canSave: boolean;
  saveLabel: string;
  onCancel: () => void;
  onDelete?: () => void;
  confirmDelete?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
      {onDelete && (
        <motion.button
          type="button"
          onClick={onDelete}
          disabled={saving}
          whileTap={{ scale: 0.96 }}
          className={`h-11 rounded-xl px-4 text-sm font-medium transition-colors disabled:opacity-40 ${
            confirmDelete ? "bg-accent/15 text-accent-soft" : "text-muted hover:text-accent-soft"
          }`}
        >
          {confirmDelete ? "Tap again to delete" : "Delete"}
        </motion.button>
      )}
      <div className="ml-auto flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink"
        >
          Cancel
        </button>
        <motion.button
          type="submit"
          whileTap={{ scale: 0.96 }}
          disabled={saving || !canSave}
          className="h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
        >
          {saving ? "Saving…" : saveLabel}
        </motion.button>
      </div>
    </div>
  );
}
