// Balance alerts. Pure: given the alerts and today's balances, what changed?
// An alert triggers once when the balance drops below its threshold, stays quiet
// after the user dismisses it, and re-arms only when the balance rises above again.
import type { BalanceAlert } from "../types.ts";
import type { Balances } from "./rules.ts";

export function evaluateAlerts(alerts: BalanceAlert[], bal: Balances, nowIso: string): { alerts: BalanceAlert[]; fired: BalanceAlert[] } {
  const fired: BalanceAlert[] = [];
  const next = alerts.map((a) => {
    if (a.status !== "active") return a;
    const have = bal[a.token];
    const below = have < Number(a.below);
    if (below && !a.triggeredAt) {
      const t = { ...a, triggeredAt: nowIso, triggeredBalance: String(have), seenAt: undefined, lastCheckedAt: nowIso };
      fired.push(t);
      return t;
    }
    if (!below && a.triggeredAt) return { ...a, triggeredAt: undefined, triggeredBalance: undefined, seenAt: undefined, lastCheckedAt: nowIso };
    return { ...a, lastCheckedAt: nowIso };
  });
  return { alerts: next, fired };
}

/** Alerts to show: triggered and not yet dismissed. */
export const showing = (alerts: BalanceAlert[]) => alerts.filter((a) => a.status === "active" && a.triggeredAt && !a.seenAt);

export const alertText = (a: Pick<BalanceAlert, "token" | "below">) => `${a.token === "USDT" ? "USD₮" : "cNGN"} below ${Number(a.below).toLocaleString("en-US")}`;
