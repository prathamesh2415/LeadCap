import Link from "next/link";

export default function AccessDeniedPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="font-display text-3xl">Sign-in blocked on this network</h1>
      <p className="mt-3 text-slate-body">
        This account is already active on other networks. Sign in from a usual device, then clear
        registered devices in Settings if you changed home or office connection.
      </p>
      <Link href="/login" className="btn-primary mt-6 inline-flex">
        Back to login
      </Link>
    </div>
  );
}
