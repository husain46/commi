"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LogoutIcon } from "./nav-icons";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (compact) {
    return (
      <motion.button
        type="button"
        onClick={logout}
        disabled={loading}
        whileTap={{ scale: 0.9 }}
        aria-label="Log out"
        className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-card text-muted transition-colors hover:text-ink disabled:opacity-50"
      >
        <LogoutIcon />
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={logout}
      disabled={loading}
      whileTap={{ scale: 0.98 }}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-card hover:text-ink disabled:opacity-50"
    >
      <LogoutIcon />
      {loading ? "Logging out…" : "Log out"}
    </motion.button>
  );
}
