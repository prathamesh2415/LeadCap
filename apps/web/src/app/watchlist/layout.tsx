import { requireProPage } from "@/lib/saas/require-pro-page";

export default async function ProSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireProPage("/today");
  return children;
}
