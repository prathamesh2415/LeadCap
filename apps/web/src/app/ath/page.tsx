import { AthDesk } from "@/components/AthDesk";
import { requireProPage } from "@/lib/saas/require-pro-page";

export const dynamic = "force-dynamic";

export default async function AthPage() {
  await requireProPage("/ath");
  return <AthDesk />;
}
