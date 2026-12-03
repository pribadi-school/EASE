import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listCheatingReports } from "@/lib/db/repos/cheating";
import { PageHeader } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { CheatingList } from "./cheating-list";

export default async function CheatingInbox({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listCheatingReports(getDb());
  const open = list.filter((r) => r.status === "new").length;
  return (
    <>
      <PageHeader title="Cheating reports" subtitle={`${open} new, ${list.length} in total. Who reported is shown only here, to you.`} />
      <Flash msg={sp.msg} err={sp.err} />
      <CheatingList list={list} />
    </>
  );
}
