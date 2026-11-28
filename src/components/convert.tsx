"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { quoteConversion } from "@/lib/autopilot/browser";
import { TOKENS, type TokenSymbol } from "@/lib/celo/config";
import type { useStore } from "@/lib/db/store";
import { walletBalances } from "@/lib/money/balances";
import { ConvertError, everydayExecute, everydayQuote } from "@/lib/money/everyday";
import { accessState, atomicOf, confirm as verifyActivity, conversionsAvailable, liveRate, runActivity } from "@/lib/money/runner";
import type { Balances } from "@/lib/money/rules";
import type { FirmQuote } from "@/lib/textile/client";
import { friendly } from "@/lib/textile/errors";
import type { Activity } from "@/lib/types";
import { useWallet } from "./wallet";
import { Amount } from "./ui";

const human = (atomic: string, t: TokenSymbol) => Number(atomic) / 10 ** TOKENS[t].decimals;
const NAME = (t: TokenSymbol) => (t === "USDT" ? "USD₮" : "cNGN");
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
type Source = "everyday" | "payment";
interface Q { rfqId: string; takerPays: string; buyAmount: string; feeAmount: string; expiresAt: string; sealed?: string; firm?: FirmQuote }
interface Err { message: string; detail?: string }

/**
 * Convert between USD₮ and cNGN with a firm Textile quote: choose the wallet →
 * amount → quote preview (rate, fee, expiry) → confirm → verified on Celo.
 * The quoting wallet, the proof signer, the taker and the sender are the same wallet.
 */
export function Convert({ store, balances: paymentBalances, onDone }: { store: ReturnType<typeof useStore>; balances: Balances | null; onDone?(): void }) {
  const { state } = store;
  const ap = state.autopilot;
  const w = useWallet();
  const [paymentOk, setPaymentOk] = useState<boolean | null>(null);
  const [source, setSource] = useState<Source>("everyday");
  const [sell, setSell] = useState<TokenSymbol>("USDT");
  const buy: TokenSymbol = sell === "USDT" ? "cNGN" : "USDT";
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [quote, setQuote] = useState<Q | null>(null);
  const [err, setErr] = useState<Err>();
  const [rate, setRate] = useState<number | null>(null);
  const [everydayBal, setEverydayBal] = useState<Balances | null>(null);
  const [result, setResult] = useState<Activity | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    void conversionsAvailable().then((ok) => { setPaymentOk(ok); if (ok && ap?.sealedPolicy) setSource("payment"); });
    void liveRate().then(setRate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (w.address) void walletBalances(w.address).then(setEverydayBal); }, [w.address, result]);
  useEffect(() => {
    if (!quote) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [quote]);

  const access = accessState(state);
  const paymentReady = !!ap?.sealedPolicy && access !== "none" && access !== "revoked" && access !== "expired";
  const bal = source === "everyday" ? everydayBal : paymentBalances;
  const left = quote ? Math.max(0, Math.floor((Date.parse(quote.expiresAt) - now) / 1000)) : 0;
  const expired = !!quote && left <= 0;
  const reset = () => { setQuote(null); setErr(undefined); setResult(null); };
  const fail = (e: unknown) => setErr(e instanceof ConvertError ? { message: e.message, detail: e.detail } : { message: (e as { shortMessage?: string }).shortMessage ?? (e as Error).message });

  function validate(): string | null {
    const n = Number(amount);
    if (!(n > 0)) return "Enter an amount to convert.";
    if (source === "everyday" && !w.address) return "Connect your everyday wallet first.";
    if (source === "everyday" && w.address && !w.onCelo) return "Switch your wallet to the Celo network first.";
    const usd = sell === "USDT" ? n : rate ? n / rate : null;
    if (usd !== null && usd < 1) return `That's below Textile's smallest conversion (about 1 USD₮${sell === "cNGN" && rate ? `, ≈ ${Math.ceil(rate).toLocaleString("en-US")} cNGN` : ""}).`;
    if (bal && n > bal[sell]) return `Your ${source === "everyday" ? "everyday" : "payment"} wallet has ${bal[sell].toLocaleString("en-US", { maximumFractionDigits: 2 })} ${NAME(sell)}.`;
    return null;
  }

  async function getQuote() {
    reset();
    const v = validate();
    if (v) return setErr({ message: v });
    setBusy(source === "everyday" ? "Approve the signature in your wallet…" : "Getting a quote…");
    try {
      const atomic = atomicOf(Number(amount), sell);
      if (source === "everyday") {
        const q = await everydayQuote(w.address!, sell, buy, atomic);
        setQuote({ rfqId: q.rfqId, takerPays: q.quote!.takerPays, buyAmount: q.quote!.buyAmount, feeAmount: q.quote!.feeAmount, expiresAt: q.quote!.expiresAt, firm: q });
      } else {
        const r = await quoteConversion(ap!.sealedPolicy!, ap!.wallet, { sellToken: sell, buyToken: buy, sellAmountAtomic: atomic });
        if (r.ok) setQuote({ rfqId: r.quote.rfqId, takerPays: r.quote.takerPays, buyAmount: r.quote.buyAmount, feeAmount: r.quote.feeAmount, expiresAt: r.quote.expiresAt, sealed: r.sealedQuote });
        else setErr(friendly(r.code, r.error));
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  async function confirm() {
    if (!quote || expired) return;
    setErr(undefined);
    const t = new Date().toISOString();
    const base: Activity = { id: `act_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind: "conversion", status: "processing", createdAt: t, updatedAt: t, key: `convert:${quote.rfqId}`, token: sell, toToken: buy, amount: String(human(quote.takerPays, sell)), toAmount: String(human(quote.buyAmount, buy)), fee: String(human(quote.feeAmount, sell)), rfqId: quote.rfqId, note: source === "everyday" ? "From your everyday wallet" : "From your payment wallet" };
    try {
      let done: Activity;
      if (source === "everyday") {
        const hash = await everydayExecute(w.address!, quote.firm!, sell, { payGasInUsdt: state.settings.payGasInUsdt, onStep: (s) => setBusy(s === "approve" ? "Approve Textile to use your tokens in your wallet…" : s === "swap" ? "Confirm the conversion in your wallet…" : "Checking the result on Celo…") });
        const rec: Activity = { ...base, wallet: w.address!, txHash: hash };
        store.upsertActivity(rec);
        setBusy("Checking the result on Celo…");
        done = rec;
        for (let i = 0; i < 20 && done.status === "processing"; i++) {
          done = await verifyActivity(store, done);
          if (done.status === "processing") await new Promise((r) => setTimeout(r, 3000));
        }
      } else {
        setBusy("Converting…");
        done = await runActivity(store, base, { sealedQuote: quote.sealed });
      }
      setResult(done);
      if (done.status === "completed") onDone?.();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    const ok = result.status === "completed";
    return (
      <div className={`callout ${ok ? "callout-sage" : result.status === "processing" ? "callout-amber" : "callout-red"} block text-[13.5px]`} role="status">
        <div className="font-semibold">{ok ? "Converted and checked on Celo" : result.status === "processing" ? "Sent, waiting for Celo to confirm" : "The conversion didn't go through"}</div>
        {ok && <div className="mt-0.5"><Amount value={result.amount} token={result.token} /> → <Amount value={result.toAmount ?? "0"} token={result.toToken!} /></div>}
        {!ok && (result.refusals?.[0] || result.error) && <div className="mt-0.5 text-ink-2">{result.refusals?.[0] ?? result.error}</div>}
        {!ok && !result.txHash && <div className="mt-0.5 text-[12.5px] text-muted">Nothing left your wallet.</div>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href={`/history/${result.id}`} className="btn btn-ghost btn-sm">{ok ? "See receipt" : "See details"}</Link>
          <button className="btn btn-quiet btn-sm" onClick={() => { reset(); setAmount(""); }}>Convert again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel space-y-4 px-4 py-4">
      <div>
        <div className="text-[12.5px] text-muted">Convert from</div>
        <div className="seg mt-1">
          <button type="button" aria-pressed={source === "everyday"} onClick={() => { setSource("everyday"); reset(); }}>everyday wallet</button>
          <button type="button" aria-pressed={source === "payment"} onClick={() => { setSource("payment"); reset(); }}>payment wallet</button>
        </div>
      </div>

      {source === "payment" && paymentOk === false ? (
        <div className="callout callout-amber block text-[13px]">
          <div className="font-semibold">Not available from the payment wallet yet</div>
          <p className="mt-0.5 text-ink-2">Textile has to confirm the converting wallet is yours. A Face ID payment wallet can&rsquo;t give a confirmation Textile accepts unless subscan has a Textile partner key, so conversions from it are switched off rather than failing. Convert from your everyday wallet, then add the money to your payment wallet.</p>
          <button className="btn btn-ghost btn-sm mt-2" onClick={() => setSource("everyday")}>Use my everyday wallet</button>
        </div>
      ) : source === "payment" && !paymentReady ? (
        <p className="callout callout-amber block text-[13px]">Converting from the payment wallet needs subscan to have access to it. <Link href="/payment-wallet" className="font-semibold underline underline-offset-2">Set it up</Link>.</p>
      ) : (
        <>
          {source === "everyday" && (
            !w.address ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-paper-2 px-3 py-2.5 text-[13px]">
                <span>{w.hasProvider ? "Connect MiniPay or MetaMask to convert from it." : "No wallet found. Open subscan in MiniPay, or install MetaMask."}</span>
                <button className="btn btn-primary btn-sm" disabled={!w.hasProvider || w.connecting} onClick={() => void w.connect()}>{w.connecting ? "Connecting…" : "Connect wallet"}</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-paper-2 px-3 py-2.5 text-[13px]">
                <span>{w.name} · <span className="font-mono">{short(w.address)}</span> · {w.onCelo ? "Celo" : <span className="text-alert">wrong network</span>}</span>
                {!w.onCelo && <button className="btn btn-ghost btn-sm" onClick={() => void w.switchToCelo()}>Switch to Celo</button>}
              </div>
            )
          )}
          <div className="seg">{(["USDT", "cNGN"] as const).map((t) => <button key={t} type="button" aria-pressed={sell === t} onClick={() => { setSell(t); reset(); }}>{t === "USDT" ? "Dollars → naira" : "Naira → dollars"}</button>)}</div>
          <label className="block text-[12.5px] text-muted">
            Amount to convert ({NAME(sell)})
            <input className="input num mt-1 text-[18px]" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setQuote(null); setErr(undefined); }} placeholder={sell === "USDT" ? "10" : "15000"} />
            {bal && <span className="mt-1 block text-[12px]">Available: {bal[sell].toLocaleString("en-US", { maximumFractionDigits: 2 })} {NAME(sell)}</span>}
          </label>
          {rate && !quote && <p className="text-[12px] text-muted">Indicative rate (not a quote): 1 USD₮ ≈ {rate.toLocaleString("en-US", { maximumFractionDigits: 0 })} cNGN. The real price comes with the quote.</p>}

          {quote && (
            <div className="rounded-[14px] border rule bg-paper px-4 py-3" aria-live="polite">
              <div className="flex items-center justify-between text-[12.5px] text-muted"><span>Firm quote from Textile FX</span><span className={expired ? "text-alert" : ""}>{expired ? "Expired" : `Valid for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</span></div>
              <dl className="mt-2 space-y-1.5 text-[13.5px]">
                <div className="flex justify-between gap-3"><dt className="text-muted">From</dt><dd>{source === "everyday" ? `Everyday wallet ${short(w.address ?? "")}` : `Payment wallet ${short(ap?.wallet ?? "")}`}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">You send</dt><dd className="font-semibold"><Amount value={human(quote.takerPays, sell)} token={sell} /></dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">You receive</dt><dd className="font-semibold"><Amount value={human(quote.buyAmount, buy)} token={buy} /></dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Rate (this quote)</dt><dd className="num">1 USD₮ = {(sell === "USDT" ? human(quote.buyAmount, buy) / human(quote.takerPays, sell) : human(quote.takerPays, sell) / human(quote.buyAmount, buy)).toLocaleString("en-US", { maximumFractionDigits: 2 })} cNGN</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Textile fee (included)</dt><dd><Amount value={human(quote.feeAmount, sell)} token={sell} /></dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Network fee</dt><dd className="text-right text-[12.5px] text-muted">{source === "everyday" ? `paid by your wallet in ${state.settings.payGasInUsdt ? "USD₮" : "CELO"}` : "a few cents, in USD₮"}</dd></div>
              </dl>
              <p className="mt-2 text-[12px] text-muted">{source === "everyday" ? "Your wallet will ask you to approve Textile (first time only) and then to confirm the conversion." : "Converts inside your payment wallet, within your limits."} Shown as done only after the transaction is checked on Celo.</p>
            </div>
          )}
          {err && (
            <div className="text-[13px]" role="alert">
              <p className="text-alert">{err.message}</p>
              {err.detail && <details className="mt-1 text-[12px] text-muted"><summary className="cursor-pointer">Technical details</summary><p className="mt-1 break-all font-mono">{err.detail}</p></details>}
            </div>
          )}
          {busy && <p className="text-[13px] text-ink-2" aria-live="polite">{busy}</p>}
          <p className="text-[12px] text-muted">Only US dollars ↔ naira on Celo. Smallest conversion about 1 USD₮.</p>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            {quote && !expired ? (
              <>
                <button className="btn btn-ghost" onClick={reset} disabled={!!busy}>Cancel</button>
                <button className="btn btn-primary" onClick={confirm} disabled={!!busy}>{busy ? "Working…" : "Confirm conversion"}</button>
              </>
            ) : (
              <button className="btn btn-primary col-span-2" onClick={getQuote} disabled={!!busy}>{busy ? "Working…" : expired ? "Get a new quote" : "Get a quote"}</button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
