"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertsManager } from "@/components/alerts";
import { Convert } from "@/components/convert";
import { ActivityRows } from "@/components/money";
import { Amount, Icon, PageBar, SectionHead } from "@/components/ui";
import { useStore } from "@/lib/db/store";
import { walletBalances } from "@/lib/money/balances";
import { ruleSummary } from "@/lib/money/rules";
import type { Balances } from "@/lib/money/rules";
import { liveRate } from "@/lib/money/runner";

export default function Money() {
  const store = useStore();
  const { state, ready } = store;
  const ap = state.autopilot;
  const [bal, setBal] = useState<Balances | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const refresh = useCallback(async () => {
    if (!ap?.wallet) return;
    const [b, r] = await Promise.all([walletBalances(ap.wallet), liveRate()]);
    setBal(b);
    setRate(r);
  }, [ap?.wallet]);
  useEffect(() => void refresh(), [refresh]);
  if (!ready) return null;
  const conversions = state.activity.filter((a) => a.kind === "conversion");

  return (
    <div>
      <PageBar title="money" sub="your balances, conversions, money rules and alerts" />
      <div className="grid gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8 lg:px-8">
        <div className="space-y-6">
          <section>
            <SectionHead title="balances" href={ap?.wallet ? "/payment-wallet" : undefined} link="payment wallet" />
            {!ap?.wallet ? (
              <p className="callout callout-amber block text-[13px]">Set up your payment wallet to see balances here. <Link href="/payment-wallet" className="font-semibold underline underline-offset-2">Get started</Link>.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {(["USDT", "cNGN"] as const).map((t) => (
                  <div key={t} className="panel px-4 py-3.5">
                    <div className="text-[12.5px] text-muted">{t === "USDT" ? "US dollars" : "Naira"}</div>
                    {bal ? <Amount value={bal[t]} token={t} className="figure mt-1 block truncate text-[20px]" /> : <div className="figure mt-1 text-[20px]">—</div>}
                    {bal && rate && <div className="mt-0.5 text-[12px] text-muted">{t === "USDT" ? `≈ ${(bal.USDT * rate).toLocaleString("en-US", { maximumFractionDigits: 0 })} cNGN` : `≈ $${(bal.cNGN / rate).toLocaleString("en-US", { maximumFractionDigits: 2 })}`}</div>}
                  </div>
                ))}
              </div>
            )}
            {bal && rate && <p className="mt-1.5 px-1 text-[12px] text-muted">≈ values use Textile&rsquo;s live indicative rate, not a quote.</p>}
          </section>

          <section>
            <SectionHead title="convert" />
            {ap?.wallet ? <Convert store={store} balances={bal} onDone={refresh} /> : <p className="px-1 text-[13px] text-muted">Available once your payment wallet is set up.</p>}
          </section>

          <section>
            <SectionHead title="conversion history" href={conversions.length ? "/history?type=conversion" : undefined} link="all" />
            <div className="panel">{conversions.length ? <ActivityRows items={conversions.slice(0, 5)} /> : <p className="px-4 py-4 text-[13px] text-muted">No conversions yet.</p>}</div>
          </section>
        </div>

        <div className="space-y-6">
          <section>
            <SectionHead title="money rules" href="/rules" link="all rules" />
            <div className="panel">
              {!state.rules.length ? (
                <p className="px-4 py-4 text-[13px] text-muted">No rules yet. Keep a minimum, convert when low, keep a share in dollars, or cap automated transfers.</p>
              ) : (
                <ul className="rows">
                  {state.rules.slice(0, 5).map((r) => (
                    <li key={r.id}>
                      <Link href={`/rules/${r.id}`} className="row">
                        <span className="flex min-w-0 items-center gap-3"><span className="tile"><Icon name={r.status === "paused" ? "pause" : "rules"} size={17} /></span><span className="min-w-0"><span className="row-title">{r.name}</span><span className="row-sub">{r.status === "paused" ? "Paused · " : ""}{ruleSummary(r)}</span></span></span>
                        <Icon name="chev" size={16} className="chev" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link href="/rules/new" className="btn btn-ghost mt-2.5 w-full"><Icon name="plus" size={16} />add a money rule</Link>
          </section>

          <section>
            <SectionHead title="balance alerts" />
            <AlertsManager store={store} />
          </section>
        </div>
      </div>
    </div>
  );
}
