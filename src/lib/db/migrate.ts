// Loading saved data, including data from older versions. Pure.
import type { Activity, AppSettings, AppState, PaymentWalletState } from "../types.ts";

export const EMPTY: AppState = { version: 2, settings: { payGasInUsdt: false }, recipients: [], rules: [], schedules: [], activity: [], templates: [], alerts: [] };

const LISTS = ["recipients", "rules", "schedules", "activity", "templates", "alerts"] as const;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** Keep only well-formed records so a damaged or hand-edited save can't break the app. */
function clean(s: AppState): AppState {
  const out = { ...s } as AppState;
  for (const k of LISTS) (out as unknown as Record<string, unknown[]>)[k] = (Array.isArray(s[k]) ? (s[k] as unknown[]) : []).filter((x) => isObj(x) && typeof x.id === "string");
  out.recipients = out.recipients.filter((r) => typeof r.name === "string" && ADDRESS.test(r.address)).map((r) => ((r.destination as string) === "busha" ? { ...r, destination: "celo_wallet" as const } : r));
  out.templates = out.templates.filter((t) => typeof t.recipientId === "string" && (t.token === "USDT" || t.token === "cNGN") && Number(t.amount) > 0);
  out.alerts = out.alerts.filter((a) => (a.token === "USDT" || a.token === "cNGN") && Number(a.below) > 0);
  out.settings = { ...EMPTY.settings, ...(isObj(s.settings) ? s.settings : {}) };
  return out;
}

interface LegacyPayment {
  id: string;
  createdAt: string;
  merchant: string;
  destinationToken: "USDT" | "cNGN";
  destinationAmount: string;
  recipient?: `0x${string}`;
  status: string;
  steps?: { kind: string; hash?: `0x${string}` }[];
}

/**
 * Bring data from older versions forward. Data the app no longer uses is dropped;
 * confirmed on-chain payments are kept as completed transfers so the history stays honest.
 */
export function migrate(saved: Record<string, unknown> | null): AppState {
  if (!saved) return EMPTY;
  if (saved.version === 2) {
    return clean({ ...EMPTY, ...(saved as unknown as AppState) });
  }
  const settings = (saved.settings ?? {}) as AppSettings & Record<string, unknown>;
  const old = (saved.autopilot ?? undefined) as (PaymentWalletState & { recipients?: unknown }) | undefined;
  const payments = (Array.isArray(saved.payments) ? saved.payments : []) as LegacyPayment[];
  const activity: Activity[] = payments
    .filter((p) => p.status === "confirmed")
    .map((p) => {
      const hash = p.steps?.find((x) => x.kind === "settlement")?.hash ?? p.steps?.find((x) => x.hash)?.hash;
      return { id: p.id, kind: "transfer" as const, status: "completed" as const, createdAt: p.createdAt, updatedAt: p.createdAt, key: `legacy:${p.id}`, token: p.destinationToken, amount: p.destinationAmount, recipient: p.recipient, recipientName: p.merchant, txHash: hash, note: "Recorded before this update" };
    });
  return {
    ...EMPTY,
    settings: { payGasInUsdt: !!settings.payGasInUsdt, wallet: settings.wallet, agentId: settings.agentId, agentRegistrationTx: settings.agentRegistrationTx, displayName: settings.displayName },
    autopilot: old?.wallet ? { wallet: old.wallet, passkey: old.passkey, enabled: false, sealedPolicy: old.sealedPolicy, agentPublicKey: old.agentPublicKey, limits: old.limits ?? { USDT: "20", cNGN: "30000" }, expiry: old.expiry, grantTx: old.grantTx, grantedAt: old.grantedAt, revokedAt: old.revokedAt, revokeTx: old.revokeTx, templateVersion: 1 } : undefined,
    activity,
  };
}

