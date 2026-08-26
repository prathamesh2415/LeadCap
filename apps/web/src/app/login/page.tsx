import { Suspense } from "react";
import LoginForm from "./LoginForm";

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-soft">Loading…</p>}>
      <LoginForm />
    </Suspense>
  );
}
