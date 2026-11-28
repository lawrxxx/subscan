"use client";
import { useState } from "react";
import { txUrl } from "@/lib/celo/config";
import { destinationOf } from "@/lib/money/destinations";
import type { Activity, Recipient } from "@/lib/types";
import { AddressBlock } from "./recipients";
import { Icon, StatusPill } from "./ui";

const NAME = (t: string) => (t === "USDT" ? "USD₮" : "cNGN");
const fmt = (v: string | undefined, t: string) => (v ? `${Number(v).toLocaleString("en-US", { maximumFractionDigits: t === "USDT" ? 6 : 2 })} ${NAME(t)}` : "—");
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Verified = completed and its receipt re-read on Celo with the expected token transfer. */
export const isVerified = (a: Activity) => a.status === "completed" && !!a.txHash && !!a.verifiedAt;

function lines(a: Activity, wallet?: string, recipient?: Recipient) {
  const out: [string, string][] = [
    ["Type", a.kind === "conversion" ? "Conversion" : "Transfer"],
    [a.kind === "conversion" ? "Converted" : "Amount sent", fmt(a.amount, a.token)],
  ];
  if (a.kind === "conversion") out.push(["Received", fmt(a.toAmount, a.toToken ?? "")]);
  if (a.fee) out.push(["Textile fee (included)", fmt(a.fee, a.token)]);
  if (a.kind === "transfer") {
    out.push(["Recipient", a.recipientName ?? "—"]);
    if (recipient) out.push(["Receives on", destinationOf(recipient).name]);
    out.push(["Recipient address", a.recipient ?? "—"]);
  } else out.push(["Wallet", a.wallet ? `Everyday wallet ${a.wallet}` : wallet ? `Payment wallet ${wallet}` : "—"]);
  out.push(["Network", "Celo (chain 42220)"], ["Date and time", when(a.confirmedAt ?? a.createdAt)], ["Status", a.status === "completed" ? (a.verifiedAt ? "Completed, checked on Celo" : "Completed") : a.status], ["Transaction hash", a.txHash ?? "None (nothing was sent)"]);
  return out;
}

/** Receipt for a verified transaction; a plain status card otherwise. */
export function Receipt({ a, wallet, recipient }: { a: Activity; wallet?: string; recipient?: Recipient }) {
  const verified = isVerified(a);
  const [copied, setCopied] = useState(false);
  const rows = lines(a, wallet, recipient);
  const text = `subscan ${verified ? "receipt" : "transaction status"}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}${a.txHash ? `\nExplorer: ${txUrl(a.txHash)}` : ""}\n`;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <section className="panel receipt" aria-label={verified ? "Receipt" : "Transaction status"}>
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <div className="text-[12.5px] text-muted">{verified ? "Receipt" : "Transaction status"}</div>
          <div className="figure mt-1 text-[24px]">{a.kind === "conversion" ? <>{fmt(a.amount, a.token)} <span className="text-muted">→</span> {fmt(a.toAmount, a.toToken ?? "")}</> : fmt(a.amount, a.token)}</div>
        </div>
        <StatusPill status={a.status} />
      </div>
      <dl className="rows mt-3 border-t rule text-[13.5px]">
        {rows.filter(([k]) => k !== "Recipient address" && k !== "Transaction hash").map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 px-4 py-2.5"><dt className="shrink-0 text-muted">{k}</dt><dd className="text-right">{v}</dd></div>
        ))}
      </dl>
      {a.recipient && <div className="border-t rule px-4 py-3"><div className="mb-1.5 text-[12.5px] text-muted">Recipient address</div><AddressBlock address={a.recipient} /></div>}
      <div className="border-t rule px-4 py-3">
        <div className="mb-1.5 text-[12.5px] text-muted">Transaction hash</div>
        {a.txHash ? <div className="rounded-[12px] bg-paper-2 px-3 py-2.5 font-mono text-[12.5px] break-all">{a.txHash}</div> : <div className="text-[13px] text-muted">None. Nothing was sent.</div>}
      </div>
      {a.txHash && (
        <div className="no-print flex flex-wrap gap-2 border-t rule px-4 py-3">
          <button className="btn btn-ghost btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(a.txHash!); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } }}><Icon name="copy" size={15} />{copied ? "Copied" : "Copy hash"}</button>
          <a className="btn btn-ghost btn-sm" href={txUrl(a.txHash)} target="_blank" rel="noreferrer"><Icon name="arrow" size={15} />Open on Celoscan</a>
          {verified && (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => { const u = URL.createObjectURL(new Blob([text], { type: "text/plain" })); const l = document.createElement("a"); l.href = u; l.download = `subscan-receipt-${a.txHash!.slice(0, 10)}.txt`; l.click(); URL.revokeObjectURL(u); }}><Icon name="upload" size={15} className="rotate-180" />Download</button>
              <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>Print or save as PDF</button>
              {canShare && <button className="btn btn-ghost btn-sm" onClick={() => navigator.share({ title: "subscan receipt", text }).catch(() => {})}>Share</button>}
            </>
          )}
        </div>
      )}
      {!verified && a.status === "completed" && a.txHash && <p className="border-t rule px-4 py-2.5 text-[12.5px] text-muted">A receipt is available once subscan has re-checked this transaction on Celo.</p>}
    </section>
  );
}
