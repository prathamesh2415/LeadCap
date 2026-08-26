import { NextResponse } from "next/server";
import { readSession, type SessionPayload } from "./session";

export async function requireSession(): Promise<
  { ok: true; session: SessionPayload } | { ok: false; response: NextResponse }
> {
  if (process.env.AUTH_DISABLED === "1") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Auth is disabled (AUTH_DISABLED=1). Set AUTH_DISABLED=0 after Postgres is ready." },
        { status: 503 },
      ),
    };
  }
  const session = await readSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { ok: true, session };
}

export async function requireAdmin(): Promise<
  { ok: true; session: SessionPayload } | { ok: false; response: NextResponse }
> {
  const gate = await requireSession();
  if (!gate.ok) return gate;
  if (gate.session.role !== "ADMIN") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Admin only" }, { status: 403 }),
    };
  }
  return gate;
}

/** Dev-mode fake user when AUTH_DISABLED — never used for payments. */
export function authDisabled(): boolean {
  return process.env.AUTH_DISABLED === "1";
}
