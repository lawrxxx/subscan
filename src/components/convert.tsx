"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { quoteConversion, type QuoteView } from "@/lib/autopilot/browser";
import { TOKENS, type TokenSymbol } from "@/lib/celo/config";
import type { useStore } from "@/lib/db/store";
import { accessState, atomicOf, liveRate, runActivity } from "@/lib/money/runner";
import type { Balances } from "@/lib/money/rules";
import type { Activity } from "@/lib/types";
import { Amount } from "./ui";

const human = (atomic: string, t: TokenSymbol) => Number(atomic) / 10 ** TOKENS[t].decimals;
const NAME = (t: TokenSymbol) => (t === "USDT" ? "USD₮" : "cNGN");

/** Convert between USD₮ and cNGN: amount → firm Textile quote preview → confirm → verified result. */
export function Convert({ store, balances, onDone }: { store: ReturnType<typeof useStore>; balances: Balances | null; onDone?(): void }) {
  const { state } = store;
  const ap = state.autopilot;
  const [sell, setSell] = useState<TokenSymbol>("USDT");
  const buy: TokenSymbol = sell === "USDT" ? "cNGN" : "USDT";
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState<"quote" | "convert" | null>(null);
  const [quote, setQuote] = useState<{ view: QuoteView; sealed: string } | null>(null);
  const [err, setErr] = useState<string>();
  const [indicative, setIndicative] = useState<number | null>(null);
  const [result, setResult] = useState<Activity | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!quote) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [quote]);
  const access = accessState(state);
  const left = quote ? Math.max(0, Math.floor((Date.parse(quote.view.expiresAt) - now) / 1000)) : 0;
  const expired = !!quote && left <= 0;
  const reset = () => { setQuote(null); setErr(undefined); setResult(null); setIndicative(null); };

  if (!ap?.sealedPolicy || access === "none" || access === "revoked" || access === "expired")
    return <p className="callout callout-amber block text-[13px]">Converting needs subscan to have access to your payment wallet. <Link href="/payment-wallet" className="font-semibold underline underline-offset-2">{access === "expired" ? "Renew access" : "Set it up"}</Link>.</p>;

  async function getQuote() {
    reset();
    const n = Number(amount);
    if (!(n > 0)) return setErr("Enter an amount to convert.");
    if (balances && n > balances[sell]) return setErr(`You have ${balances[sell].toLocaleString("en-US")} ${NAME(sell)} in your payment wallet.`);
    setBusy("quote");
    try {
      const r = await quoteConversion(ap!.sealedPolicy!, ap!.wallet, { sellToken: sell, buyToken: buy, sellAmountAtomic: atomicOf(n, sell) });
      if (r.ok) setQuote({ view: r.quote, sealed: r.sealedQuote });
      else {
        setErr(r.error);
        setIndicative(await liveRate());
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function confirm() {
    if (!quote || expired) return;
    setBusy("convert");
    setErr(undefined);
    const t = new Date().toISOString();
    const rec: Activity = { id: `act_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind: "conversion", status: "processing", createdAt: t, updatedAt: t, key: `convert:${quote.view.rfqId}`, token: sell, toToken: buy, amount: String(human(quote.view.takerPays, sell)), toAmount: String(human(quote.view.buyAmount, buy)), note: "Converted by you" };
    const done = await runActivity(store, rec, { sealedQuote: quote.sealed });
    setResult(done);
    setBusy(null);
    if (done.status === "completed") onDone?.();
  }

  if (result) {
    const ok = result.status === "completed";
    return (
      <div className={`callout ${ok ? "callout-sage" : result.status === "processing" ? "callout-amber" : "callout-red"} block text-[13.5px]`} role="status">
        <div className="font-semibold">{ok ? "Converted and checked on Celo" : result.status === "processing" ? "Sent, waiting for Celo to confirm" : "The conversion didn't go through"}</div>
        {ok && <div className="mt-0.5"><Amount value={result.amount} token={result.token} /> → <Amount value={result.toAmount ?? "0"} token={result.toToken!} /></div>}
        {!ok && (result.refusals?.[0] || result.error) && <div className="mt-0.5 text-ink-2">{result.refusals?.[0] ?? result.error}</div>}
        {!ok && !result.txHash && <div className="mt-0.5 text-[12.5px] text-muted">Nothing left your payment wallet.</div>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href={`/history/${result.id}`} className="btn btn-ghost btn-sm">{ok ? "See receipt" : "See details"}</Link>
          <button className="btn btn-quiet btn-sm" onClick={() => { reset(); setAmount(""); }}>Convert again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel space-y-4 px-4 py-4">
      <div className="flex items-center gap-2">
        <div className="seg">{(["USDT", "cNGN"] as const).map((t) => <button key={t} type="button" aria-pressed={sell === t} onClick={() => { setSell(t); reset(); }}>{t === "USDT" ? "Dollars → naira" : "Naira → dollars"}</button>)}</div>
      </div>
      <label className="block text-[12.5px] text-muted">
        Amount to convert ({NAME(sell)})
        <input className="input num mt-1 text-[18px]" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setQuote(null); }} placeholder={sell === "USDT" ? "10" : "15000"} />
        {balances && <span className="mt-1 block text-[12px]">Available: {balances[sell].toLocaleString("en-US", { maximumFractionDigits: 2 })} {NAME(sell)}</span>}
      </label>

      {quote && (
        <div className="rounded-[14px] border rule bg-paper px-4 py-3" aria-live="polite">
          <div className="flex items-center justify-between text-[12.5px] text-muted"><span>Firm quote from Textile FX</span><span className={expired ? "text-alert" : ""}>{expired ? "Expired" : `Valid for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</span></div>
          <dl className="mt-2 space-y-1.5 text-[13.5px]">
            <div className="flex justify-between gap-3"><dt className="text-muted">You send</dt><dd className="font-semibold"><Amount value={human(quote.view.takerPays, sell)} token={sell} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">You receive</dt><dd className="font-semibold"><Amount value={human(quote.view.buyAmount, buy)} token={buy} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Rate (this quote)</dt><dd className="num">1 USD₮ = {(sell === "USDT" ? human(quote.view.buyAmount, buy) / human(quote.view.takerPays, sell) : human(quote.view.takerPays, sell) / human(quote.view.buyAmount, buy)).toLocaleString("en-US", { maximumFractionDigits: 2 })} cNGN</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Textile fee (included)</dt><dd><Amount value={human(quote.view.feeAmount, sell)} token={sell} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Network fee</dt><dd className="text-right text-[12.5px] text-muted">a few cents, paid in USD₮</dd></div>
          </dl>
          <p className="mt-2 text-[12px] text-muted">Converts inside your payment wallet, within your limits. Shown as done only after the transaction is checked on Celo.</p>
        </div>
      )}
      {err && (
        <div className="text-[13px]" role="alert">
          <p className="text-alert">{err}</p>
          {indicative && <p className="mt-1 text-[12.5px] text-muted">For reference, Textile&rsquo;s indicative rate is about 1 USD₮ = {indicative.toLocaleString("en-US", { maximumFractionDigits: 0 })} cNGN. That&rsquo;s not a quote.</p>}
        </div>
      )}
      <p className="text-[12px] text-muted">Only US dollars ↔ naira on Celo. Smallest conversion about 1 USD₮.</p>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        {quote && !expired ? (
          <>
            <button className="btn btn-ghost" onClick={reset} disabled={busy === "convert"}>Cancel</button>
            <button className="btn btn-primary" onClick={confirm} disabled={!!busy}>{busy === "convert" ? "Converting…" : "Confirm conversion"}</button>
          </>
        ) : (
          <button className="btn btn-primary col-span-2" onClick={getQuote} disabled={!!busy}>{busy === "quote" ? "Getting a quote…" : expired ? "Get a new quote" : "Get a quote"}</button>
        )}
      </div>
    </div>
  );
}

