"use client";
import { useState } from "react";
import type { useStore } from "@/lib/db/store";
import { alertText } from "@/lib/money/alerts";
import type { BalanceAlert, TokenSymbol } from "@/lib/types";
import { Icon } from "./ui";

/** Create, edit, pause and delete balance alerts. */
export function AlertsManager({ store }: { store: ReturnType<typeof useStore> }) {
  const { state } = store;
  const [editing, setEditing] = useState<BalanceAlert | "new" | null>(null);
  return (
    <div className="space-y-2.5">
      {state.alerts.length > 0 && (
        <div className="panel">
          <ul className="rows">
            {state.alerts.map((a) => (
              <li key={a.id}>
                {editing !== "new" && editing?.id === a.id ? (
                  <AlertForm initial={a} onCancel={() => setEditing(null)} onSave={(x) => { store.upsertAlert(x); setEditing(null); }} />
                ) : (
                  <div className="row">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className={`tile ${a.triggeredAt && a.status === "active" ? "bg-amber-wash text-amber" : ""}`}><Icon name={a.status === "paused" ? "pause" : "alert"} size={17} /></span>
                      <span className="min-w-0">
                        <span className="row-title">{alertText(a)}</span>
                        <span className="row-sub">{a.status === "paused" ? "Paused" : a.triggeredAt ? `Triggered ${new Date(a.triggeredAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} at ${Number(a.triggeredBalance).toLocaleString("en-US")}` : a.lastCheckedAt ? `Checked ${new Date(a.lastCheckedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Not checked yet"}</span>
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-1">
                      <button className="btn btn-quiet btn-sm" onClick={() => store.upsertAlert({ ...a, status: a.status === "active" ? "paused" : "active", updatedAt: new Date().toISOString() })}>{a.status === "active" ? "Pause" : "Resume"}</button>
                      <button className="btn btn-quiet btn-sm" onClick={() => setEditing(a)} aria-label={`Edit alert ${alertText(a)}`}>Edit</button>
                      <button className="btn btn-quiet btn-sm" onClick={() => store.removeAlert(a.id)} aria-label={`Delete alert ${alertText(a)}`}><Icon name="trash" size={15} /></button>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {editing === "new" ? (
        <div className="panel"><AlertForm onCancel={() => setEditing(null)} onSave={(x) => { store.upsertAlert(x); setEditing(null); }} /></div>
      ) : (
        <button className="btn btn-ghost w-full" onClick={() => setEditing("new")}><Icon name="plus" size={16} />add a balance alert</button>
      )}
      <p className="px-1 text-[12px] text-muted">Alerts are checked when subscan is open (on open, then every minute) and show here and on Home. There are no phone or email notifications. Each alert shows once, then waits until your balance goes back above the amount.</p>
    </div>
  );
}

function AlertForm({ initial, onSave, onCancel }: { initial?: BalanceAlert; onSave(a: BalanceAlert): void; onCancel(): void }) {
  const [token, setToken] = useState<TokenSymbol>(initial?.token ?? "cNGN");
  const [below, setBelow] = useState(initial?.below ?? "");
  const [err, setErr] = useState<string>();
  return (
    <form
      className="space-y-3 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!(Number(below) > 0)) return setErr("Enter an amount.");
        const t = new Date().toISOString();
        const changed = !initial || initial.token !== token || initial.below !== String(Number(below));
        onSave({ id: initial?.id ?? `alr_${Date.now().toString(36)}`, token, below: String(Number(below)), status: initial?.status ?? "active", createdAt: initial?.createdAt ?? t, updatedAt: t, ...(changed ? {} : { triggeredAt: initial?.triggeredAt, triggeredBalance: initial?.triggeredBalance, seenAt: initial?.seenAt, lastCheckedAt: initial?.lastCheckedAt }) });
      }}
    >
      <div className="seg">{(["cNGN", "USDT"] as const).map((t) => <button key={t} type="button" aria-pressed={token === t} onClick={() => setToken(t)}>{t === "USDT" ? "US dollars (USD₮)" : "Naira (cNGN)"}</button>)}</div>
      <label className="block text-[12.5px] text-muted">Alert me when it falls below ({token === "USDT" ? "USD₮" : "cNGN"})<input className="input num mt-1" inputMode="decimal" value={below} onChange={(e) => setBelow(e.target.value)} placeholder={token === "USDT" ? "20" : "5000"} /></label>
      {err && <p className="text-[13px] text-alert" role="alert">{err}</p>}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary">{initial ? "Save alert" : "Create alert"}</button>
      </div>
    </form>
  );
}
