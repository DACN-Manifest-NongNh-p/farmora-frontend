// B3.1 buyer-led procurement, supplier side: browse published demands, submit a proposal from a lot,
// answer the buyer's negotiation rounds and confirm (or decline) an award within the window.
import { useState } from "react";
import { useNow } from "@/components/orders/useNow";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Facts, Field, History, PageHead, Pill, ReasonDialog, TimeLeft } from "../Buyer/ui/parts";
import { kg, perKg } from "../Buyer/ui/format";
import { CRITERIA_LABEL } from "../Buyer/model/catalog";
import { formatDate, formatDateTime } from "../Buyer/model/time";
import {
  answerAward,
  answerRound,
  counterRound,
  DELIVERY_METHODS,
  lotAvailable,
  lotTradable,
  submitProposal,
  useSupplierData,
  withdrawProposal,
  type ProposalDraft,
} from "./model/store";
import type { MyProposal, OpenDemand } from "./model/types";
import { FormProblem, SellingGate } from "./ui";
import { proposalState } from "./labels";

export function DemandsPage() {
  const data = useSupplierData();
  const mine = (code: string) => data.proposals.find((item) => item.demandCode === code && item.status !== "WITHDRAWN");
  const crops = new Set(data.lots.filter(lotTradable).map((lot) => lot.crop));
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Buyer-led procurement"
        title="Demands from buyers"
        summary={`${data.demands.filter((demand) => demand.status === "PUBLISHED").length} open · ${data.proposals.filter((item) => item.status === "SUBMITTED").length} proposals submitted`}
        help="Buyers publish what they need, with quantity, delivery window and how they weigh price, quality, capacity and delivery time. Submit a proposal from a published lot before the deadline. The buyer may negotiate and then award; you confirm the award to create a transaction."
      />
      <section className="ph-card bo-panel">
        {data.demands.length === 0 ? (
          <p className="ph-empty">No demands right now.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Demand</th>
                  <th>Buyer</th>
                  <th className="at-num">Quantity</th>
                  <th>Delivery</th>
                  <th>Deadline</th>
                  <th>Your proposal</th>
                </tr>
              </thead>
              <tbody>
                {data.demands.map((demand) => {
                  const proposal = mine(demand.code);
                  const state = proposal && proposalState(proposal);
                  return (
                    <tr key={demand.code}>
                      <td>
                        <Link to={`/supplier/demands/${demand.code}`} className="at-product">
                          <strong>{demand.title}</strong>
                          <span>
                            {demand.code} · {demand.crop}
                            {demand.variety ? ` · ${demand.variety}` : ""}
                            {demand.grade ? ` · Grade ${demand.grade}` : ""}
                            {crops.has(demand.crop) ? " · you have a matching lot" : ""}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{demand.buyer}</td>
                      <td className="at-num">{kg(demand.quantity)}</td>
                      <td className="at-plain">
                        {formatDate(demand.deliveryFrom, false)} – {formatDate(demand.deliveryTo, false)}
                      </td>
                      <td className="at-plain">{demand.status === "PUBLISHED" ? <TimeLeft until={demand.deadline} passed="Closed" /> : demand.status.toLowerCase().replace("_", " ")}</td>
                      <td>{state ? <Pill tone={state.tone}>{state.label}</Pill> : demand.status === "PUBLISHED" ? <Link to={`/supplier/demands/${demand.code}`}>Propose</Link> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export function DemandDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const demand = data.demands.find((item) => item.code === code);
  const now = useNow(30_000);
  const proposal = data.proposals.find((item) => item.demandCode === code && item.status !== "WITHDRAWN");
  if (!demand) {
    return (
      <main className="ph-main">
        <Link to="/supplier/demands" className="ph-back">
          <ArrowLeft size={16} /> Demands
        </Link>
        <p className="ph-empty">Demand {code} was not found.</p>
      </main>
    );
  }
  const open = demand.status === "PUBLISHED" && now < demand.deadline;
  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/demands" className="ph-back">
        <ArrowLeft size={16} /> Demands
      </Link>
      <PageHead eyebrow={`Demand ${demand.code} · ${demand.buyer}`} title={demand.title} summary={`${kg(demand.quantity)} ${demand.crop.toLowerCase()} to ${demand.deliveryLocation}`} actions={open ? <Pill tone="info">Open · <TimeLeft until={demand.deadline} /></Pill> : <Pill tone="muted">{demand.status.toLowerCase().replace("_", " ")}</Pill>} />
      <div className="bf-columns">
        <div className="bf-col-main">
          {proposal ? <ProposalCard demand={demand} proposal={proposal} open={open} /> : open ? <ProposalForm demand={demand} /> : <p className="ph-empty">This demand no longer takes proposals.</p>}
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>What the buyer needs</h2>
            <Facts
              items={[
                ["Product", `${demand.crop}${demand.variety ? ` · ${demand.variety}` : ""}${demand.grade ? ` · Grade ${demand.grade} or better` : ""}`],
                ["Quantity", kg(demand.quantity)],
                ["Delivery", `${demand.deliveryLocation}, ${formatDate(demand.deliveryFrom, false)} – ${formatDate(demand.deliveryTo, false)}`],
                ["Certifications", demand.certifications.join(", ")],
                ["Evaluation", demand.criteria.map((item) => `${CRITERIA_LABEL[item.type]} ${item.weight} %`).join(" · ")],
                ["Deadline", formatDateTime(demand.deadline)],
                ["Notes", demand.notes],
              ]}
            />
          </section>
        </aside>
      </div>
    </main>
  );
}

function ProposalForm({ demand, proposal }: { demand: OpenDemand; proposal?: MyProposal }) {
  const data = useSupplierData();
  const lots = data.lots.filter((lot) => lotTradable(lot) && lot.crop === demand.crop);
  const [draft, setDraft] = useState<ProposalDraft>(proposal ? { lotCode: proposal.lotCode, quantity: proposal.quantity, price: proposal.price, deliveryDate: proposal.deliveryDate, deliveryMethod: proposal.deliveryMethod, terms: proposal.terms } : { lotCode: lots[0]?.code ?? "", quantity: 0, price: 0, deliveryDate: demand.deliveryFrom, deliveryMethod: "SUPPLIER_DELIVERS", terms: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const set = <K extends keyof ProposalDraft>(key: K, value: ProposalDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const lot = data.lots.find((item) => item.code === draft.lotCode);
  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = submitProposal(demand.code, draft);
        setErrors(result.ok ? {} : result.errors);
        setSent(result.ok);
      }}
    >
      <h2>{proposal ? "Edit your proposal" : "Your proposal"}</h2>
      <SellingGate />
      {lots.length === 0 && <p className="bf-callout bf-callout--warn">You have no published {demand.crop.toLowerCase()} lot with free kilograms.</p>}
      <div className="bf-grid">
        <Field label="From lot" error={errors.lotCode}>
          <select value={draft.lotCode} onChange={(e) => set("lotCode", e.target.value)}>
            <option value="">Choose…</option>
            {lots.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.variety} · Grade {item.grade} · {kg(lotAvailable(item))} free</option>)}
          </select>
        </Field>
        <Field label="Quantity (kg)" error={errors.quantity} hint={lot ? `${kg(lotAvailable(lot))} free · buyer asks ${kg(demand.quantity)}` : undefined}>
          <input type="number" min={0} value={draft.quantity || ""} onChange={(e) => set("quantity", Number(e.target.value))} />
        </Field>
        <Field label="Price (₫/kg)" error={errors.price}>
          <input type="number" min={0} value={draft.price || ""} onChange={(e) => set("price", Number(e.target.value))} />
        </Field>
        <Field label="Delivery date" error={errors.deliveryDate}>
          <input type="date" min={demand.deliveryFrom} max={demand.deliveryTo} value={draft.deliveryDate} onChange={(e) => set("deliveryDate", e.target.value)} />
        </Field>
        <Field label="Delivery method">
          <select value={draft.deliveryMethod} onChange={(e) => set("deliveryMethod", e.target.value as ProposalDraft["deliveryMethod"])}>
            {DELIVERY_METHODS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Other terms (optional)" wide>
          <input value={draft.terms ?? ""} onChange={(e) => set("terms", e.target.value)} />
        </Field>
      </div>
      <FormProblem errors={errors} />
      <div className="bf-actions">
        {sent && <span className="ph-muted">Saved. You can edit it until the deadline.</span>}
        <button type="submit" className="ph-btn ph-btn--primary">
          {proposal ? "Save changes" : "Submit proposal"}
        </button>
      </div>
    </form>
  );
}

function ProposalCard({ demand, proposal, open }: { demand: OpenDemand; proposal: MyProposal; open: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [counter, setCounter] = useState<{ price: number; quantity: number; note: string } | null>(null);
  const state = proposalState(proposal);
  const round = proposal.rounds.at(-1);
  const result = (r: { ok: boolean; errors?: Record<string, string> }) => setErrors(r.ok ? {} : r.errors ?? {});
  if (editing) return <ProposalForm demand={demand} proposal={proposal} />;
  return (
    <>
      <section className="ph-card bf-section">
        <header className="lc-head">
          <h2>Your proposal {proposal.code}</h2>
          <Pill tone={state.tone}>{state.label}</Pill>
        </header>
        <Facts
          items={[
            ["Lot", <Link key="l" to={`/supplier/lots/${proposal.lotCode}`}>{proposal.lotCode}</Link>],
            ["Quantity", kg(proposal.quantity)],
            ["Price", perKg(proposal.price)],
            ["Delivery", `${formatDate(proposal.deliveryDate)} · ${DELIVERY_METHODS.find((item) => item.value === proposal.deliveryMethod)?.label}`],
            ["Other terms", proposal.terms],
            ["Submitted", formatDateTime(proposal.submittedAt)],
          ]}
        />
        {proposal.status === "SUBMITTED" && open && !proposal.award && (
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => result(withdrawProposal(proposal.code))}>
              Withdraw
            </button>
            <button type="button" className="ph-btn" onClick={() => setEditing(true)}>
              Edit
            </button>
          </div>
        )}
        <FormProblem errors={errors} />
      </section>

      {proposal.award && (
        <section className="ph-card bf-section">
          <h2>Award</h2>
          <Facts
            items={[
              ["Awarded", `${kg(proposal.award.quantity)} at ${perKg(proposal.award.price)}`],
              ["Status", proposal.award.status === "PENDING_SUPPLIER_CONFIRMATION" ? <TimeLeft key="t" until={proposal.award.deadline} prefix="Confirm within " passed="Expired" /> : proposal.award.status.toLowerCase()],
              ["Reason", proposal.award.reason],
            ]}
          />
          {proposal.award.status === "PENDING_SUPPLIER_CONFIRMATION" && (
            <div className="bf-actions">
              <button type="button" className="ph-btn" onClick={() => setDeclining(true)}>
                Decline
              </button>
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => result(answerAward(proposal.code, "CONFIRM"))}>
                Confirm award
              </button>
            </div>
          )}
          {proposal.award.status === "CONFIRMED" && (
            <p className="ph-muted">
              Confirmed: a transaction was created. <Link to="/supplier/transactions">Transactions</Link>
            </p>
          )}
        </section>
      )}

      {proposal.rounds.length > 0 && (
        <section className="ph-card bf-section">
          <h2>Negotiation</h2>
          <ol className="lc-items">
            {proposal.rounds.map((item) => (
              <li key={item.round}>
                <strong>Round {item.round}</strong> · {item.by === "BUYER" ? "Buyer" : "You"} proposed {item.price ? perKg(item.price) : ""} {item.quantity ? kg(item.quantity) : ""} <Pill tone={item.status === "PENDING" ? "warn" : item.status === "ACCEPTED" ? "good" : "muted"}>{item.status.toLowerCase()}</Pill>
                {item.note && <p>{item.note}</p>}
              </li>
            ))}
          </ol>
          {round?.by === "BUYER" && round.status === "PENDING" && !counter && (
            <div className="bf-actions">
              <button type="button" className="ph-btn" onClick={() => result(answerRound(proposal.code, "REJECT"))}>
                Keep my terms
              </button>
              <button type="button" className="ph-btn" onClick={() => setCounter({ price: round.price ?? proposal.price, quantity: round.quantity ?? proposal.quantity, note: "" })}>
                Propose other terms
              </button>
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => result(answerRound(proposal.code, "ACCEPT"))}>
                Accept buyer's terms
              </button>
            </div>
          )}
          {counter && (
            <form
              className="lc-form lc-inset"
              onSubmit={(event) => {
                event.preventDefault();
                const r = counterRound(proposal.code, { price: counter.price, quantity: counter.quantity, note: counter.note || undefined });
                result(r);
                if (r.ok) setCounter(null);
              }}
            >
              <div className="bf-grid">
                <Field label="Price (₫/kg)" error={errors.price}>
                  <input type="number" value={counter.price} onChange={(e) => setCounter({ ...counter, price: Number(e.target.value) })} />
                </Field>
                <Field label="Quantity (kg)">
                  <input type="number" value={counter.quantity} onChange={(e) => setCounter({ ...counter, quantity: Number(e.target.value) })} />
                </Field>
                <Field label="Note" wide>
                  <input value={counter.note} onChange={(e) => setCounter({ ...counter, note: e.target.value })} />
                </Field>
              </div>
              <div className="bf-actions">
                <button type="button" className="ph-btn" onClick={() => setCounter(null)}>
                  Back
                </button>
                <button type="submit" className="ph-btn ph-btn--primary">
                  Send
                </button>
              </div>
            </form>
          )}
        </section>
      )}
      <History entries={proposal.history} self="SUPPLIER" />
      <ReasonDialog
        open={declining}
        title="Decline the award"
        text="The kilograms go back to your lot. The buyer sees the reason and may award someone else."
        confirmLabel="Decline"
        danger
        onClose={() => setDeclining(false)}
        onConfirm={(reason) => {
          const r = answerAward(proposal.code, "DECLINE", reason);
          return r.ok ? null : r.errors;
        }}
      />
    </>
  );
}
