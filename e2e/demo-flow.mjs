// End-to-end check of the 20-step demo flow plus a sweep of every route.
// Usage: start the app (`npm run dev -- --port 5173`) then `npm run test:e2e`.
// Env: BASE_URL (default http://localhost:5173), BROWSER_PATH (Edge/Chrome executable).
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const executablePath = CANDIDATES.find((p) => existsSync(p));
if (!executablePath) throw new Error("No Chromium-based browser found. Set BROWSER_PATH.");

const browser = await chromium.launch({ executablePath, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const open = new Set();
page.on("request", (r) => r.url().includes("_serverFn") && open.add(r));
page.on("requestfinished", (r) => open.delete(r));
page.on("requestfailed", (r) => open.delete(r));

const consoleErrors = [];
page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() !== "error") return;
  const t = m.text();
  // Third-party/network noise that isn't an app bug.
  if (/Failed to load resource|fonts\.g|net::ERR/i.test(t)) return;
  consoleErrors.push(`console: ${t}`);
});

let passed = 0;
const failures = [];
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(`${name}: ${String(e.message).split("\n")[0]}`);
    console.log(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`);
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
page.setDefaultTimeout(8000);
// Fonts and polling requests can keep the network busy, so wait for load then a short settle.
const go = async (path) => {
  // Let in-flight writes finish: navigating away cancels them.
  for (let i = 0; i < 200 && open.size > 0; i++) await page.waitForTimeout(50);
  const res = await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
  return res;
};

console.log("Demo flow");
await step("1. open the homepage", async () => {
  await go("/");
  await page.getByRole("heading", { name: "The market is talking." }).waitFor();
});
await step("2. main feed shows discussions", async () => {
  const n = await page.locator("article").count();
  expect(n >= 5, `only ${n} posts in the feed`);
});
await step("3. click the Reliance discussion", async () => {
  await page
    .getByRole("link", { name: /biggest growth driver for Reliance/ })
    .first()
    .click();
});
await step("4. full discussion opens", async () => {
  await page.waitForURL(/\/discussion\/p2/);
  await page.getByRole("heading", { level: 1, name: /biggest growth driver/ }).waitFor();
});
await step("5. comments are visible", async () => {
  await page.locator("#comments ul > li").first().waitFor(); // threads load when opened
  const n = await page.locator("#comments ul > li").count();
  expect(n >= 1, "no comments rendered");
});
await step("6. add a comment", async () => {
  await page.locator("#comments li").first().waitFor();
  const before = await page.locator("#comments li").count();
  await page.getByLabel("Write a comment").fill("Retail and digital look like the swing factors.");
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await page.getByText("Retail and digital look like the swing factors.").first().waitFor();
  const after = await page.locator("#comments li").count();
  expect(after > before, "comment count did not grow");
});
await step("7. upvote the original post", async () => {
  const up = page.locator("article").first().getByRole("button", { name: "Upvote" });
  await up.click();
  expect((await up.getAttribute("aria-pressed")) === "true", "upvote not pressed");
});
await step("8. click the Reliance company tag", async () => {
  await page.locator("article").first().getByRole("link", { name: "#RELIANCE" }).click();
});
await step("9. company page opens", async () => {
  await page.waitForURL(/\/stock\/RELIANCE/);
  await page.getByRole("heading", { level: 1, name: /Reliance Industries/ }).waitFor();
});
await step("10. Discussions tab is the default", async () => {
  const sel = await page.getByRole("tab", { name: "Discussions" }).getAttribute("aria-selected");
  expect(sel === "true", "Discussions tab not selected by default");
  expect((await page.locator("article").count()) >= 1, "no company discussions");
});
await step("11. switch to Price Chart", async () => {
  await page.getByRole("tab", { name: "Price Chart" }).click();
  await page.waitForURL(/tab=chart/);
  await page.locator(".recharts-surface").first().waitFor();
});
await step("12. return to discussions", async () => {
  await page.getByRole("tab", { name: "Discussions" }).click();
  await page.locator("article").first().waitFor();
});
await step("13. follow the company", async () => {
  await page.getByRole("button", { name: "Follow", exact: true }).first().click();
  await page.getByRole("button", { name: "Following" }).first().waitFor();
});
await step("14. open the Indian Markets community", async () => {
  // Nobody is auto-joined, so there is no sidebar shortcut: go through the Communities page.
  await go("/communities");
  await page.getByRole("link", { name: "Indian Markets" }).first().click();
  await page.waitForURL(/\/community\/indian-markets/);
});
await step("15. create a new post", async () => {
  await page.getByRole("button", { name: "Create post" }).first().click();
  await page.getByRole("heading", { name: "Create a post" }).waitFor();
  await page.getByLabel("Post title").fill("E2E: is the rally broad enough?");
  await page
    .getByPlaceholder(/Share your view/)
    .fill("Testing the publish flow end to end with $RELIANCE as a tag.");
});
await step("16. publish the post", async () => {
  await page.getByRole("button", { name: "Publish" }).click();
  await page.getByRole("heading", { name: "Create a post" }).waitFor({ state: "hidden" });
});
await step("17. the post appears in the feed", async () => {
  await go("/");
  await page.getByText("E2E: is the rally broad enough?").first().waitFor();
});
await step("18. open the News page", async () => {
  await page.getByRole("link", { name: "News", exact: true }).first().click();
  await page.waitForURL(/\/news/);
});
await step("19. open a news story", async () => {
  await page.getByRole("link", { name: "Read more" }).first().click();
  await page.waitForURL(/\/news\/n\d+/);
});
await step("20. Discuss this story opens a linked post", async () => {
  await page.getByRole("button", { name: "Discuss this story" }).first().click();
  await page.getByRole("heading", { name: "Create a post" }).waitFor();
  const title = await page.getByLabel("Post title").inputValue();
  expect(title.startsWith("Discussion:"), `title not prefilled: "${title}"`);
  await page.keyboard.press("Escape");
});

console.log("Interactions");
await step("search overlay result navigates", async () => {
  await go("/");
  await page.keyboard.press("Control+k");
  await page
    .getByPlaceholder(/Search companies/)
    .last()
    .fill("hdfc");
  await page
    .getByRole("button", { name: /HDFC Bank/ })
    .first()
    .click();
  await page.waitForURL(/\/stock\/HDFCBANK/);
});
await step("bookmark then see it under Saved", async () => {
  await go("/");
  const save = page
    .locator("article")
    .first()
    .getByRole("button", { name: /Save|Bookmark/i })
    .first();
  const write = page.waitForResponse(
    (r) => r.url().includes("_serverFn") && r.request().method() === "POST",
  );
  await save.click();
  const res = await write;
  expect(
    res.ok(),
    "bookmark write failed: " + res.status() + " " + (await res.text()).slice(0, 200),
  );
  await page.getByRole("button", { name: "Saved", exact: true }).first().waitFor();
  // Let the write reach the server before navigating away (a reload cancels in-flight requests).
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await go("/saved");
  expect(
    (await page.locator("article").count()) >= 1,
    "nothing in Saved: " +
      (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 400),
  );
});
await step("a new visitor joins nothing by default and can pick communities", async () => {
  const fresh = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await fresh.newPage();
  try {
    await p.goto(BASE + "/", { waitUntil: "load" });
    await p.getByText("You haven't joined any communities yet.").first().waitFor();
    await p.getByRole("link", { name: "Choose communities" }).click();
    await p.waitForURL(/\/welcome/);
    await p.getByText("Nothing chosen yet").waitFor();
    const write = p.waitForResponse(
      (r) => r.url().includes("_serverFn") && r.request().method() === "POST",
    );
    await p.getByRole("button", { name: "Join" }).first().click();
    await write;
    await p.getByText("1 joined").waitFor();
  } finally {
    await fresh.close();
  }
});
await step("feed tab filters (Latest, Research)", async () => {
  await go("/?tab=research");
  const n = await page.locator("article").count();
  expect(n >= 1, "Research tab empty");
});
await step("demo login", async () => {
  await go("/login");
  await page.getByLabel("Username").fill("E2ETester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(BASE + "/");
});
await step("pricing monthly/annual toggle", async () => {
  await go("/pricing");
  await page.getByRole("button", { name: "Annual" }).click();
  await page.getByText("₹166").first().waitFor();
});

console.log("Database persistence");
await step("a vote survives a reload (cookie session + Postgres)", async () => {
  await go("/discussion/p3");
  const up = page.locator("article").first().getByRole("button", { name: "Upvote" });
  if ((await up.getAttribute("aria-pressed")) !== "true") await up.click();
  await page.waitForTimeout(500);
  await go("/discussion/p3");
  const again = page.locator("article").first().getByRole("button", { name: "Upvote" });
  expect((await again.getAttribute("aria-pressed")) === "true", "vote lost after reload");
});
await step("a new visitor sees shared posts but not my private state", async () => {
  const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p2 = await other.newPage();
  await p2.goto(BASE + "/saved", { waitUntil: "load" });
  await p2.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
  expect((await p2.locator("article").count()) === 0, "another visitor sees my saved posts");
  await p2.goto(BASE + "/", { waitUntil: "load" });
  await p2.getByText("E2E: is the rally broad enough?").first().waitFor();
  await other.close();
});
await step("demo sign-in refuses a seeded contributor's name", async () => {
  await go("/login");
  await page.getByLabel("Username").fill("MarketObserver");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText(/belongs to a demo contributor/).waitFor();
});

console.log("Route sweep");
const ROUTES = [
  "/",
  "/discover",
  "/markets",
  "/markets?view=crypto",
  "/markets/gold",
  "/markets/nifty50",
  "/stock/RELIANCE",
  "/stock/TCS?tab=overview",
  "/stock/TCS?tab=financials",
  "/stock/TCS?tab=news",
  "/stock/TCS?tab=research",
  "/communities",
  "/community/macroeconomics",
  "/discussion/p1",
  "/news",
  "/news/n1",
  "/research",
  "/search?q=gold",
  "/saved",
  "/activity",
  "/both-sides",
  "/profile/MarketObserver",
  "/pricing",
  "/about",
  "/guidelines",
  "/terms",
  "/privacy",
  "/login",
  "/signup",
];
for (const r of ROUTES) {
  await step(`renders ${r}`, async () => {
    const before = consoleErrors.length;
    const res = await go(r);
    expect(res && res.status() < 400, `HTTP ${res?.status()}`);
    expect((await page.locator("h1").count()) >= 1, "no <h1>");
    const body = await page.locator("body").innerText();
    expect(!/This page didn't load/.test(body), "error boundary shown");
    expect(
      !/\b(Discussion|Company|Instrument|Story|Community|Contributor) not found\b/.test(body),
      "not-found panel",
    );
    const newErrors = consoleErrors.slice(before);
    expect(newErrors.length === 0, newErrors[0] ?? "");
  });
}
await step("health endpoint reports the database", async () => {
  const res = await page.request.get(BASE + "/api/health");
  expect(res.status() === 200, `health returned ${res.status()}`);
  const body = await res.json();
  expect(
    body.status === "ok" && body.db === "ok",
    `unexpected health body ${JSON.stringify(body)}`,
  );
});
await step("robots.txt hides private pages and links the sitemap", async () => {
  const body = await (await page.request.get(BASE + "/robots.txt")).text();
  expect(
    body.includes("Disallow: /moderation") && body.includes("Sitemap:"),
    "unexpected robots.txt",
  );
});
await step("sitemap.xml lists pages and discussions", async () => {
  const res = await page.request.get(BASE + "/sitemap.xml");
  expect(res.status() === 200, `sitemap returned ${res.status()}`);
  const body = await res.text();
  expect(
    body.includes("/discussion/p1") && body.includes("/stock/RELIANCE"),
    "sitemap is missing pages",
  );
});
await step("a discussion's title and description are in the server-rendered HTML", async () => {
  const html = await (await page.request.get(BASE + "/discussion/p2")).text();
  expect(/<title>[^<]*biggest growth driver[^<]*<\/title>/i.test(html), "no post title in <title>");
  expect(html.includes('property="og:description"'), "no og:description");
  expect(html.includes("DiscussionForumPosting"), "no structured data");
});
await step("crawlers get a page without an anonymous account being created", async () => {
  const res = await page.request.get(BASE + "/", { headers: { "user-agent": "Googlebot/2.1" } });
  expect(res.status() === 200, `status ${res.status()}`);
  expect(
    !(res.headers()["set-cookie"] ?? "").includes("kaasu_session"),
    "bot received a session cookie",
  );
});
await step("unknown route shows the 404 page", async () => {
  await go("/nope");
  expect(/404|not found/i.test(await page.locator("body").innerText()), "no 404 content");
});

const LIVE = process.env.E2E_LIVE !== "0"; // set E2E_LIVE=0 to skip checks that need Yahoo Finance
if (LIVE) {
  console.log("Live data (needs internet)");
  await step("ticker shows delayed Yahoo quotes", async () => {
    await go("/");
    await page.getByText("Delayed · Yahoo").first().waitFor({ timeout: 20000 });
  });
  await step("company overview shows live fundamentals", async () => {
    await go("/stock/TCS?tab=overview");
    await page.getByText(/Fundamentals from Yahoo Finance/).waitFor({ timeout: 25000 });
  });
  await step("company chart loads real candles", async () => {
    await go("/stock/TCS?tab=chart");
    await page
      .getByText(/Delayed historical prices from Yahoo Finance/)
      .waitFor({ timeout: 25000 });
  });
  await step("news page lists live headlines with external links", async () => {
    await go("/news");
    await page.locator("a[target=_blank][href^='https://']").first().waitFor({ timeout: 25000 });
  });
  await step("discussing a headline opens a linked post", async () => {
    await page.getByRole("button", { name: "Discuss", exact: true }).first().click();
    const title = await page.getByLabel("Post title").inputValue();
    expect(title.startsWith("Discussion:"), `title: "${title}"`);
    await page.keyboard.press("Escape");
  });
}

console.log("Mobile layout");
await page.setViewportSize({ width: 390, height: 844 });
for (const r of ["/", "/stock/RELIANCE", "/markets", "/discussion/p1", "/news", "/pricing"]) {
  await step(`no horizontal overflow on ${r}`, async () => {
    await go(r);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over <= 1, `page overflows by ${over}px`);
  });
}

await browser.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => console.log(" -", f));
  process.exit(1);
}
