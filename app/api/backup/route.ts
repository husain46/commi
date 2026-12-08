import type { SupabaseClient } from "@supabase/supabase-js";
import { makeZip, toCSV } from "@/lib/backup";
import { todayISO } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

type Row = Record<string, unknown>;

// Every row of a table (Supabase returns max 1000 per request → page through).
async function fetchAll(supabase: SupabaseClient, table: string, order: string) {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(order, { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) return rows;
  }
}

// Column order: the preferred ones first, then anything else the table has (user_id left out).
function columns(rows: Row[], first: string[]) {
  const all = new Set<string>(first);
  for (const r of rows) for (const k of Object.keys(r)) all.add(k);
  all.delete("user_id");
  return [...all];
}

// GET /api/backup → dopeorca-backup-YYYY-MM-DD.zip with leads.csv, activities.csv, payments.csv.
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return new Response("Not signed in", { status: 401 });

  try {
    const [leads, activities, payments] = await Promise.all([
      fetchAll(supabase, "leads", "created_at"),
      fetchAll(supabase, "activities", "created_at"),
      fetchAll(supabase, "payments", "created_at"),
    ]);

    // Activities are easier to read with the business name next to them.
    const nameById = new Map(leads.map((l) => [l.id as string, l.clinic_name as string]));
    const acts = activities.map((a) => ({ ...a, business_name: nameById.get(a.lead_id as string) ?? "" }));

    const today = todayISO();
    const zip = makeZip([
      {
        name: "leads.csv",
        text: toCSV(leads, columns(leads, ["id", "clinic_name", "doctor_name", "phone", "email", "country", "city", "niche", "status"])),
      },
      {
        name: "activities.csv",
        text: toCSV(acts, columns(acts, ["created_at", "business_name", "type", "note", "lead_id", "id"])),
      },
      {
        name: "payments.csv",
        text: toCSV(payments, columns(payments, ["client_name", "amount", "currency", "type", "status", "due_date", "paid_date"])),
      },
    ]);

    return new Response(zip, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="dopeorca-backup-${today}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response(`Backup failed: ${e instanceof Error ? e.message : "unknown error"}`, { status: 500 });
  }
}
