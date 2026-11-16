import { createFileRoute, Link } from "@tanstack/react-router";

import { LegalPage } from "@/components/kaasu/LegalPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy Policy — Kaasu" }] }),
  component: Privacy,
});

function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="[date]"
      intro={
        <p>
          This policy explains what personal data Kaasu collects, why, and the choices you have. It
          is written to follow the principles of India's Digital Personal Data Protection Act, 2023
          (and, where relevant, the GDPR). [Counsel to confirm the exact obligations that apply.]
        </p>
      }
      sections={[
        {
          title: "Who is responsible",
          body: (
            <p>
              [Legal entity name and address] is the data fiduciary / controller. Contact: [privacy
              contact email]. Grievance officer: [name and contact].
            </p>
          ),
        },
        {
          title: "What we collect",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Account data:</strong> your username and display name, and, if you add them,
                bio, interests, disclosures and a profile picture. [Email and password or social
                sign-in details once real authentication is added.]
              </li>
              <li>
                <strong>Content and activity:</strong> posts, comments, votes, saved items, follows,
                community memberships, drafts, reports you file, blocks and mutes, notification
                settings and notifications.
              </li>
              <li>
                <strong>Technical data:</strong> a session cookie, and standard server logs (IP
                address, browser, pages requested) kept for security and abuse prevention.
              </li>
            </ul>
          ),
        },
        {
          title: "Cookies",
          body: (
            <p>
              Kaasu sets one essential cookie that keeps you signed in or recognises your anonymous
              visit. It is HttpOnly and not used for advertising. We do not currently use
              advertising or cross-site tracking cookies. [If analytics are added, list them here
              and add a consent choice.]
            </p>
          ),
        },
        {
          title: "Why we use it",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>to provide the service: showing your content, votes, saves and notifications;</li>
              <li>to keep Kaasu safe: rate limits, spam and abuse prevention, moderation;</li>
              <li>to meet legal obligations and respond to lawful requests;</li>
              <li>to improve the product using aggregate, non-identifying statistics.</li>
            </ul>
          ),
        },
        {
          title: "What is public",
          body: (
            <p>
              Your username, profile (display name, bio, interests, picture, disclosures), posts and
              comments are visible to other people and may be visible to search engines. Votes,
              saves, follows of companies and drafts are private. Think before you share anything
              personal or about your own finances.
            </p>
          ),
        },
        {
          title: "Who we share it with",
          body: (
            <p>
              We use service providers to run Kaasu: [hosting, database, email, error monitoring].
              They process data on our instructions. Market data vendors receive no user data. We
              don't sell personal data. We may disclose data where the law requires it.
            </p>
          ),
        },
        {
          title: "How long we keep it",
          body: (
            <p>
              Account and content data is kept until you delete it or your account. Moderation
              records and security logs are kept for [retention period]. Deleted content may remain
              in backups for up to [period].
            </p>
          ),
        },
        {
          title: "Your rights and choices",
          body: (
            <>
              <p>
                You can view and edit your profile, download everything we hold about your account
                (as a JSON file), and delete your account and its content, all from{" "}
                <Link to="/settings" className="text-info underline underline-offset-2">
                  Settings
                </Link>
                . You can also block or mute other people and turn notification types off.
              </p>
              <p>
                For other requests (correction, grievance, withdrawing consent, nomination), contact
                [privacy contact email]. We'll respond within [period required by law].
              </p>
            </>
          ),
        },
        {
          title: "Children",
          body: (
            <p>
              Kaasu is not intended for people under [minimum age]. [Counsel to confirm the approach
              to minors and parental consent.]
            </p>
          ),
        },
        {
          title: "Security and transfers",
          body: (
            <p>
              We use technical and organisational measures to protect data, including encrypted
              connections, hashed session tokens and access controls. Data may be processed outside
              your country by our providers under [safeguards]. No system is perfectly secure; we
              will notify you and the authorities of breaches as the law requires.
            </p>
          ),
        },
        {
          title: "Changes",
          body: <p>We'll post updates here and tell you about material changes.</p>,
        },
      ]}
    />
  );
}
