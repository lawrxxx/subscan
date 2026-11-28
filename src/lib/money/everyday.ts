"use client";
// Converting from the everyday wallet (MiniPay, MetaMask): the one wallet that both
// signs Textile's proof of control and is the taker and the sender. The same
// address is checked at every step; if the wallet switches account or network
// midway, the flow stops.
import { TEXTILE, TOKENS, type TokenSymbol } from "../celo/config";
import { allowance, currentChainId, ensureCelo, erc20ApproveData, provider, sendTx, waitForReceipt } from "../celo/wallet";
import type { FirmQuote } from "../textile/client";
import { friendly, type FriendlyError } from "../textile/errors";
import { signTakerControl } from "../textile/proof";

export class ConvertError extends Error {
  detail?: string;
  constructor(e: FriendlyError) {
    super(e.message);
    this.detail = e.detail;
  }
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** The wallet's current account and network, read fresh from the provider. */
export async function checkWallet(expected: `0x${string}`) {
  const p = provider();
  if (!p) throw new ConvertError({ message: "No wallet found. Open subscan in MiniPay, or use MetaMask." });
  const accounts = (await p.request({ method: "eth_accounts" })) as string[];
  if (!accounts?.length) throw new ConvertError({ message: "Your wallet isn't connected. Connect it and try again." });
  if (!same(accounts[0], expected)) throw new ConvertError({ message: "Your wallet switched to a different account. Reconnect it and try again.", detail: `expected ${expected}, wallet reports ${accounts[0]}` });
  if ((await currentChainId()) !== 42220) {
    await ensureCelo();
    if ((await currentChainId()) !== 42220) throw new ConvertError({ message: "Switch your wallet to the Celo network and try again." });
  }
}

/** Sign Textile's proof with this wallet, then ask for a firm quote with the same wallet as taker. */
export async function everydayQuote(account: `0x${string}`, sell: TokenSymbol, buy: TokenSymbol, sellAtomic: string): Promise<FirmQuote> {
  await checkWallet(account);
  let proof;
  try {
    proof = await signTakerControl(account);
  } catch (e) {
    throw new ConvertError({ message: "The signature request was declined or failed. Nothing was converted.", detail: (e as { shortMessage?: string }).shortMessage ?? (e as Error).message });
  }
  const r = await fetch("/api/fx/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sellToken: sell, buyToken: buy, sellAmount: sellAtomic, taker: account, takerProof: proof }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ConvertError(friendly(j.reason, j.error, j.requestId));
  const q = j.data as FirmQuote;
  if (q.status !== "quoted" || !q.quote || !q.transactions) throw new ConvertError(friendly(q.reason ?? "no_quote", q.reason));
  if (!same(q.quote.taker, account)) throw new ConvertError({ message: "The quote is for a different wallet, so it was stopped.", detail: `taker ${q.quote.taker}` });
  if (!same(q.quote.reactor, TEXTILE.reactor) || !same(q.transactions.swap.to, TEXTILE.reactor)) throw new ConvertError({ message: "The quote points at an unexpected contract, so it was stopped." });
  if (Number(q.transactions.swap.chainId) !== 42220) throw new ConvertError({ message: "The quote isn't for Celo, so it was stopped." });
  return q;
}

/** Approve (only if needed) and swap from the everyday wallet. Returns the swap hash once it's mined successfully. */
export async function everydayExecute(account: `0x${string}`, q: FirmQuote, sell: TokenSymbol, opts: { payGasInUsdt: boolean; onStep?(s: "approve" | "swap" | "confirming"): void }) {
  const expired = () => Date.now() >= Date.parse(q.quote!.expiresAt);
  await checkWallet(account);
  const need = BigInt(q.quote!.takerPays);
  if ((await allowance(account, sell, TEXTILE.reactor)) < need) {
    if (expired()) throw new ConvertError({ message: "The quote expired. Get a new quote." });
    opts.onStep?.("approve");
    const h = await sendTx(account, { to: TOKENS[sell].address, data: erc20ApproveData(TEXTILE.reactor, need) }, { payGasInUsdt: opts.payGasInUsdt });
    const r = await waitForReceipt(h);
    if (r.status !== "success") throw new ConvertError({ message: "Allowing Textile to use your tokens failed on Celo. Nothing was converted.", detail: h });
  }
  await checkWallet(account);
  if (expired()) throw new ConvertError({ message: "The quote expired before the conversion was sent. Nothing was converted. Get a new quote." });
  opts.onStep?.("swap");
  const swap = q.transactions!.swap;
  const hash = await sendTx(account, { to: swap.to, data: swap.data, value: BigInt(swap.value) }, { payGasInUsdt: opts.payGasInUsdt });
  void fetch("/api/fx/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rfqId: q.rfqId, claimToken: q.claimToken, txHash: hash }) }).catch(() => {});
  opts.onStep?.("confirming");
  return hash;
}
