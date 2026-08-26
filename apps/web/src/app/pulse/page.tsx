import { redirect } from "next/navigation";
import { MAUSAM } from "@/lib/saas/constants";

/** Old Pulse URL — keep so bookmarks still work */
export default function PulseRedirect() {
  redirect(MAUSAM.href);
}
