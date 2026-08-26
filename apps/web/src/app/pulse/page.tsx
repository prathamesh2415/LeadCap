import { redirect } from "next/navigation";
import { OUTLOOK } from "@/lib/saas/constants";

/** Old Pulse URL — keep so bookmarks still work */
export default function PulseRedirect() {
  redirect(OUTLOOK.href);
}
