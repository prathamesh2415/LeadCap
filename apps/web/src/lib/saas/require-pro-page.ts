import { redirect } from "next/navigation";
import { getCurrentAccess } from "@/lib/saas/auth-guard";

/** Server pages: send unpaid users to subscribe, guests to login. */
export async function requireProPage(nextPath: string): Promise<void> {
  const current = await getCurrentAccess();
  if (!current.authenticated) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (!current.subscribed) {
    redirect(`/subscribe?next=${encodeURIComponent(nextPath)}`);
  }
}
