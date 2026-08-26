import { redirect } from "next/navigation";
import { OUTLOOK } from "@/lib/saas/constants";

/** Old Mausam URL — keep so bookmarks still work */
export default function MausamRedirect() {
  redirect(OUTLOOK.href);
}
