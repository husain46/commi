import { APP_NAME } from "@/lib/config";

// Simple brand mark: a red rounded square with a lemon "D".
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-xl bg-accent font-semibold text-chiffon shadow-[0_8px_24px_-8px_rgba(184,17,4,0.7)]"
      style={{ width: size, height: size, fontSize: size * 0.48 }}
    >
      D
    </span>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-ink">DopeOrca</span>
        <span className="block text-xs text-muted">Daily</span>
      </span>
      <span className="sr-only">{APP_NAME}</span>
    </span>
  );
}
