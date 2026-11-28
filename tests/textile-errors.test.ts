import { test } from "node:test";
import assert from "node:assert/strict";
import { friendly } from "../src/lib/textile/errors.ts";

test("Textile reason codes become plain language, with the raw code kept as detail", () => {
  const e = friendly("proof_of_control_invalid", "The signature does not match the taker wallet", "req_1");
  assert.equal(e.message, "We couldn't verify your connected wallet. Please reconnect your wallet and try again.");
  assert.match(e.detail!, /proof_of_control_invalid · request req_1/);
  assert.match(friendly("insufficient_funds", "x").message, /doesn't hold enough/);
  assert.match(friendly(undefined, "buyAmount is below the RFQ minimum (1438964000 atomic units)").message, /smallest conversion/);
  assert.match(friendly("payment_wallet_needs_partner_key", "x").message, /everyday wallet/);
  assert.match(friendly(undefined, "Something odd (weird_code)").message, /Textile couldn't quote this: Something odd/);
});
