import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/motion";
import { EmptyCard, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Leads · DopeOrca Daily" };

const COLUMNS = ["New", "Talking", "Demo", "Won", "Lost"];

export default function LeadsPage() {
  return (
    <>
      <PageHeader eyebrow="Dental clinics · India + US" title="Leads" />
      <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {COLUMNS.map((col) => (
          <StaggerItem key={col}>
            <EmptyCard title={col} note="No leads yet." />
          </StaggerItem>
        ))}
      </Stagger>
    </>
  );
}
