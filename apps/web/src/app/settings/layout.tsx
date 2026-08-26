import { requireProPage } from "@/lib/saas/require-pro-page";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireProPage("/settings");
  return children;
}
