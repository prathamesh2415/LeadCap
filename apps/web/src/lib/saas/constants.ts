/** LeadCap — NSE stock-market decision desk */
export const BRAND = {
  name: "LeadCap",
  legalName: "LeadCap Markets",
  tagline: "Clear stock-market decisions — trend, risk, and setups",
  shortTagline: "Know what to buy. Know when to wait.",
  segment: "Full NSE stock market",
  iconPath: "/brand/leadcap-icon.png",
  wordmarkPath: "/brand/leadcap-wordmark.png",
  /** Public contact for legal / privacy / grievance (update before production) */
  supportEmail: "support@leadcap.local",
  jurisdiction: "India",
  governingLaw: "Laws of India",
} as const;

/** Product catalog — LeadCap Pro subscription SKU */
export const PLAN = {
  code: "LEADCAP_99_MONTHLY",
  name: "LeadCap Pro",
  tagline: "Live buy zone, stop-loss & rupee risk — full stock-market desk",
  amountInr: 99,
  currency: "INR",
  periodDays: 30,
  maxIps: 3,
} as const;

export const AUTH_COOKIE = "leadcap_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days
