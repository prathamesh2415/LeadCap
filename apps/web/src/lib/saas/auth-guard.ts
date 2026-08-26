import { NextResponse } from "next/server";
import {
  readSession,
  signSession,
  setSessionCookie,
  subscriptionClaims,
  type SessionPayload,
} from "./session";
import { getUserAccess } from "./subscription";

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

export type CurrentAccess = {
  authenticated: boolean;
  subscribed: boolean;
  session: SessionPayload | null;
  access: Awaited<ReturnType<typeof getUserAccess>>;
};

/**
 * Postgres is the source of truth for Pro. If the login cookie is stale
 * (Pro activated after login), rewrite the cookie to match the database.
 */
export async function getCurrentAccess(opts?: {
  persistCookie?: boolean;
}): Promise<CurrentAccess> {
  const empty: CurrentAccess = {
    authenticated: false,
    subscribed: false,
    session: null,
    access: null,
  };
  if (authDisabled()) return empty;
  const session = await readSession();
  if (!session) return empty;
  const access = await getUserAccess(session.sub);
  if (!access) return empty;
  const claims = subscriptionClaims(access.subscription);
  if (
    opts?.persistCookie &&
    (session.subscribed !== claims.subscribed || session.subExp !== claims.subExp)
  ) {
    const token = await signSession({
      sub: session.sub,
      email: access.user.email,
      username: access.user.username,
      role: access.user.role,
      ...claims,
    });
    await setSessionCookie(token);
  }
  return {
    authenticated: true,
    subscribed: access.subscribed,
    session,
    access,
  };
}

export async function requirePro(): Promise<
  { ok: true; session: SessionPayload } | { ok: false; response: NextResponse }
> {
  const gate = await requireSession();
  if (!gate.ok) return gate;
  const access = await getUserAccess(gate.session.sub);
  if (!access?.subscribed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "RupeeRisk Pro subscription required", code: "SUBSCRIPTION_REQUIRED" },
        { status: 402 },
      ),
    };
  }
  return gate;
}
