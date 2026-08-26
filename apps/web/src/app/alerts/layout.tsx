import { requireProPage } from "@/lib/saas/require-pro-page";

export default async function AlertsLayout({ children }: { children: React.ReactNode }) {
  await requireProPage("/alerts");
  return children;
}
