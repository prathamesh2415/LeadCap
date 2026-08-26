/** RupeeRisk — NSE stock-market decision desk */
export const BRAND = {
  name: "RupeeRisk",
  legalName: "RupeeRisk",
  tagline: "risk hai toh ishq hai",
  shortTagline: "risk hai toh ishq hai",
  segment: "Full NSE stock market",
  iconPath: "/brand/rupeerisk-icon.png",
  wordmarkPath: "/brand/rupeerisk-wordmark.png",
  /** Public contact for legal / privacy / grievance (update before production) */
  supportEmail: process.env.SUPPORT_EMAIL?.trim() || "support@rupeerisk.local",
  /** Optional WhatsApp for beta / support (digits with country code, no +) */
  supportWhatsApp: process.env.SUPPORT_WHATSAPP?.trim() || "",
  jurisdiction: "India",
  governingLaw: "Laws of India",
  gstin: process.env.SELLER_GSTIN?.trim() || "",
  gstRatePct: Number(process.env.GST_RATE_PCT ?? "18"),
} as const;

export function getSupportEmail(): string {
  return process.env.SUPPORT_EMAIL?.trim() || BRAND.supportEmail;
}

export function getSupportWhatsApp(): string {
  return process.env.SUPPORT_WHATSAPP?.trim() || BRAND.supportWhatsApp;
}

/** Product catalog — RupeeRisk Pro subscription SKU */
export const PLAN = {
  code: "RUPEERISK_99_MONTHLY",
  name: "RupeeRisk Pro",
  tagline: "Live buy zone, stop-loss & rupee risk — full stock-market desk",
  amountInr: 99,
  currency: "INR",
  periodDays: 30,
  maxIps: 3,
} as const;

export const AUTH_COOKIE = "rupeerisk_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

/** Free market-climate page (was Pulse / Mausam / Mohol) */
export const OUTLOOK = {
  name: "Market Outlook",
  shortName: "Outlook",
  href: "/outlook",
  blurb: "Today’s NSE outlook — Nifty stage, breadth, and sector heat",
} as const;
