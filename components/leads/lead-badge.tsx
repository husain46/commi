import type { LeadBadge } from "@/lib/activity";

const STYLE: Record<LeadBadge, { label: string; className: string }> = {
  "your-move": { label: "Your move", className: "bg-accent text-chiffon" },
  overdue: { label: "Overdue", className: "bg-amber/15 text-amber" },
  waiting: { label: "Waiting on them", className: "bg-line/80 text-muted" },
};

// Your move (red) · Overdue (amber) · Waiting on them (grey)
export function LeadBadgeChip({ badge, detail }: { badge: LeadBadge; detail?: string }) {
  const s = STYLE[badge];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.className}`}
    >
      {s.label}
      {detail && <span className="ml-1 font-medium opacity-80">· {detail}</span>}
    </span>
  );
}
