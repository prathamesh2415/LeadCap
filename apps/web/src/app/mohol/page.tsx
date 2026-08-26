import { redirect } from "next/navigation";
import { OUTLOOK } from "@/lib/saas/constants";

/** Old Mohol URL — keep so bookmarks still work */
export default function MoholRedirect() {
  redirect(OUTLOOK.href);
}
