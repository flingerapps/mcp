import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/summary.js";

test("a temporary fling says its days left and how to keep it", () => {
  const t = summarize({ name: "Menu", fqdn: "menu.flinger.app", live: true, plan_state: { state: "tryout", days_left: 9 } });
  assert.match(t, /is live at https:\/\/menu\.flinger\.app/);
  assert.match(t, /temporary fling with 9 days left/);
  assert.match(t, /Settings → Plan/);
});

test("a sleeping app says it is asleep and when it is deleted, not 'still building'", () => {
  const t = summarize({ name: "Old", state: "suspended", plan_state: { state: "sleeping", delete_on: "2027-01-20" } });
  assert.match(t, /not live/);
  assert.match(t, /asleep/);
  assert.match(t, /2027-01-20/);
  assert.doesNotMatch(t, /still/);
});

test("an older server sends no plan_state: the sentences are what they were", () => {
  assert.equal(summarize({ name: "A", fqdn: "a.flinger.app", live: true }), '"A" is live at https://a.flinger.app.');
});
