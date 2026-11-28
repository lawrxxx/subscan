"use client";
import Link from "next/link";
import { useState } from "react";
import type { useStore } from "@/lib/db/store";
import { tokensFor } from "@/lib/money/destinations";
import type { TokenSymbol, TransferTemplate } from "@/lib/types";
import { Amount, Avatar, Icon } from "./ui";

/** Saved transfers ("Send Mum 5,000 cNGN"). Using one only prefills a transfer; it never sends. */
export function TemplatesManager({ store }: { store: ReturnType<typeof useStore> }) {
  const { state } = store;
  const [editing, setEditing] = useState<TransferTemplate | "new" | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const confirmed = state.recipients.filter((r) => r.confirmedAt);
  if (!confirmed.length) return <p className="callout callout-amber block text-[13px]">Save a recipient first, then you can save transfers you repeat often.</p>;
  return (
    <div className="space-y-3">
      {editing === "new" ? (
        <div className="panel"><TemplateForm store={store} onDone={() => setEditing(null)} /></div>
      ) : (
        <button className="btn btn-ghost w-full" onClick={() => setEditing("new")}><Icon name="plus" size={16} />new template</button>
      )}
      {state.templates.length > 0 && (
        <div className="panel">
          <ul className="rows">
            {state.templates.map((t) => {
              const r = state.recipients.find((x) => x.id === t.recipientId);
              if (editing !== "new" && editing?.id === t.id) return <li key={t.id}><TemplateForm store={store} initial={t} onDone={() => setEditing(null)} /></li>;
              return (
                <li key={t.id}>
                  <div className="row">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={r?.name ?? "?"} size={36} />
                      <span className="min-w-0"><span className="row-title">{t.name}</span><span className="row-sub">To {r?.name ?? "removed recipient"} · <Amount value={t.amount} token={t.token} />{t.description ? ` · ${t.description}` : ""}</span></span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <Link href={`/transfers/new?template=${t.id}`} className="btn btn-primary btn-sm">Use</Link>
                      <button className="btn btn-quiet btn-sm" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>Edit</button>
                      {removing === t.id ? (
                        <button className="btn btn-danger btn-sm" onClick={() => { store.removeTemplate(t.id); setRemoving(null); }}>Delete</button>
                      ) : (
                        <button className="btn btn-quiet btn-sm" onClick={() => setRemoving(t.id)} aria-label={`Delete ${t.name}`}><Icon name="trash" size={15} /></button>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="px-1 text-[12.5px] text-muted">Using a template fills in a new transfer. You still choose when it goes and check everything before it&rsquo;s scheduled.</p>
    </div>
  );
}

export function TemplateForm({ store, initial, preset, onDone }: { store: ReturnType<typeof useStore>; initial?: TransferTemplate; preset?: Partial<TransferTemplate>; onDone(): void }) {
  const confirmed = store.state.recipients.filter((r) => r.confirmedAt);
  const seed = initial ?? preset;
  const [recipientId, setRecipientId] = useState(seed?.recipientId ?? confirmed[0]?.id ?? "");
  const r = confirmed.find((x) => x.id === recipientId);
  const tokens = r ? tokensFor(r) : [];
  const [token, setToken] = useState<TokenSymbol>(seed?.token ?? tokens[0] ?? "cNGN");
  const [amount, setAmount] = useState(seed?.amount ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [err, setErr] = useState<string>();
  const tok = tokens.includes(token) ? token : tokens[0];
  const unit = tok === "USDT" ? "USD₮" : "cNGN";
  return (
    <form
      className="space-y-3 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!r) return setErr("Choose a recipient.");
        if (!(Number(amount) > 0)) return setErr("Enter an amount.");
        const t = new Date().toISOString();
        store.upsertTemplate({ id: initial?.id ?? `tpl_${Date.now().toString(36)}`, name: name.trim() || `Send ${r.name} ${Number(amount).toLocaleString("en-US")} ${unit}`, recipientId: r.id, token: tok, amount: String(Number(amount)), description: description.trim() || undefined, createdAt: initial?.createdAt ?? t, updatedAt: t });
        onDone();
      }}
    >
      <label className="block text-[12.5px] text-muted">Recipient
        <select className="input mt-1" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
          {confirmed.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      {tokens.length > 1 ? (
        <div className="seg">{tokens.map((t) => <button key={t} type="button" aria-pressed={tok === t} onClick={() => setToken(t)}>{t === "USDT" ? "US dollars (USD₮)" : "Naira (cNGN)"}</button>)}</div>
      ) : (
        <p className="text-[12.5px] text-muted">In {unit}, the only token {r?.name ?? "this recipient"} can receive.</p>
      )}
      <label className="block text-[12.5px] text-muted">Amount ({unit})<input className="input num mt-1" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={tok === "USDT" ? "20" : "5000"} /></label>
      <label className="block text-[12.5px] text-muted">Template name (optional)<input className="input mt-1" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={r && Number(amount) > 0 ? `Send ${r.name} ${Number(amount).toLocaleString("en-US")} ${unit}` : "e.g. Send Mum 5,000 cNGN"} /></label>
      <label className="block text-[12.5px] text-muted">Description (optional)<input className="input mt-1" value={description} maxLength={120} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Monthly upkeep" /></label>
      {err && <p className="text-[13px] text-alert" role="alert">{err}</p>}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
        <button className="btn btn-primary">{initial ? "Save template" : "Create template"}</button>
      </div>
    </form>
  );
}
