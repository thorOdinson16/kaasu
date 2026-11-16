import type { ReactNode } from "react";

import { Page } from "./Page";

export interface LegalSection {
  title: string;
  body: ReactNode;
}

/**
 * Layout for legal documents. Every document is a DRAFT until a lawyer has reviewed it: the
 * banner is deliberate and should only be removed once that has happened.
 */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <Page>
      <div
        role="note"
        className="mb-5 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm text-warning"
      >
        <strong>Draft — pending legal review.</strong> This document is a working draft written for
        the prototype. It is not legal advice and is not yet in force. Items in [square brackets]
        must be completed before launch.
      </div>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-1 text-xs text-muted-foreground">Last updated: {updated}</p>
      <div className="mt-4 text-sm leading-relaxed text-muted-foreground">{intro}</div>
      <nav aria-label="On this page" className="panel mt-5 p-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {sections.map((s, i) => (
            <li key={s.title}>
              <a href={`#s${i + 1}`} className="text-info underline underline-offset-2">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-6 space-y-6">
        {sections.map((s, i) => (
          <section key={s.title} id={`s${i + 1}`} className="scroll-mt-28">
            <h2 className="font-display text-lg font-semibold">
              {i + 1}. {s.title}
            </h2>
            <div className="mt-2 space-y-3 text-sm leading-relaxed text-muted-foreground">
              {s.body}
            </div>
          </section>
        ))}
      </div>
    </Page>
  );
}
