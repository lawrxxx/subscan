import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateAlerts, showing } from "../src/lib/money/alerts.ts";
import { migrate } from "../src/lib/db/migrate.ts";
import type { BalanceAlert } from "../src/lib/types.ts";

const T = "2026-11-28T10:00:00.000Z";
const alert: BalanceAlert = { id: "a1", token: "cNGN", below: "5000", status: "active", createdAt: T, updatedAt: T };

test("an alert fires once when the balance drops below, and stays quiet after dismissing", () => {
  let r = evaluateAlerts([alert], { USDT: 10, cNGN: 3000 }, T);
  assert.equal(r.fired.length, 1);
  assert.equal(showing(r.alerts).length, 1);
  r = evaluateAlerts(r.alerts, { USDT: 10, cNGN: 2000 }, T); // still below: no new trigger
  assert.equal(r.fired.length, 0);
  const seen = r.alerts.map((a) => ({ ...a, seenAt: T }));
  r = evaluateAlerts(seen, { USDT: 10, cNGN: 1000 }, T);
  assert.equal(r.fired.length, 0);
  assert.equal(showing(r.alerts).length, 0, "dismissed alerts don't come back on refresh");
});
test("it re-arms when the balance goes back above, then can fire again", () => {
  let r = evaluateAlerts([{ ...alert, triggeredAt: T, seenAt: T }], { USDT: 10, cNGN: 9000 }, T);
  assert.equal(r.alerts[0].triggeredAt, undefined);
  r = evaluateAlerts(r.alerts, { USDT: 10, cNGN: 100 }, T);
  assert.equal(r.fired.length, 1);
});
test("paused alerts never fire", () => {
  assert.equal(evaluateAlerts([{ ...alert, status: "paused" }], { USDT: 0, cNGN: 0 }, T).fired.length, 0);
});
test("damaged saved data is cleaned instead of breaking the app", () => {
  const s = migrate({
    version: 2,
    settings: null,
    recipients: [{ id: "r1", name: "Ok", address: "0x044d4b5c1a7b247d9c03e192e88c91d260f669c8", createdAt: T }, { id: "r2", name: "Bad", address: "nope" }, null, { id: "r3", name: "Old Busha", address: "0x00000000000000000000000000000000000000aa", destination: "busha" }],
    templates: [{ id: "t1", recipientId: "r1", token: "cNGN", amount: "5000", name: "x" }, { id: "t2", recipientId: "r1", token: "DOGE", amount: "1" }],
    alerts: "corrupt",
    rules: [],
    schedules: [],
    activity: [{ nope: true }],
  } as never);
  assert.deepEqual(s.recipients.map((r) => r.id), ["r1", "r3"]);
  assert.equal(s.recipients[1].destination, "celo_wallet");
  assert.deepEqual(s.templates.map((t) => t.id), ["t1"]);
  assert.deepEqual(s.alerts, []);
  assert.deepEqual(s.activity, []);
  assert.equal(s.settings.payGasInUsdt, false);
  // A save from before templates/alerts existed loads with empty lists.
  const old = migrate({ version: 2, settings: { payGasInUsdt: true }, recipients: [], rules: [], schedules: [], activity: [] } as never);
  assert.deepEqual([old.templates, old.alerts], [[], []]);
});
