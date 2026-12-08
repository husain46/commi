export function PageHeader({ eyebrow, title }: { eyebrow?: React.ReactNode; title: React.ReactNode }) {
  return (
    <header className="mb-8 md:mb-10">
      {eyebrow && <div className="h-5 text-sm text-muted">{eyebrow}</div>}
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink md:text-4xl">{title}</h1>
    </header>
  );
}

// Calm placeholder card for sections built in later steps.
export function EmptyCard({ title, note }: { title: string; note: string }) {
  return (
    <div className="h-full rounded-2xl border border-line bg-card p-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm text-muted">{note}</p>
      <div className="mt-6 space-y-3">
        <div className="h-3 w-3/4 rounded-full bg-line/70" />
        <div className="h-3 w-1/2 rounded-full bg-line/50" />
      </div>
    </div>
  );
}
