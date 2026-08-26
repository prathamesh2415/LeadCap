import { createHmac, randomBytes } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE, SESSION_TTL_SECONDS } from "./constants";

export type SessionPayload = {
  sub: string;
  email: string;
  username: string;
  role: string;
  subscribed: boolean;
  subExp: number | null; // unix seconds
};

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    // Edge-safe fallback only for build; runtime APIs still require real secret
    return new TextEncoder().encode(
      process.env.AUTH_SECRET ?? "INSECURE_DEV_SECRET_REPLACE_ME_32CHARS!!",
    );
  }
  return new TextEncoder().encode(secret);
}

export function sessionCookieOptions(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    // Vercel is always HTTPS; also required for Chrome to store the cookie.
    secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    username: payload.username,
    role: payload.role,
    subscribed: payload.subscribed,
    subExp: payload.subExp,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || typeof payload.email !== "string" || typeof payload.username !== "string") {
      return null;
    }
    const subExp = typeof payload.subExp === "number" ? payload.subExp : null;
    const subscribed =
      payload.subscribed === true && (subExp == null || subExp * 1000 > Date.now());
    return {
      sub: payload.sub,
      email: payload.email,
      username: payload.username,
      role: typeof payload.role === "string" ? payload.role : "USER",
      subscribed,
      subExp,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(AUTH_COOKIE, token, sessionCookieOptions());
}

/** Prefer this in Route Handlers — attaches Set-Cookie to the JSON response (Vercel-safe). */
export function applySessionCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set(AUTH_COOKIE, token, sessionCookieOptions());
  return res;
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(AUTH_COOKIE);
}

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(AUTH_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function hashIp(ip: string): string {
  const secret = process.env.AUTH_SECRET ?? "dev-only-not-for-production";
  return createHmac("sha256", secret).update(ip.trim()).digest("hex");
}

export function maskIp(ip: string): string {
  const parts = ip.split(".");
  if (parts.length === 4) return `${parts[0]}.*.*.${parts[3]}`;
  if (ip.includes(":")) {
    const segs = ip.split(":");
    return `${segs[0]}:****:${segs[segs.length - 1] ?? ""}`;
  }
  return "***";
}

export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "0.0.0.0";
  }
  return headers.get("x-real-ip")?.trim() || "0.0.0.0";
}

export function generateAuthSecret(): string {
  return randomBytes(48).toString("base64url");
}

export function subscriptionClaims(sub: {
  status: string;
  currentPeriodEnd: Date | null;
} | null): Pick<SessionPayload, "subscribed" | "subExp"> {
  if (!sub || sub.status !== "ACTIVE" || !sub.currentPeriodEnd) {
    return { subscribed: false, subExp: null };
  }
  const exp = Math.floor(sub.currentPeriodEnd.getTime() / 1000);
  return { subscribed: exp * 1000 > Date.now(), subExp: exp };
}
