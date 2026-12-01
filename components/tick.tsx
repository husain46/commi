"use client";

import { motion } from "framer-motion";

// Animated tick box: fills red and draws a chiffon check when ticked.
export function Tick({ checked, size = 28 }: { checked: boolean; size?: number }) {
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{
        scale: checked ? [1, 1.18, 1] : 1,
        backgroundColor: checked ? "#b81104" : "rgba(0,0,0,0)",
        borderColor: checked ? "#b81104" : "#3a3a3f",
      }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{ width: size, height: size }}
      className="relative grid shrink-0 place-items-center rounded-full border-2"
    >
      {/* soft burst ring */}
      <motion.span
        initial={false}
        animate={checked ? { scale: [0.8, 1.9], opacity: [0.45, 0] } : { scale: 0.8, opacity: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
        className="absolute inset-0 rounded-full bg-accent"
      />
      <svg viewBox="0 0 24 24" className="relative h-[60%] w-[60%]" fill="none">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="#fffacd"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.3, delay: checked ? 0.08 : 0, ease: "easeOut" }}
        />
      </svg>
    </motion.span>
  );
}
