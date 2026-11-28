"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AddRecipient, RecipientCard, RecipientRow } from "@/components/recipients";
import { ScheduleFields, type ScheduleDetails } from "@/components/schedule-form";
import { ScheduleSummary } from "@/components/schedule-summary";
import { Icon, PageBar } from "@/components/ui";
import { useStore } from "@/lib/db/store";
import { syncPolicy } from "@/lib/money/policy";
import { tokensFor } from "@/lib/money/destinations";

export default function NewTransfer() {
  const store = useStore();
  const router = useRouter();
  const { state, ready } = store;
  const [step, setStep] = useState<"recipient" | "check" | "amount" | "when" | "summary">("recipient");
  const [templateName, setTemplateName] = useState<string>();
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [recipientId, setRecipientId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [details, setDetails] = useState<ScheduleDetails>();
  const [err, setErr] = useState<string>();

  // Starting from a template: prefill recipient, token and amount, then check the recipient. Nothing is sent.
  useEffect(() => {
    if (!ready) return;
    const id = new URLSearchParams(window.location.search).get("template");
    const t = id ? state.templates.find((x) => x.id === id) : undefined;
    const r = t ? state.recipients.find((x) => x.id === t.recipientId && x.confirmedAt) : undefined;
    if (!t || !r) return;
    setRecipientId(r.id);
    setTemplateName(t.name);
    setDetails({ token: tokensFor(r).includes(t.token) ? t.token : tokensFor(r)[0], amount: t.amount, txLimit: t.amount, frequency: "once", firstDate: new Date().toISOString().slice(0, 10) });
    setStep("check");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready) return null;
  const confirmed = state.recipients.filter((r) => r.confirmedAt);
  const recipient = state.recipients.find((r) => r.id === recipientId);
  const n = step === "recipient" || step === "check" ? 1 : step === "amount" ? 2 : 3;
  const tokens = recipient ? tokensFor(recipient) : [];

  return (
    <div className="mx-auto max-w-[640px] lg:mx-0">
      <div className="px-4 pt-4 text-[13px] sm:px-6 lg:px-8 lg:pt-8"><Link href="/transfers" className="inline-flex items-center gap-1 text-muted hover:text-ink"><Icon name="back" size={15} />transfers</Link></div>
      <PageBar title="schedule a transfer" sub={`${templateName ? `${templateName} · ` : ""}Step ${n} of 3 · ${step === "recipient" || step === "check" ? "who to send to" : step === "amount" ? "how much to send" : step === "when" ? "when to send" : "check and activate"}`} />
      <div className="space-y-4 px-4 pb-10 sm:px-6 lg:px-8">
        {err && <p className="callout callout-red block text-[13px]" role="alert">{err}</p>}
        {step === "recipient" &&
          (adding || !confirmed.length ? (
            <AddRecipient
              existing={state.recipients}
              onCancel={() => (confirmed.length ? setAdding(false) : router.push("/transfers"))}
              onDone={async (r) => {
                store.upsertRecipient(r);
                setRecipientId(r.id);
                setAdding(false);
                setStep("amount");
                await syncPolicy(store).catch((e) => setErr(`Recipient saved here, but subscan's server couldn't be updated yet: ${(e as Error).message}. Transfers to them will be refused until it is.`));
              }}
            />
          ) : (
            <>
              <div className="panel">
                <ul className="rows">
                  {confirmed.map((r) => (
                    <li key={r.id}>
                      <button className="w-full text-left hover:bg-paper-2/50" onClick={() => { setRecipientId(r.id); setDetails(undefined); setTemplateName(undefined); setStep("check"); }}>
                        <RecipientRow r={r}><Icon name="chev" size={16} className="chev" /></RecipientRow>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <button className="btn btn-ghost w-full" onClick={() => setAdding(true)}><Icon name="plus" size={16} />someone new</button>
            </>
          ))}
        {step === "check" && recipient && (
          <>
            <div className="panel px-4 py-4">
              <div className="mb-3 text-[13.5px] text-ink-2">Send to this saved recipient? Check the details first.</div>
              <RecipientCard r={recipient} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button className="btn btn-ghost" onClick={() => { setStep("recipient"); setTemplateName(undefined); }}>Choose someone else</button>
              <button className="btn btn-primary" onClick={() => setStep("amount")}>Use this recipient</button>
            </div>
          </>
        )}
        {(step === "amount" || step === "when") && recipient && <div className="panel"><RecipientRow r={recipient} /></div>}
        {step === "amount" && recipient && (
          <ScheduleFields key="amount" part="amount" tokens={tokens} initial={details} onBack={() => setStep("check")} submitLabel="Next" onSubmit={(d) => { setDetails((x) => ({ ...(x ?? d), token: d.token, amount: d.amount, txLimit: d.txLimit })); setStep("when"); }} />
        )}
        {step === "when" && recipient && details && (
          <ScheduleFields key="when" part="when" tokens={tokens} initial={details} onBack={() => setStep("amount")} submitLabel="Review" onSubmit={(d) => { setDetails({ ...details, frequency: d.frequency, firstDate: d.firstDate, endDate: d.endDate, maxTotal: d.maxTotal }); setStep("summary"); }} />
        )}
        {step === "summary" && recipient && details && (
          <>
            <ScheduleSummary state={state} recipient={recipient} d={details} />
            {!templateName && (
              <label className="flex items-center gap-2.5 px-1 text-[13.5px]">
                <input type="checkbox" className="accent-[var(--color-accent)]" checked={saveTemplate} onChange={(e) => setSaveTemplate(e.target.checked)} />
                Also save as a template for next time
              </label>
            )}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button className="btn btn-ghost" onClick={() => setStep("when")}>Back</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const t = new Date().toISOString();
                  const id = `sch_${Date.now().toString(36)}`;
                  store.upsertSchedule({ id, recipientId: recipient.id, ...details, status: "active", createdAt: t, updatedAt: t });
                  if (saveTemplate) store.upsertTemplate({ id: `tpl_${Date.now().toString(36)}`, name: `Send ${recipient.name} ${Number(details.amount).toLocaleString("en-US")} ${details.token === "USDT" ? "USD₮" : "cNGN"}`, recipientId: recipient.id, token: details.token, amount: details.amount, createdAt: t, updatedAt: t });
                  router.push(`/transfers/${id}`);
                }}
              >
                Activate schedule
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
