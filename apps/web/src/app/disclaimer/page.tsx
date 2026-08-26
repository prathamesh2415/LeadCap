import { BRAND } from "@/lib/saas/constants";
import {
  LegalH2,
  LegalP,
  LegalShell,
  LegalUl,
} from "@/components/legal/LegalShell";

export const metadata = {
  title: `SEBI / Risk Disclaimer · ${BRAND.name}`,
  description: `${BRAND.name} is not SEBI-registered. Investment in securities market is subject to market risks.`,
};

/**
 * Standalone regulatory & market-risk disclaimer for an unregistered SaaS.
 * Linked from Terms, Pricing, Signup, and footer.
 */
export default function DisclaimerPage() {
  return (
    <LegalShell
      title="SEBI & market risk disclaimer"
      subtitle="Mandatory clarity for users in India: we sell software access, not regulated securities services."
    >
      <section className="rounded-2xl border border-down/30 bg-down-soft/40 p-4">
        <LegalH2>We are not registered with SEBI</LegalH2>
        <LegalP>
          <strong>{BRAND.legalName}</strong> / <strong>{BRAND.name}</strong> is{" "}
          <strong>not registered</strong> with the Securities and Exchange Board of India (SEBI) as:
        </LegalP>
        <LegalUl
          items={[
            "Investment Adviser (SEBI Investment Advisers Regulations)",
            "Research Analyst (SEBI Research Analysts Regulations)",
            "Stock Broker / Trading Member",
            "Portfolio Manager",
            "Merchant Banker, Depository Participant, or any other SEBI intermediary category",
          ]}
        />
        <LegalP>
          Therefore we <strong>do not</strong> claim to offer SEBI-regulated investment advisory,
          research analyst, broking, or portfolio management services. Fees you pay are for{" "}
          <strong>SaaS software access</strong> only.
        </LegalP>
      </section>

      <section>
        <LegalH2>Investment in securities market is subject to market risks</LegalH2>
        <LegalP>
          Read all related documents carefully before investing. The securities market is volatile.
          You may lose money. {BRAND.name} does not guarantee any return or performance.
        </LegalP>
      </section>

      <section>
        <LegalH2>No advice, no recommendation, no solicitation</LegalH2>
        <LegalUl
          items={[
            "Screeners, “setups”, buy zones, stops, targets, Stage labels, heatmaps, and “Buy/Wait/Cash” style outputs are automated/educational tool results — not personalised advice.",
            "Nothing on the Service is an offer, solicitation, or recommendation to buy, sell, or hold any security.",
            "We do not consider your financial situation, investment objectives, or risk tolerance as a registered adviser would.",
            "Always consult an independently SEBI-registered Investment Adviser / your own professionals if you need regulated advice.",
          ]}
        />
      </section>

      <section>
        <LegalH2>Educational &amp; technology positioning</LegalH2>
        <LegalP>
          Content may reference common technical analysis and trend-following concepts for learning.
          {BRAND.name} is <strong>not affiliated with or endorsed by</strong> NSE, BSE, or SEBI.
        </LegalP>
      </section>

      <section>
        <LegalH2>Your obligations</LegalH2>
        <LegalUl
          items={[
            "You are solely responsible for trading and investment decisions and for compliance with your broker and applicable law.",
            "Do not interpret our SaaS as a substitute for due diligence or registered advice.",
            "If you are unsure whether a tool/output is suitable, do not trade based on it.",
          ]}
        />
      </section>

      <section>
        <LegalH2>Related documents</LegalH2>
        <LegalP>
          <a className="text-brand underline" href="/terms">
            Terms &amp; Conditions
          </a>
          {" · "}
          <a className="text-brand underline" href="/privacy">
            Privacy Policy
          </a>
          {" · "}
          <a className="text-brand underline" href="/pricing">
            Pricing
          </a>
        </LegalP>
        <LegalP>
          Contact:{" "}
          <a className="text-brand underline" href={`mailto:${BRAND.supportEmail}`}>
            {BRAND.supportEmail}
          </a>
        </LegalP>
      </section>
    </LegalShell>
  );
}
