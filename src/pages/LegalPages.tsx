import { Link } from 'react-router-dom';

function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <header className="pb-5 border-b border-line">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
          Revora Esports
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold text-ink">{title}</h1>
        {updated && <p className="mt-1 text-xs text-ink-muted">Last updated: {updated}</p>}
      </header>
      <div className="space-y-4 text-sm text-ink-secondary leading-relaxed">{children}</div>
      <div className="pt-6 border-t border-line">
        <Link to="/" className="text-xs font-medium text-accent hover:underline">
          Back to Home
        </Link>
      </div>
    </article>
  );
}

export function AboutPage() {
  return (
    <LegalShell title="About Revora Esports">
      <p>
        Revora Esports is a competitive mobile gaming platform built for Free Fire players,
        squads, and tournament organizers in India.
      </p>
      <p>
        Both Revora Web and the Revora Android app share one unified account, registration,
        championship standings, and wallet ledger system (1 AC = ₹1 INR). Every match entry,
        reward credit, deposit, and withdrawal is recorded server-side via verified database
        procedures for fairness and auditability.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">What we offer</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Daily Battle Royale, Clash Squad, and Lone Wolf custom tournaments.</li>
        <li>Protected Room ID and password release exclusively for confirmed players.</li>
        <li>Multi-stage championships with manually verified official standings tables.</li>
        <li>Transparent wallet ledger with manual UPI deposit verification and payout tracking.</li>
      </ul>
    </LegalShell>
  );
}

export function ContactPage() {
  return (
    <LegalShell title="Contact & Support">
      <p>
        Need help with tournament registration, room access, deposit verification, or a payout?
        Reach our operations team through any of our official channels.
      </p>
      <div className="revora-card p-5 space-y-3 mt-2">
        <div>
          <div className="text-xs text-ink-muted">Support Hours</div>
          <div className="text-sm text-ink font-medium mt-0.5">
            Daily, 10:00 AM – 10:00 PM IST
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">In-App Support</div>
          <div className="text-sm text-ink mt-0.5">
            Submit a support ticket directly from the Revora Android app for the fastest resolution
            linked to your player UID.
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">Email</div>
          <div className="text-sm text-ink font-mono mt-0.5">support@revoraesports.in</div>
        </div>
      </div>
    </LegalShell>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="December 2026">
      <p>
        Revora Esports collects only the information necessary to run competitive tournaments,
        verify player identities, and process AC wallet transactions.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">Information we collect</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Account credentials and basic profile info (email, name, username, avatar).</li>
        <li>Gaming identifiers (Free Fire IGN, UID, team name, preferred mode).</li>
        <li>Transaction metadata (UTR reference numbers, UPI ID, payment proof screenshots stored privately).</li>
      </ul>
      <h2 className="text-base font-semibold text-ink pt-2">How we protect your data</h2>
      <p>
        Authentication, database access, and private payment screenshots are protected by
        Supabase Row Level Security (RLS). We never sell personal data to third parties and never
        expose Room IDs, emails, phone numbers, or payment proofs publicly.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">Advertising & Cookies</h2>
      <p>
        When enabled, non-intrusive display ads may appear strictly on public browse pages (Home
        and Tournament Details) and never on Authentication or Wallet screens. Essential browser
        storage is used only to keep your sign-in session active.
      </p>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of Service" updated="December 2026">
      <p>
        By creating an account or joining a tournament on Revora Esports, you agree to compete
        fairly and abide by all match rules.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">Eligibility & Fair Play</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Players must use their registered Free Fire IGN and UID in custom rooms.</li>
        <li>Hacks, scripts, emulators (unless explicitly allowed), and teaming are prohibited and lead to disqualification.</li>
        <li>Sharing custom room credentials outside confirmed participants is strictly prohibited.</li>
      </ul>
      <h2 className="text-base font-semibold text-ink pt-2">Wallet & Economy</h2>
      <p>
        Arena Coins (AC) operate at 1 AC = ₹1 INR as configured in live platform settings. Entry
        fees, rewards, and withdrawals are executed solely via server-side ledger procedures.
      </p>
    </LegalShell>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalShell title="Refund & Cancellation Policy" updated="December 2026">
      <p>
        We maintain a transparent refund policy for tournaments and AC wallet transactions.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">Cancelled Tournaments</h2>
      <p>
        If a tournament is cancelled by Revora or an assigned organizer before completion, entry
        fees paid in AC are refunded automatically to your Revora wallet ledger.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">No-Shows & Disqualifications</h2>
      <p>
        Confirmed players who fail to join the room on time, join with the wrong UID, or are
        disqualified for violating fair-play rules are not eligible for entry fee refunds.
      </p>
      <h2 className="text-base font-semibold text-ink pt-2">Deposit Discrepancies</h2>
      <p>
        Manual UPI deposits require a valid UTR and payment screenshot. If a deposit is rejected
        due to a mismatch or duplicate UTR, review the rejection reason in your Wallet tab and
        contact support with your reference number.
      </p>
    </LegalShell>
  );
}
