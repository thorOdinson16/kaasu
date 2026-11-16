import { createFileRoute, Link } from "@tanstack/react-router";

import { LegalPage } from "@/components/kaasu/LegalPage";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms of Service — Kaasu" }] }),
  component: Terms,
});

function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="[date]"
      intro={
        <p>
          These terms govern your use of Kaasu, a community for discussing financial markets. By
          using Kaasu you agree to them and to our{" "}
          <Link to="/guidelines" className="text-info underline underline-offset-2">
            community guidelines
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="text-info underline underline-offset-2">
            privacy policy
          </Link>
          .
        </p>
      }
      sections={[
        {
          title: "Who we are and what Kaasu is",
          body: (
            <p>
              Kaasu is operated by [legal entity name, registered address]. Kaasu is a discussion
              platform. It is not a broker, investment adviser, research analyst or exchange, and
              nothing on it is an offer, solicitation or recommendation to buy or sell any security.
            </p>
          ),
        },
        {
          title: "No investment advice",
          body: (
            <>
              <p>
                Posts, comments, research and other content are opinions of their authors, who may
                hold positions in what they discuss. Kaasu does not verify those opinions, and
                popular views are not necessarily correct. Prices, charts, fundamentals and news
                shown are provided for context, may be delayed or inaccurate, and are not advice.
              </p>
              <p>
                Investing involves risk, including loss of capital. Do your own research and speak
                to a registered adviser before making decisions.
              </p>
            </>
          ),
        },
        {
          title: "Your account",
          body: (
            <p>
              You must be at least [minimum age] to use Kaasu. You are responsible for your account
              and for activity under it. Choose a username that doesn't impersonate another person
              or organisation. We may suspend or remove accounts that break these terms.
            </p>
          ),
        },
        {
          title: "Your content and our licence to it",
          body: (
            <p>
              You keep ownership of what you post. By posting you give Kaasu a worldwide,
              non-exclusive, royalty-free licence to host, display, reproduce and distribute it on
              and in connection with the service, including in search results and previews. You
              confirm you have the right to post it and that it doesn't infringe anyone's rights.
              You can delete your posts and your account at any time from your settings.
            </p>
          ),
        },
        {
          title: "Acceptable use",
          body: (
            <>
              <p>You agree not to:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>give personalised buy or sell recommendations or promise returns;</li>
                <li>manipulate markets, run pump-and-dump schemes or coordinate abuse;</li>
                <li>
                  spam, scam, harass, threaten or post unlawful, hateful or deceptive content;
                </li>
                <li>hide a financial interest you are required to disclose;</li>
                <li>scrape, overload or attempt to break into the service.</li>
              </ul>
            </>
          ),
        },
        {
          title: "Reporting, moderation and takedowns",
          body: (
            <>
              <p>
                You can report any post or comment. Moderators review reports against these terms
                and the guidelines and may remove content, lock discussions or suspend accounts.
                Moderator actions are logged.
              </p>
              <p>
                Grievances and legal takedown requests can be sent to our grievance officer: [name,
                designation, address, email]. We will acknowledge and act within the timelines
                required by applicable law.
              </p>
            </>
          ),
        },
        {
          title: "Third-party data",
          body: (
            <p>
              Market data, fundamentals and headlines come from third-party sources and remain their
              owners' property. Headlines link to their publishers. We make no warranty as to their
              accuracy, completeness or timeliness.
            </p>
          ),
        },
        {
          title: "Paid plans",
          body: (
            <p>
              Paid plans are [not yet available / described at the time of purchase]. When they
              launch, prices, billing periods, taxes, cancellation and refunds will be shown before
              you pay.
            </p>
          ),
        },
        {
          title: "Disclaimers and liability",
          body: (
            <p>
              Kaasu is provided "as is" and "as available". To the fullest extent permitted by law,
              we are not liable for losses arising from reliance on content or data on Kaasu, or for
              indirect or consequential loss. Nothing here limits liability that can't be limited by
              law. [Liability cap and carve-outs to be set by counsel.]
            </p>
          ),
        },
        {
          title: "Changes, termination and governing law",
          body: (
            <p>
              We may update these terms and will tell you about material changes. You may stop using
              Kaasu at any time; we may suspend or end access for breaches. These terms are governed
              by the laws of [jurisdiction], with courts at [venue] having jurisdiction.
            </p>
          ),
        },
        {
          title: "Contact",
          body: <p>Questions about these terms: [contact email].</p>,
        },
      ]}
    />
  );
}
