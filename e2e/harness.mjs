// Shared helpers for the multi-user e2e scripts.
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

export const BASE = process.env.BASE_URL ?? "http://localhost:5173";

const CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

export async function launch() {
  const executablePath = CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) throw new Error("No Chromium-based browser found. Set BROWSER_PATH.");
  return chromium.launch({ executablePath, headless: true });
}

/** A fresh visitor: own cookies, so own guest account. */
export async function visitor(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on("dialog", (d) => void d.accept()); // confirm() prompts
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { ctx, page, errors };
}

export async function go(page, path) {
  const res = await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
  return res;
}

export const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

export function runner() {
  let passed = 0;
  const failures = [];
  return {
    async step(name, fn) {
      try {
        await fn();
        passed++;
        console.log(`  ✓ ${name}`);
      } catch (e) {
        failures.push(`${name}: ${String(e.message).split("\n")[0]}`);
        console.log(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`);
      }
    },
    finish() {
      console.log(`\n${passed} passed, ${failures.length} failed`);
      failures.forEach((f) => console.log(" -", f));
      return failures.length ? 1 : 0;
    },
  };
}

/** Signs a visitor in with a demo name. */
export async function login(page, username) {
  await go(page, "/login");
  await page.getByLabel("Username").fill(username);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(BASE + "/");
}
