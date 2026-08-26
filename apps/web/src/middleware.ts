import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/saas/constants";
import { verifySessionToken } from "@/lib/saas/session";

const PUBLIC_EXACT = new Set([
  "/",
  "/login",
  "/signup",
  "/subscribe",
  "/pricing",
  "/terms",
  "/terms-and-conditions",
  "/privacy",
  "/disclaimer",
  "/forgot-password",
  "/reset-password",
  "/access-denied",
  "/pulse",
  "/mausam",
  "/mohol",
  "/outlook",
  "/welcome",
  "/setups",
]);

const PUBLIC_PREFIXES = [
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/forgot-password",
  "/api/payments/webhook",
  "/api/analytics/event",
  "/api/cron/",
  "/api/market-health",
  "/api/sectors/heatmap",
  "/api/data/freshness",
  "/api/ops/health",
  "/api/news/",
  "/api/commodities",
  "/api/index/",
  "/api/ohlcv/",
  "/_next",
  "/favicon",
  "/brand",
];

const NON_SUB_ALLOWED_PREFIXES = [
  "/pulse",
  "/mausam",
  "/mohol",
  "/outlook",
  "/setups",
  "/welcome",
  "/subscribe",
  "/pricing",
  "/billing",
  "/terms",
  "/terms-and-conditions",
  "/privacy",
  "/disclaimer",
  "/api/payments/",
  "/api/billing",
  "/api/auth/me",
  "/api/auth/logout",
  "/api/account/",
  "/api/market-health",
  "/api/sectors/heatmap",
  "/api/data/freshness",
  "/api/analytics/",
  "/api/news/",
  "/api/commodities",
  "/api/index/",
  "/api/ohlcv/",
];

function isPublic(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

function isNonSubAllowed(pathname: string): boolean {
  return NON_SUB_ALLOWED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p),
  );
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (process.env.AUTH_DISABLED === "1") {
    return NextResponse.next();
  }

  if (isPublic(pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const session = await verifySessionToken(token);
  if (!session) {
    const res = pathname.startsWith("/api/")
      ? NextResponse.json({ error: "Session expired" }, { status: 401 })
      : NextResponse.redirect(new URL("/login", req.url));
    res.cookies.delete(AUTH_COOKIE);
    return res;
  }

  if (pathname.startsWith("/ops") && session.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/today", req.url));
  }

  // Pages: do not trust a stale JWT for Pro. HTML can load; /api/auth/me
  // rewrites the cookie from Postgres. Keep API paywall on the cookie for now.
  if (!session.subscribed && !isNonSubAllowed(pathname) && pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "RupeeRisk Pro subscription required", code: "SUBSCRIPTION_REQUIRED" },
      { status: 402 },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
