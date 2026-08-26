import { readSession } from "@/lib/saas/session";
import { getUserTradingSettings } from "@/lib/saas/user-settings";
import { DEFAULT_SETTINGS } from "@/lib/presets";
import type { TradingSettings } from "@/lib/api";

/** Prefer per-user Postgres settings; fall back to defaults when logged out / AUTH_DISABLED. */
export async function loadTradingSettings(): Promise<TradingSettings> {
  try {
    if (process.env.AUTH_DISABLED === "1") {
      return { ...DEFAULT_SETTINGS };
    }
    const session = await readSession();
    if (!session) return { ...DEFAULT_SETTINGS };
    return await getUserTradingSettings(session.sub);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
