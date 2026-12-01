"use client";

import { AnimatePresence, motion, useAnimate, type Variants } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogoMark } from "@/components/logo";
import { createClient } from "@/lib/supabase/client";

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scope, animate] = useAnimate<HTMLFormElement>();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Wrong email or password."
          : error.message,
      );
      animate(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 });
      setLoading(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="relative w-full max-w-sm"
    >
      <motion.div variants={item} className="mb-8 flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.05 }}
        >
          <LogoMark size={52} />
        </motion.div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink">
          Assalamu alaikum, Shahid
        </h1>
        <p className="mt-2 text-sm text-muted">Sign in to DopeOrca Daily</p>
      </motion.div>

      <motion.div variants={item}>
      <form
        ref={scope}
        onSubmit={handleSubmit}
        className="rounded-2xl border border-line bg-card/90 p-6 shadow-2xl shadow-black/40 backdrop-blur"
      >
        <label className="block">
          <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted">
            Email
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@dopeorca.com"
            className="h-12 w-full rounded-xl border border-line bg-base px-4 text-[15px] text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
        </label>

        <label className="mt-5 block">
          <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted">
            Password
          </span>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-12 w-full rounded-xl border border-line bg-base pl-4 pr-16 text-[15px] text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-3 text-xs font-medium text-muted transition hover:bg-card-hover hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </label>

        <AnimatePresence initial={false}>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 16 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              className="overflow-hidden rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        <motion.button
          type="submit"
          disabled={loading}
          whileHover={{ scale: loading ? 1 : 1.01 }}
          whileTap={{ scale: 0.98 }}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-chiffon shadow-[0_10px_30px_-10px_rgba(184,17,4,0.8)] transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? (
            <>
              <motion.span
                aria-hidden
                className="h-4 w-4 rounded-full border-2 border-chiffon/30 border-t-chiffon"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
              />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </motion.button>
      </form>
      </motion.div>

      <motion.p variants={item} className="mt-6 text-center text-xs text-muted/70">
        Private dashboard · DopeOrca
      </motion.p>
    </motion.div>
  );
}
