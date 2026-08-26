import { redirect } from "next/navigation";

/** Alias URL commonly expected by users / footers */
export default function TermsAndConditionsAlias() {
  redirect("/terms");
}
