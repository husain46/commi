import type { Metadata } from "next";
import { Stagger, StaggerItem } from "@/components/motion";
import { EmptyCard, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Money · DopeOrca Daily" };

export default function MoneyPage() {
  return (
    <>
      <PageHeader eyebrow="This month" title="Money" />
      <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <EmptyCard title="Earned" note="Coming in step 5." />
        </StaggerItem>
        <StaggerItem>
          <EmptyCard title="Goal" note="Coming in step 5." />
        </StaggerItem>
        <StaggerItem>
          <EmptyCard title="Pending" note="Coming in step 5." />
        </StaggerItem>
        <StaggerItem>
          <EmptyCard title="Care plans" note="Coming in step 5." />
        </StaggerItem>
      </Stagger>
    </>
  );
}
