import { BRAND, PLAN } from "@/lib/saas/constants";
import {
  LegalH2,
  LegalH3,
  LegalP,
  LegalShell,
  LegalUl,
} from "@/components/legal/LegalShell";

export const metadata = {
  title: `Terms & Conditions · ${BRAND.name}`,
  description: `Terms & Conditions for ${BRAND.name} SaaS — not a SEBI-registered intermediary.`,
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms & Conditions"
      subtitle={`Agreement for use of the ${BRAND.name} software-as-a-service (SaaS) product. Please read carefully before creating an account or paying for Pro.`}
    >
      <section className="rounded-2xl border border-down/25 bg-down-soft/30 p-4">
        <LegalH2>Important — not SEBI-registered</LegalH2>
        <LegalP>
          <strong>{BRAND.legalName}</strong> (“we”, “us”, “our”) operates <strong>{BRAND.name}</strong>{" "}
          as a <strong>technology SaaS product</strong>. We are{" "}
          <strong>not registered with the Securities and Exchange Board of India (SEBI)</strong> as
          an Investment Adviser, Research Analyst, Stock Broker, Portfolio Manager, Merchant Banker,
          Depository Participant, or any other SEBI-registered intermediary.
        </LegalP>
        <LegalP>
          Nothing on the Service constitutes investment advice, stock recommendation, research
          report for the purpose of the SEBI (Research Analysts) Regulations, portfolio management,
          or an offer/solicitation to buy or sell securities. You use the software at your own risk
          as a <strong>self-directed</strong> user.
        </LegalP>
      </section>

      <section>
        <LegalH2>1. Acceptance of terms</LegalH2>
        <LegalP>
          By accessing {BRAND.name}, creating an account, clicking “accept”, or paying for Pro, you
          agree to these Terms &amp; Conditions, our{" "}
          <a className="text-brand underline" href="/privacy">
            Privacy Policy
          </a>
          , and our{" "}
          <a className="text-brand underline" href="/disclaimer">
            SEBI / Risk Disclaimer
          </a>{" "}
          (together, the “Agreement”). If you do not agree, do not use the Service.
        </LegalP>
        <LegalP>
          You represent that you are at least 18 years of age and competent to contract under the
          Indian Contract Act, 1872, and that you will use the Service only in compliance with
          applicable Indian law.
        </LegalP>
      </section>

      <section>
        <LegalH2>2. Nature of the product (SaaS only)</LegalH2>
        <LegalP>
          {BRAND.name} is a <strong>hosted software tool</strong> that may display market data,
          charts, screeners, checklists, paper-trading journals, and educational content on trend and
          risk concepts. LeadCap is <strong>not affiliated with, endorsed by, or partnered
          with</strong> any exchange or regulatory body.
        </LegalP>
        <LegalH3>2.1 What we provide</LegalH3>
        <LegalUl
          items={[
            "Access to software features (e.g. Market Pulse, screeners, setups, paper practice) as described on the site",
            "Account, subscription, and billing administration for the SaaS",
            "Educational / informational framing of technical concepts",
          ]}
        />
        <LegalH3>2.2 What we do not provide</LegalH3>
        <LegalUl
          items={[
            "Personalised investment advice tailored to your financial situation, goals, or risk profile within the meaning of SEBI Investment Adviser regulations",
            "Research analyst services or “buy/sell/hold” recommendations as a SEBI-registered Research Analyst",
            "Portfolio management, discretionary or non-discretionary fund management",
            "Stock broking, order routing, demat, KYC for trading, or execution of trades",
            "Guarantee of profits, returns, accuracy of data, or suitability of any idea",
            "Tax, legal, or accounting advice",
          ]}
        />
        <LegalP>
          Any “Buy / Wait / Cash”, setup levels, stop-loss, targets, or rupee-risk figures shown by
          the software are <strong>algorithmic / educational outputs of a tool</strong>, not advice
          from a registered intermediary. You alone decide whether to act.
        </LegalP>
      </section>

      <section>
        <LegalH2>3. No client–adviser relationship</LegalH2>
        <LegalP>
          Use of {BRAND.name} does <strong>not</strong> create an investment adviser–client,
          research analyst–client, broker–client, or fiduciary relationship under SEBI regulations
          or otherwise. You are a <strong>subscriber to software</strong>, not a client of a
          regulated securities intermediary.
        </LegalP>
      </section>

      <section>
        <LegalH2>4. Market risk &amp; your responsibility</LegalH2>
        <LegalUl
          items={[
            "Securities markets are volatile. You can lose some or all of the capital you risk.",
            "Past performance, backtests, paper trades, or historical screen results do not predict future results.",
            "Market data may be delayed, incomplete, or incorrect. Exchanges, vendors, and our pipelines can fail.",
            "You are solely responsible for verifying information, complying with your broker’s rules, and seeking independent professional advice if needed.",
            "Do not trade with money you cannot afford to lose.",
          ]}
        />
      </section>

      <section>
        <LegalH2>5. Accounts, eligibility &amp; security</LegalH2>
        <LegalUl
          items={[
            "You must provide accurate registration details and keep credentials confidential.",
            "You are responsible for activity under your account.",
            "We may limit concurrent device / network access per account to reduce credential sharing.",
            "We may suspend or terminate accounts for fraud, abuse, chargebacks, scraping, resale of access, or breach of this Agreement.",
            "Notify us promptly of unauthorised access at " + BRAND.supportEmail + ".",
          ]}
        />
      </section>

      <section>
        <LegalH2>6. Subscriptions, fees &amp; taxes (SaaS billing)</LegalH2>
        <LegalP>
          Free features (if any) may be used without payment. <strong>{PLAN.name}</strong> is a
          prepaid SaaS access period of approximately <strong>{PLAN.periodDays} days</strong> for{" "}
          <strong>
            ₹{PLAN.amountInr}
          </strong>{" "}
          (or such price as shown at checkout), unless we publish a different plan.
        </LegalP>
        <LegalUl
          items={[
            "Fees are for software access, not for investment advisory or research analyst services.",
            "Payments may be processed by third-party gateways (e.g. Razorpay). Their terms also apply.",
            "Prices are generally inclusive or exclusive of GST as stated at checkout; you are responsible for applicable taxes.",
            "Access continues until period end. You may schedule cancel-at-period-end from Billing; access then stops when the period expires.",
            "Unless required by applicable law (including consumer protection rules that apply to your case), fees are non-refundable once access is granted for the paid period. No pro-rata refunds for unused days after voluntary cancel.",
            "Failed payments, chargebacks, or suspected fraud may result in immediate suspension.",
            "We may change pricing prospectively; existing paid periods run to their stated end date unless we notify otherwise as required by law.",
          ]}
        />
      </section>

      <section>
        <LegalH2>7. Acceptable use</LegalH2>
        <LegalUl
          items={[
            "No reverse engineering, scraping at abusive rates, or attacking the Service",
            "No sharing paid credentials or reselling seats without our written consent",
            "No using outputs to claim SEBI registration or to solicit others as if you were our agent",
            "No unlawful, defamatory, or misleading use of our brand or content",
            "No uploading malware or attempting to bypass paywalls / IP limits",
          ]}
        />
      </section>

      <section>
        <LegalH2>8. Intellectual property</LegalH2>
        <LegalP>
          The Service, software, design, logos, and original content are owned by us or our
          licensors. You receive a limited, personal, non-exclusive, non-transferable, revocable
          licence to use the Service for your own lawful purposes during an active free or paid
          term. Methodologies discussed educationally may be associated with third parties; we claim
          no endorsement.
        </LegalP>
      </section>

      <section>
        <LegalH2>9. Third-party data &amp; links</LegalH2>
        <LegalP>
          Market data and charts may come from third parties (exchanges, data vendors, open
          sources). We do not control their accuracy or availability. External links are for
          convenience only.
        </LegalP>
      </section>

      <section>
        <LegalH2>10. Disclaimers (as-is)</LegalH2>
        <LegalP>
          TO THE MAXIMUM EXTENT PERMITTED UNDER INDIAN LAW, THE SERVICE IS PROVIDED{" "}
          <strong>“AS IS” AND “AS AVAILABLE”</strong> WITHOUT WARRANTIES OF ANY KIND, WHETHER
          EXPRESS, IMPLIED, OR STATUTORY, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR
          PURPOSE, ACCURACY, NON-INFRINGEMENT, OR UNINTERRUPTED ACCESS.
        </LegalP>
      </section>

      <section>
        <LegalH2>11. Limitation of liability</LegalH2>
        <LegalP>
          TO THE MAXIMUM EXTENT PERMITTED BY LAW, {BRAND.legalName} AND ITS OPERATORS SHALL NOT BE
          LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE
          DAMAGES, OR ANY LOSS OF PROFITS, DATA, GOODWILL, OR TRADING LOSSES, ARISING FROM YOUR USE
          OF THE SERVICE OR RELIANCE ON ANY OUTPUT.
        </LegalP>
        <LegalP>
          OUR TOTAL AGGREGATE LIABILITY FOR CLAIMS RELATING TO THE SERVICE IN ANY TWELVE (12) MONTH
          PERIOD SHALL NOT EXCEED THE AMOUNT YOU PAID US FOR THE SERVICE IN THAT PERIOD (OR ₹1,000
          IF YOU PAID NOTHING).
        </LegalP>
        <LegalP>
          Nothing in this Agreement excludes liability that cannot be excluded under applicable law
          (including certain consumer rights, if applicable).
        </LegalP>
      </section>

      <section>
        <LegalH2>12. Indemnity</LegalH2>
        <LegalP>
          You agree to indemnify and hold harmless {BRAND.legalName} from claims, losses, and
          expenses (including reasonable legal fees) arising from your misuse of the Service, your
          trading decisions, your breach of this Agreement, or your violation of law.
        </LegalP>
      </section>

      <section>
        <LegalH2>13. Privacy</LegalH2>
        <LegalP>
          Personal data is handled as described in our Privacy Policy. By using the Service you
          acknowledge that processing described there is necessary to provide the SaaS.
        </LegalP>
      </section>

      <section>
        <LegalH2>14. Changes, suspension &amp; termination</LegalH2>
        <LegalP>
          We may modify features, these Terms, or discontinue the Service with notice where
          reasonable (e.g. site post or email). Continued use after changes constitute acceptance
          where permitted by law. We may suspend access for maintenance, security, or breach.
        </LegalP>
      </section>

      <section>
        <LegalH2>15. Governing law &amp; disputes</LegalH2>
        <LegalP>
          This Agreement is governed by the laws of India. Courts at the place of our principal
          place of business in India shall have exclusive jurisdiction, subject to any mandatory
          consumer-protection venue rules that apply to you.
        </LegalP>
        <LegalP>
          For grievances related to the SaaS (not SEBI intermediary complaints — we are not a SEBI
          intermediary), contact:{" "}
          <a className="text-brand underline" href={`mailto:${BRAND.supportEmail}`}>
            {BRAND.supportEmail}
          </a>
          . We will endeavour to acknowledge within a reasonable time.
        </LegalP>
      </section>

      <section>
        <LegalH2>16. Miscellaneous</LegalH2>
        <LegalUl
          items={[
            "If any clause is unenforceable, the rest remains in effect.",
            "Failure to enforce a right is not a waiver.",
            "This Agreement is the entire agreement regarding the Service and supersedes prior understandings on the same subject.",
            "You may not assign your account without our consent; we may assign in connection with a reorganisation or sale of assets.",
          ]}
        />
      </section>

      <section>
        <LegalH2>17. Contact</LegalH2>
        <LegalP>
          {BRAND.legalName} · {BRAND.name} SaaS
          <br />
          Email:{" "}
          <a className="text-brand underline" href={`mailto:${BRAND.supportEmail}`}>
            {BRAND.supportEmail}
          </a>
        </LegalP>
      </section>
    </LegalShell>
  );
}
