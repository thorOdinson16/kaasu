// Accessibility audit: runs axe-core (WCAG 2.0/2.1 A and AA) on the main pages and fails on
// serious or critical violations. Usage: npm run test:a11y (dev server running).
import { createRequire } from "node:module";

import { BASE, expect, go, launch, runner, visitor } from "./harness.mjs";

const require = createRequire(import.meta.url);
const AXE = require.resolve("axe-core/axe.min.js");

const PAGES = [
  "/",
  "/discussion/p2",
  "/stock/RELIANCE",
  "/stock/RELIANCE?tab=overview",
  "/stock/RELIANCE?tab=chart",
  "/markets",
  "/markets/gold",
  "/communities",
  "/welcome",
  "/community/indian-markets",
  "/news",
  "/news/n1",
  "/discover",
  "/research",
  "/search?q=gold",
  "/both-sides",
  "/profile/MarketObserver",
  "/pricing",
  "/about",
  "/guidelines",
  "/terms",
  "/privacy",
  "/login",
];

const t = runner();
const browser = await launch();
const { page } = await visitor(browser);
const seen = new Map(); // rule id -> { impact, help, pages: Set, sample }

for (const path of PAGES) {
  await t.step(`axe: ${path}`, async () => {
    await go(page, path);
    await page.waitForTimeout(600); // let client data settle
    await page.addScriptTag({ path: AXE });
    const results = await page.evaluate(async () =>
      axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
        },
      }),
    );
    const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    for (const v of results.violations) {
      const e = seen.get(v.id) ?? { impact: v.impact, help: v.help, pages: new Set(), sample: "" };
      e.pages.add(path);
      e.sample ||= v.nodes[0]?.html?.slice(0, 140) ?? "";
      seen.set(v.id, e);
    }
    expect(bad.length === 0, bad.map((v) => `${v.id} (${v.nodes.length})`).join(", "));
  });
}

console.log("\nViolations by rule");
for (const [id, e] of [...seen].sort((a, b) => b[1].pages.size - a[1].pages.size)) {
  console.log(`  [${e.impact}] ${id}: ${e.help} — ${e.pages.size} pages\n      e.g. ${e.sample}`);
}
if (seen.size === 0) console.log("  none");

await browser.close();
process.exit(t.finish());
