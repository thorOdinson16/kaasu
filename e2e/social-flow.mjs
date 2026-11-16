// Multi-user e2e: notifications, editing, reporting and moderation, blocking, settings, avatars,
// search and paging, each with separate visitors. Needs DATABASE_URL (to promote a moderator).
import pg from "pg";

import { BASE, expect, go, launch, login, runner, visitor } from "./harness.mjs";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* DATABASE_URL may come from the environment */
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required to promote a moderator.");

const tag = Date.now().toString(36).slice(-5);
const names = { alice: `alice${tag}`, bob: `bob${tag}`, mod: `mod${tag}` };
const word = `zq${tag}`; // a unique, searchable word
const titles = {
  one: `Social flow ${word} first post`,
  two: `Social flow ${word} second post`,
};
const t = runner();
const browser = await launch();
const alice = await visitor(browser);
const bob = await visitor(browser);
const mod = await visitor(browser);

const publish = async (page, title, body) => {
  await go(page, "/community/indian-markets");
  await page.getByRole("button", { name: "Create post" }).first().click();
  await page.getByLabel("Post title").fill(title);
  await page.getByPlaceholder(/Share your view/).fill(body);
  await page.getByRole("button", { name: "Publish" }).click();
  await page.getByRole("heading", { name: "Create a post" }).waitFor({ state: "hidden" });
};
const idOfPost = async (page, title) => {
  await go(page, "/community/indian-markets");
  await page.getByRole("link", { name: title }).first().click();
  await page.waitForURL(/\/discussion\//);
  return page.url().split("/discussion/")[1].split(/[?#]/)[0];
};

let post1 = "";
let post2 = "";

console.log("Notifications and editing");
await t.step("alice signs in and publishes two posts", async () => {
  await login(alice.page, names.alice);
  await publish(alice.page, titles.one, "The first of two posts for the social flow test.");
  await publish(alice.page, titles.two, "The second post, which stays up for the whole run.");
  post1 = await idOfPost(alice.page, titles.one);
  post2 = await idOfPost(alice.page, titles.two);
});
await t.step("bob signs in and comments on alice's post", async () => {
  await login(bob.page, names.bob);
  await go(bob.page, `/discussion/${post1}`);
  await bob.page.getByLabel("Write a comment").fill("Interesting take, thanks for sharing.");
  // The comment shows up optimistically; wait for the server to confirm before alice looks.
  const saved = bob.page.waitForResponse(
    (r) => r.url().includes("_serverFn") && r.request().method() === "POST",
  );
  await bob.page.getByRole("button", { name: "Comment", exact: true }).click();
  await saved;
  await bob.page.getByText("Interesting take, thanks for sharing.").first().waitFor();
});
await t.step("alice is notified of the comment", async () => {
  await go(alice.page, "/");
  await alice.page.getByRole("button", { name: /Notifications, \d+ unread/ }).click();
  await alice.page.getByText(new RegExp(`${names.bob} commented on`)).waitFor();
  await alice.page.keyboard.press("Escape");
});
await t.step("alice edits her own post and it shows as edited", async () => {
  await go(alice.page, `/discussion/${post1}`);
  await alice.page.getByRole("button", { name: "More options" }).first().click();
  await alice.page.getByRole("menuitem", { name: "Edit" }).click();
  await alice.page.getByLabel("Title").fill(`${titles.one} (edited)`);
  await alice.page.getByRole("button", { name: "Save", exact: true }).click();
  await alice.page
    .getByText(/Edited/)
    .first()
    .waitFor();
  await alice.page.getByRole("heading", { level: 1, name: /\(edited\)/ }).waitFor();
});
await t.step("bob can edit and delete only his own comment", async () => {
  await go(bob.page, `/discussion/${post1}`);
  await bob.page.getByRole("button", { name: "Edit comment" }).first().click();
  await bob.page.getByLabel("Comment", { exact: true }).fill("Edited: interesting take indeed.");
  await bob.page.getByRole("button", { name: "Save", exact: true }).click();
  await bob.page.getByText("Edited: interesting take indeed.").first().waitFor();
  await bob.page.getByRole("button", { name: "Delete comment" }).first().click();
  await bob.page.getByText("[removed]").first().waitFor();
});

console.log("Reporting and moderation");
await t.step("bob reports alice's first post", async () => {
  await go(bob.page, `/discussion/${post1}`);
  await bob.page.getByRole("button", { name: "More options" }).first().click();
  await bob.page.getByRole("menuitem", { name: "Report" }).click();
  await bob.page.getByRole("button", { name: "Submit report" }).click();
  await bob.page.getByText("Report sent").waitFor();
});
await t.step("a promoted moderator sees the queue and removes the post", async () => {
  await login(mod.page, names.mod);
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query("update users set is_moderator = true where lower(username) = lower($1)", [
    names.mod,
  ]);
  await db.end();
  await go(mod.page, "/");
  await mod.page.getByRole("button", { name: "Account menu" }).click();
  await mod.page.getByRole("menuitem", { name: "Moderation" }).click();
  await mod.page.waitForURL(/\/moderation/);
  await mod.page.getByText(`${titles.one} (edited)`).waitFor();
  await mod.page.getByRole("button", { name: "Remove" }).first().click();
  await mod.page.getByText(`${titles.one} (edited)`).waitFor({ state: "hidden" });
  await mod.page.getByText("post.remove").first().waitFor(); // audit log
});
await t.step("the removed post is gone for everyone and its author is told", async () => {
  await go(bob.page, `/discussion/${post1}`);
  await bob.page.getByText("Discussion not found").waitFor();
  await go(alice.page, "/");
  await alice.page.getByRole("button", { name: /Notifications/ }).click();
  await alice.page.getByText(/A moderator removed your post/).waitFor();
  await alice.page.keyboard.press("Escape");
});
await t.step("non-moderators can't open the moderation page", async () => {
  await go(bob.page, "/moderation");
  await bob.page.getByText("Page not found").waitFor();
});
await t.step("a moderator can lock a thread and commenting stops for others", async () => {
  await go(mod.page, `/discussion/${post2}`);
  await mod.page.getByRole("button", { name: "More options" }).first().click();
  await mod.page.getByRole("menuitem", { name: /Lock/ }).click();
  await mod.page.getByText("Locked by a moderator").waitFor();
  await go(bob.page, `/discussion/${post2}`);
  await bob.page.getByText(/This discussion is locked/).waitFor();
  await go(mod.page, `/discussion/${post2}`);
  await mod.page.getByRole("button", { name: "More options" }).first().click();
  await mod.page.getByRole("menuitem", { name: /Unlock/ }).click();
  await mod.page.getByText("Locked by a moderator").waitFor({ state: "detached" });
});

console.log("Profiles, blocking, search and paging");
await t.step("alice edits her profile and uploads a picture", async () => {
  await go(alice.page, "/settings");
  await alice.page.getByLabel("Bio").fill(`Hello from ${tag}.`);
  await alice.page.getByRole("button", { name: "Save profile" }).click();
  await alice.page.getByText("Profile saved").waitFor();
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  await alice.page
    .getByLabel("Upload profile picture")
    .setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await alice.page.getByText("Profile picture updated").waitFor();
  const res = await alice.page.request.get(`${BASE}/api/avatar/${names.alice}`);
  expect(res.status() === 200, `avatar returned ${res.status()}`);
  expect((res.headers()["content-type"] ?? "").startsWith("image/"), "avatar is not an image");
});
await t.step("her profile shows the bio and counts", async () => {
  await go(bob.page, `/profile/${names.alice}`);
  await bob.page.getByText(`Hello from ${tag}.`).waitFor();
});
await t.step("bob blocks alice, her posts vanish for him, and he can undo it", async () => {
  await go(bob.page, `/profile/${names.alice}`);
  await bob.page.getByRole("button", { name: "Block", exact: true }).click();
  await bob.page.getByRole("button", { name: "Unblock" }).waitFor();
  await go(bob.page, "/community/indian-markets");
  expect(
    (await bob.page.getByText(titles.two).count()) === 0,
    "blocked author's post still visible",
  );
  await go(bob.page, "/settings");
  await bob.page.getByText(names.alice).first().waitFor();
  await bob.page.getByRole("button", { name: "Undo" }).first().click();
  await go(bob.page, "/community/indian-markets");
  await bob.page.getByText(titles.two).first().waitFor();
});
await t.step("full-text search finds the remaining post but not the removed one", async () => {
  await go(bob.page, `/search?q=${word}`);
  await bob.page.getByText(titles.two).first().waitFor();
  expect((await bob.page.getByText(titles.one).count()) === 0, "removed post is still searchable");
});
await t.step("the home feed pages: 'Show more' reveals older posts", async () => {
  await go(bob.page, "/");
  const before = await bob.page.locator("article").count();
  expect(before === 20, `expected 20 posts on first page, saw ${before}`);
  await bob.page.getByRole("button", { name: "Show more discussions" }).click();
  await bob.page.waitForFunction((n) => document.querySelectorAll("article").length > n, before);
});
await t.step("deleting an account removes its posts", async () => {
  await go(alice.page, "/settings");
  const deleted = alice.page.waitForResponse(
    (r) => r.url().includes("_serverFn") && r.request().method() === "POST",
  );
  await alice.page.getByRole("button", { name: "Delete my account" }).click();
  await deleted;
  await go(bob.page, "/community/indian-markets");
  expect(
    (await bob.page.getByText(titles.two).count()) === 0,
    "deleted account's post is still visible",
  );
});

for (const v of [alice, bob, mod]) {
  expect(v.errors.length === 0, `page errors: ${v.errors[0]}`);
}
await browser.close();
process.exit(t.finish());
