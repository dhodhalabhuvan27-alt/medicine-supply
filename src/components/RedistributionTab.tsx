import React, { useState } from "react";
import { CheckCircle2, FileText, Send, ShieldAlert } from "lucide-react";
import {
  FACILITIES,
  FACILITY_IDS,
  MEDICINES,
  MEDICINE_IDS,
  ROUTES,
  cellKey,
  isRouteBlocked,
  simulateCell30Days,
} from "../engine/supplyEngine";
import type {
  FacilityId,
  MedicineId,
  SimulationState,
  TransferProposal,
} from "../types/supply";

interface RedistributionTabProps {
  simState: SimulationState;
  proposals: TransferProposal[];
  onUpdateBuffer: (days: number) => void;
  onUpdateBlockedRoute: (route: SimulationState["blockedRoute"]) => void;
  onToggleColdChain: (enabled: boolean) => void;
  onExecuteProposal: (p: TransferProposal) => void;
  onExecuteAllValid: () => void;
  onDismissProposal: (key: string) => void;
  onPreviewManifest: (p: TransferProposal) => void;
  onExecuteCustomTransfer: (from: FacilityId, to: FacilityId, med: MedicineId, qty: number) => void;
}

export const RedistributionTab: React.FC<RedistributionTabProps> = ({
  simState,
  proposals,
  onUpdateBuffer,
  onUpdateBlockedRoute,
  onToggleColdChain,
  onExecuteProposal,
  onExecuteAllValid,
  onDismissProposal,
  onPreviewManifest,
  onExecuteCustomTransfer,
}) => {
  const [fromFac, setFromFac] = useState<FacilityId>("B");
  const [toFac, setToFac] = useState<FacilityId>("A");
  const [medId, setMedId] = useState<MedicineId>("X");
  const [qty, setQty] = useState(18);

  const validCount = proposals.filter((p) => p.allConstraintsPass).length;
  const customRoute = ROUTES[`${fromFac}-${toFac}`];
  const customBlocked = fromFac === toFac || isRouteBlocked(simState, fromFac, toFac);
  const donorPreview =
    fromFac !== toFac
      ? simulateCell30Days(simState, fromFac, medId, [], [{ qty }])
      : null;
  const customBufferOk = donorPreview ? donorPreview.effectiveRunwayDays >= simState.minDonorBufferDays : false;
  const sourceTotal = simState.inventory[cellKey(fromFac, medId)].batches.reduce((s, b) => s + b.qty, 0);

  return (
    <>
      {/* Policy & Constraint Bar */}
      <div className="card-box">
        <div className="card-header">
          <div>
            <h2 className="card-title">3. Smart Resource Redistribution Engine</h2>
            <p className="card-subtitle">
              Matches surplus &amp; expiring inventory with deficit facilities while enforcing safety buffer, shelf-life &amp; cold-chain checks.
            </p>
          </div>
          {validCount > 0 && (
            <button className="btn btn-primary" onClick={onExecuteAllValid}>
              <Send size={13} />
              Authorise &amp; Dispatch All ({validCount})
            </button>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 10,
            padding: 10,
            borderRadius: 10,
            background: "rgba(8, 13, 26, 0.72)",
            border: "1px solid var(--border-subtle)",
            fontSize: "0.76rem",
          }}
        >
          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span>Donor Safety Floor:</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input
                type="range"
                min={7}
                max={24}
                value={simState.minDonorBufferDays}
                style={{ width: 84, accentColor: "var(--accent-cyan)" }}
                onChange={(e) => onUpdateBuffer(Number(e.target.value))}
              />
              <strong className="mono tabular-nums">{simState.minDonorBufferDays}d</strong>
            </span>
          </label>

          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span>Corridor Blockage:</span>
            <select
              className="select-ctrl"
              value={simState.blockedRoute}
              onChange={(e) => onUpdateBlockedRoute(e.target.value as SimulationState["blockedRoute"])}
            >
              <option value="none">All Routes Open</option>
              <option value="A-B">Block A ↔ B</option>
              <option value="B-C">Block B ↔ C</option>
              <option value="A-C">Block A ↔ C</option>
            </select>
          </label>

          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, cursor: "pointer" }}>
            <span>Cold-Chain Check:</span>
            <input
              type="checkbox"
              checked={simState.enforceColdChain}
              onChange={(e) => onToggleColdChain(e.target.checked)}
              style={{ accentColor: "var(--accent-cyan)", width: 16, height: 16 }}
            />
          </label>
        </div>
      </div>

      {/* Proposal Cards */}
      {proposals.length === 0 ? (
        <div className="card-box" style={{ textAlign: "center", padding: 22 }}>
          <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>All Facilities Balanced</div>
          <p className="card-subtitle">
            No cross-facility transfers required under current inventory and buffer constraints.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 10 }}>
          {proposals.map((p) => {
            const priCls =
              p.priority === "CRITICAL RESCUE"
                ? "badge-crit"
                : p.priority === "EXPIRY SAVE"
                  ? "badge-warn"
                  : "badge-info";

            return (
              <article
                key={p.id}
                className="card-box"
                style={{
                  borderColor: p.allConstraintsPass ? "var(--border-subtle)" : "rgba(244, 63, 94, 0.45)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className={`badge ${priCls}`}>{p.priority}</span>
                    <span className="mono" style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>{p.id}</span>
                  </div>
                  <strong className="tabular-nums" style={{ fontSize: "0.8rem" }}>
                    {MEDICINES[p.med].name} · {p.qty}u
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    padding: 9,
                    borderRadius: 9,
                    background: "rgba(8, 13, 26, 0.72)",
                    border: "1px solid var(--border-subtle)",
                    fontSize: "0.75rem",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {FACILITIES[p.from].name} → {FACILITIES[p.to].name}
                    </div>
                    <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>
                      Batch {p.batchId} ({p.batchExpiresInDays}d exp) · {p.route.distanceKm}km ({p.route.hours}h)
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }} className="tabular-nums">
                    <div style={{ color: "#34d399", fontWeight: 700 }}>
                      {p.recRunwayBefore}d → {p.recRunwayAfter}d
                    </div>
                    <div style={{ color: "var(--text-secondary)", fontSize: "0.72rem" }}>
                      {p.expirySaved > 0 ? `Saves ${p.expirySaved}u exp` : `Donor ${p.donorRunwayAfter}d`}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <span className={`badge ${p.donorBufferPass ? "badge-ok" : "badge-crit"}`}>
                    {p.donorBufferPass ? <CheckCircle2 size={11} /> : <ShieldAlert size={11} />}
                    Donor {p.donorRunwayAfter}d &ge; {simState.minDonorBufferDays}d
                  </span>
                  <span className={`badge ${p.shelfLifePass ? "badge-ok" : "badge-crit"}`}>
                    {p.shelfLifePass ? <CheckCircle2 size={11} /> : <ShieldAlert size={11} />}
                    Shelf-Life Fit
                  </span>
                  <span className={`badge ${!p.blocked && p.coldChainPass ? "badge-ok" : "badge-crit"}`}>
                    {!p.blocked && p.coldChainPass ? <CheckCircle2 size={11} /> : <ShieldAlert size={11} />}
                    {p.blocked ? "Corridor Blocked" : MEDICINES[p.med].coldChain ? "Cold-Chain OK" : "Transit OK"}
                  </span>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, paddingTop: 4 }}>
                  <button className="btn btn-ghost" style={{ padding: "4px 8px" }} onClick={() => onDismissProposal(p.key)}>
                    Dismiss
                  </button>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn" onClick={() => onPreviewManifest(p)}>
                      <FileText size={13} /> Order
                    </button>
                    <button
                      className="btn btn-primary"
                      disabled={!p.allConstraintsPass}
                      onClick={() => onExecuteProposal(p)}
                    >
                      <Send size={13} /> {p.allConstraintsPass ? "Authorise & Fly" : "Blocked"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Manual Transfer Builder + Executed Ledger */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }}>
        <div className="card-box">
          <h3 className="card-title">Manual Transfer Builder</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
            <label style={{ fontSize: "0.73rem", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
              From
              <select className="select-ctrl" value={fromFac} onChange={(e) => setFromFac(e.target.value as FacilityId)}>
                {FACILITY_IDS.map((f) => (
                  <option key={f} value={f}>{FACILITIES[f].name}</option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: "0.73rem", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
              To
              <select className="select-ctrl" value={toFac} onChange={(e) => setToFac(e.target.value as FacilityId)}>
                {FACILITY_IDS.map((f) => (
                  <option key={f} value={f}>{FACILITIES[f].name}</option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: "0.73rem", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
              Med
              <select className="select-ctrl" value={medId} onChange={(e) => setMedId(e.target.value as MedicineId)}>
                {MEDICINE_IDS.map((m) => (
                  <option key={m} value={m}>{MEDICINES[m].name}</option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: "0.73rem", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
              Qty
              <input
                type="number"
                min={1}
                max={Math.max(1, Math.floor(sourceTotal))}
                value={qty}
                className="input-ctrl mono tabular-nums"
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: "0.75rem" }}>
            <span style={{ color: !customBlocked && customBufferOk ? "#34d399" : "#fb7185" }}>
              {fromFac === toFac
                ? "Pick distinct origin and destination."
                : customBlocked
                  ? "Corridor blocked."
                  : !customBufferOk
                    ? `Donor drops below ${simState.minDonorBufferDays}d floor (${donorPreview?.effectiveRunwayDays}d).`
                    : `Valid · ${customRoute.distanceKm}km (${customRoute.hours}h)`}
            </span>
            <button
              className="btn btn-primary"
              disabled={fromFac === toFac || customBlocked || sourceTotal < 1}
              onClick={() => onExecuteCustomTransfer(fromFac, toFac, medId, qty)}
            >
              Dispatch
            </button>
          </div>
        </div>

        <div className="card-box">
          <h3 className="card-title">Dispatched Transfers ({simState.scheduledTransfers.length})</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 155, overflowY: "auto" }}>
            {simState.scheduledTransfers.length === 0 ? (
              <p className="card-subtitle">No transfers dispatched yet. Click "Authorise &amp; Fly" to launch a 3D delivery pod.</p>
            ) : (
              simState.scheduledTransfers.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    padding: "7px 9px",
                    borderRadius: 8,
                    background: "rgba(8, 13, 26, 0.7)",
                    border: "1px solid var(--border-subtle)",
                    fontSize: "0.74rem",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{t.id}: {FACILITIES[t.from].name} → {FACILITIES[t.to].name}</div>
                    <div className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                      {t.qty}u {MEDICINES[t.med].name} ({t.batchId}) · Day {t.dispatchedDay}
                    </div>
                  </div>
                  <span className={`badge ${t.status === "delivered" ? "badge-ok" : "badge-info"}`}>
                    {t.status === "delivered" ? "Delivered" : `ETA D${t.arrivesOnDay}`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
};
