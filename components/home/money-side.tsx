import Link from "next/link";
import { GoalConfetti } from "@/components/goal-confetti";
import { daysBetween } from "@/lib/date";
import { averageDealINR, daysInMonth, daysSilent, goneCold, pipelineByStage } from "@/lib/home";
import { countryInfo, leadValue, leadValueINR, statusLabel } from "@/lib/leads";
import { formatMoney, inrHint, monthLabel, monthOf, toINR } from "@/lib/money";
import { Bar, CountUp } from "./animated";
import { loadHome } from "./load-home";

const card = "rounded-2xl border border-line bg-card p-5 md:p-6";
const title = "text-lg font-semibold tracking-tight text-ink";

// ---------- 5. Goal tracker ----------
export async function GoalSection() {
  const { today, goal, payments, leads, rates } = await loadHome();
  const month = monthOf(today);
  const earned = payments
    .filter((p) => p.status === "paid" && p.paid_date && monthOf(p.paid_date) === month)
    .reduce((n, p) => n + toINR(p.amount, p.currency, rates), 0);
  const need = Math.max(0, goal - earned);
  const daysLeft = daysInMonth(today) - Number(today.slice(8, 10)) + 1;
  const avg = averageDealINR(leads, payments, rates);
  const deals = avg && avg.amount > 0 ? Math.ceil(need / avg.amount) : null;
  const pct = goal > 0 ? earned / goal : 0;
  const reached = goal > 0 && earned >= goal;

  return (
    <section className={card}>
      <GoalConfetti month={month} reached={reached} />
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={title}>Goal · {monthLabel(month, true).split(" ")[0]}</h2>
        <span className="text-sm tabular-nums text-muted">
          {daysLeft} day{daysLeft === 1 ? "" : "s"} left
        </span>
      </div>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
        <CountUp value={Math.round(earned)} format="inr" className={`text-3xl font-semibold tracking-tight ${reached ? "text-chiffon" : "text-ink"}`} />
        <span className="text-sm text-muted">of {formatMoney(goal, "INR")}</span>
      </p>
      <Bar value={pct} hit={reached} className="mt-3 h-2.5" />
      <p className="mt-3 text-sm text-muted">
        {reached ? (
          <span className="font-medium text-chiffon">Goal reached. Alhamdulillah 🎉</span>
        ) : (
          <>
            Need <span className="font-semibold text-chiffon">{formatMoney(Math.round(need), "INR")}</span> more
            {deals !== null && avg ? (
              <>
                {" "}= <span className="font-semibold text-ink">{deals} deal{deals === 1 ? "" : "s"}</span> at your average deal size (
                {formatMoney(Math.round(avg.amount), "INR")}
                {avg.from === "pipeline" ? ", from open leads" : ""})
              </>
            ) : (
              <> · add deal values to leads to see how many deals that is</>
            )}
            {daysLeft > 0 && <> · {formatMoney(Math.ceil(need / daysLeft), "INR")}/day</>}
          </>
        )}
      </p>
    </section>
  );
}

// ---------- 6. Money waiting ----------
export async function MoneyWaitingSection() {
  const { today, leads, payments, rates } = await loadHome();
  const proposals = leads
    .filter((l) => l.status === "proposal")
    .map((l) => ({ lead: l, inr: leadValueINR(l, rates) }))
    .sort((a, b) => b.inr - a.inr);
  const pending = payments
    .filter((p) => p.status === "pending")
    .map((p) => ({ p, inr: toINR(p.amount, p.currency, rates) }))
    .sort((a, b) => (a.p.due_date ?? "9999") < (b.p.due_date ?? "9999") ? -1 : 1);
  const total = proposals.reduce((n, x) => n + x.inr, 0) + pending.reduce((n, x) => n + x.inr, 0);

  return (
    <section className={card}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={title}>Money waiting</h2>
        {total > 0 && <CountUp value={Math.round(total)} format="inr" className="text-sm font-semibold text-chiffon" />}
      </div>

      {proposals.length === 0 && pending.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing waiting. Send a proposal to a hot lead — it&apos;s the fastest way to the goal.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {pending.length > 0 && (
            <Group label="Pending payments" href="/money" count={pending.length}>
              {pending.slice(0, 4).map(({ p }) => {
                const late = p.due_date ? daysBetween(p.due_date, today) : null;
                return (
                  <Row
                    key={p.id}
                    href="/money"
                    name={p.client_name}
                    sub={
                      late === null ? "No due date" : late > 0 ? `Overdue ${late}d` : late === 0 ? "Due today" : `Due in ${-late}d`
                    }
                    subTone={late !== null && late >= 0 ? "warn" : undefined}
                    amount={formatMoney(p.amount, p.currency)}
                    hint={inrHint(p.amount, p.currency, rates)}
                  />
                );
              })}
            </Group>
          )}
          {proposals.length > 0 && (
            <Group label="Open proposals" href="/leads?stage=proposal" count={proposals.length}>
              {proposals.slice(0, 4).map(({ lead }) => {
                const v = leadValue(lead);
                const ago = lead.quote_sent_at ? daysBetween(lead.quote_sent_at, today) : null;
                return (
                  <Row
                    key={lead.id}
                    href={`/leads?lead=${lead.id}`}
                    name={lead.clinic_name}
                    sub={ago === null ? "Proposal sent" : ago === 0 ? "Sent today" : `Sent ${ago}d ago`}
                    subTone={ago !== null && ago >= 7 ? "warn" : undefined}
                    amount={v ? formatMoney(v.amount, v.currency) : "No price"}
                    hint={v ? inrHint(v.amount, v.currency, rates) : null}
                  />
                );
              })}
            </Group>
          )}
        </div>
      )}
    </section>
  );
}

// ---------- 7. Pipeline ----------
export async function PipelineSection() {
  const { leads, rates } = await loadHome();
  const rows = pipelineByStage(leads, rates);
  const max = Math.max(...rows.map((r) => r.valueINR), 1);
  const openValue = rows.filter((r) => r.key !== "won").reduce((n, r) => n + r.valueINR, 0);

  return (
    <section className={card}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={title}>Pipeline</h2>
        <span className="text-sm text-muted">
          <CountUp value={Math.round(openValue)} format="inr" className="font-semibold text-ink" /> open
        </span>
      </div>
      <ul className="mt-4 space-y-1">
        {rows.map((r) => (
          <li key={r.key}>
            <Link
              href={`/leads?stage=${r.key}`}
              className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-card-hover"
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className={r.key === "won" ? "font-medium text-chiffon" : "font-medium text-ink"}>
                  {r.label} <span className="font-normal tabular-nums text-muted">· {r.count}</span>
                </span>
                <span className="tabular-nums text-muted">{r.valueINR > 0 ? formatMoney(Math.round(r.valueINR), "INR") : "—"}</span>
              </span>
              <Bar value={r.valueINR / max} hit={r.key === "won"} className="mt-1.5 h-1.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- 8. Gone cold ----------
export async function GoneColdSection() {
  const { today, leads } = await loadHome();
  const cold = goneCold(leads, today);

  return (
    <section className={card}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={title}>Gone cold</h2>
        {cold.length > 0 && <span className="text-sm tabular-nums text-muted">{cold.length}</span>}
      </div>
      {cold.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No one has gone quiet for 7+ days. 👌</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {cold.slice(0, 5).map((l) => (
            <li key={l.id}>
              <Row
                href={`/leads?lead=${l.id}`}
                name={`${countryInfo(l.country).flag} ${l.clinic_name}`}
                sub={[l.niche, statusLabel(l.status), l.last_contacted_at ? null : "never contacted"].filter(Boolean).join(" · ")}
                amount={`${daysSilent(l, today)}d quiet`}
                hint={null}
              />
            </li>
          ))}
        </ul>
      )}
      {cold.length > 5 && (
        <Link href="/leads" className="mt-3 block text-center text-sm font-medium text-muted transition-colors hover:text-ink">
          +{cold.length - 5} more on Leads
        </Link>
      )}
    </section>
  );
}

// ---------- bits ----------

function Group({ label, href, count, children }: { label: string; href: string; count: number; children: React.ReactNode }) {
  return (
    <div>
      <Link href={href} className="flex items-baseline justify-between px-1 text-[11px] font-medium uppercase tracking-wider text-muted hover:text-ink">
        <span>{label}</span>
        <span className="tabular-nums">{count} →</span>
      </Link>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  );
}

function Row({
  href,
  name,
  sub,
  subTone,
  amount,
  hint,
}: {
  href: string;
  name: string;
  sub: string;
  subTone?: "warn";
  amount: string;
  hint: string | null;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-base/40 px-4 py-2.5 transition-colors hover:bg-card-hover"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-ink">{name}</span>
        <span className={`block truncate text-xs ${subTone === "warn" ? "text-amber" : "text-muted"}`}>{sub}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold tabular-nums text-chiffon">{amount}</span>
        {hint && <span className="block text-[11px] tabular-nums text-muted">{hint}</span>}
      </span>
    </Link>
  );
}

export function CardSkeleton({ rows = 2, tall }: { rows?: number; tall?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading" className={`skeleton ${card}`}>
      <div className="flex items-center justify-between">
        <div className="h-5 w-28 rounded-full bg-line/80" />
        <div className="h-4 w-14 rounded-full bg-line/60" />
      </div>
      <div className="mt-5 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className={`${tall ? "h-24" : "h-14"} rounded-xl bg-line/40`} />
        ))}
      </div>
    </div>
  );
}
