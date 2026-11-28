// Plain-language versions of Textile FX's reason codes. The raw code and request id
// stay available as technical detail; signatures and claim tokens are never shown.
const FRIENDLY: Record<string, string> = {
  proof_of_control_invalid: "We couldn't verify your connected wallet. Please reconnect your wallet and try again.",
  proof_of_control_required: "Textile needs your wallet to confirm it's yours before quoting. Please try again and approve the signature request.",
  proof_of_control_expired: "The wallet confirmation took too long. Please try again.",
  insufficient_funds: "Your wallet doesn't hold enough of the token you're converting from.",
  no_liquidity: "Textile has no liquidity for this amount right now. Try a different amount or later.",
  no_quote: "Textile has no quote for this amount right now. Try a different amount or later.",
  below_minimum: "That's below Textile's smallest conversion (about 1 USD₮).",
  amount_too_small: "That's below Textile's smallest conversion (about 1 USD₮).",
  rate_limited: "Too many requests. Wait a moment and try again.",
  payment_wallet_needs_partner_key: "Conversions from your payment wallet aren't available yet: Textile can't verify a Face ID wallet without a partner key. Convert from your everyday wallet instead.",
};

export interface FriendlyError {
  message: string;
  detail?: string;
}

export function friendly(reason: string | undefined, raw: string | undefined, requestId?: string | null): FriendlyError {
  const key = reason && Object.keys(FRIENDLY).find((k) => reason === k || reason.includes(k));
  const fromRaw = !key && raw ? Object.keys(FRIENDLY).find((k) => raw.includes(k)) : undefined;
  const k = key || fromRaw;
  const minimum = !k && raw && /minimum|too small|below the rfq minimum/i.test(raw);
  return {
    message: k ? FRIENDLY[k] : minimum ? FRIENDLY.below_minimum : raw ? `Textile couldn't quote this: ${raw.replace(/\s*\([a-z_]+\)\s*$/, "")}` : "Textile couldn't quote this right now.",
    detail: [reason ?? (raw?.match(/\(([a-z_]+)\)\s*$/)?.[1]), requestId ? `request ${requestId}` : undefined, raw].filter(Boolean).join(" · ") || undefined,
  };
}
