import React, { useState } from "react";
import { FACILITIES, MEDICINES } from "../engine/supplyEngine";
import type { ExpiryBatchRow, FacilityId, MedicineId, TransferProposal } from "../types/supply";

interface ExpiryWatchTabProps {
  batches: ExpiryBatchRow[];
  proposals: TransferProposal[];
  onUpdateBatchExpiry: (fac: FacilityId, med: MedicineId, batchId: string, days: number) => void;
  onExecuteProposal: (p: TransferProposal) => void;
}

export const ExpiryWatchTab: React.FC<ExpiryWatchTabProps> = ({
  batches,
  proposals,
  onUpdateBatchExpiry,
  onExecuteProposal,
}) => {
  const [filter, setFilter] = useState<"all" | "risk" | "watch">("all");

  const filtered = batches.filter((b) => {
    if (filter === "risk") return b.atRiskUnits > 0.5;
    if (filter === "watch") return b.expiresInDays <= 30;
    return true;
  });

  const totalRiskUnits = batches.reduce((s, b) => s + b.atRiskUnits, 0);
  const totalRiskDollars = batches.reduce((s, b) => s + b.atRiskValue, 0);
  const recoverableUnits = proposals.reduce((s, p) => s + p.expirySaved, 0);

  return (
    <div className="card-box">
      <div className="card-header">
        <div>
          <h2 className="card-title">2. Medicine Expiry Intelligence (FEFO Analysis)</h2>
          <p className="card-subtitle">
            Identifies surplus batches expiring before local demand consumes them and links to live redistribution.
          </p>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button className={`hud-pill ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>
            All ({batches.length})
          </button>
          <button className={`hud-pill ${filter === "risk" ? "active" : ""}`} onClick={() => setFilter("risk")}>
            Expiring Unused ({batches.filter((b) => b.atRiskUnits > 0.5).length})
          </button>
          <button className={`hud-pill ${filter === "watch" ? "active" : ""}`} onClick={() => setFilter("watch")}>
            &le; 30d Left
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
        <div className="matrix-cell" style={{ cursor: "default" }}>
          <div style={{ fontSize: "0.73rem", color: "var(--text-secondary)" }}>Predicted Expiry Wastage</div>
          <div className="mono tabular-nums" style={{ fontSize: "1.1rem", fontWeight: 700, color: "#fbbf24" }}>
            {totalRiskUnits.toFixed(1)} units
          </div>
        </div>
        <div className="matrix-cell" style={{ cursor: "default" }}>
          <div style={{ fontSize: "0.73rem", color: "var(--text-secondary)" }}>Value at Risk</div>
          <div className="mono tabular-nums" style={{ fontSize: "1.1rem", fontWeight: 700 }}>
            ${totalRiskDollars.toLocaleString()}
          </div>
        </div>
        <div className="matrix-cell" style={{ cursor: "default" }}>
          <div style={{ fontSize: "0.73rem", color: "var(--text-secondary)" }}>Recoverable via AI</div>
          <div className="mono tabular-nums" style={{ fontSize: "1.1rem", fontWeight: 700, color: "#34d399" }}>
            {recoverableUnits.toFixed(1)} units
          </div>
        </div>
      </div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Batch / Facility</th>
              <th>Medicine</th>
              <th>Qty</th>
              <th>Expires In</th>
              <th>Consumed vs. Wasted</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((b) => {
              const cls = b.status === "EXPIRING UNUSED" ? "badge-crit" : b.status === "WATCH" ? "badge-warn" : "badge-ok";
              const pctUsed = b.qty > 0 ? Math.min(100, Math.round((b.consumedLocal / b.qty) * 100)) : 100;
              const matchProp = proposals.find((p) => p.from === b.facId && p.med === b.medId && p.batchId === b.batchId);

              return (
                <tr key={`${b.facId}-${b.batchId}`}>
                  <td>
                    <div className="mono" style={{ fontWeight: 700 }}>{b.batchId}</div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>{FACILITIES[b.facId].name}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{MEDICINES[b.medId].name}</div>
                    <div className="tabular-nums" style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>{b.burn}/d burn</div>
                  </td>
                  <td className="mono tabular-nums" style={{ fontWeight: 700 }}>{Math.round(b.qty)}u</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={b.expiresInDays}
                        className="input-ctrl mono tabular-nums"
                        style={{ width: 58, padding: "4px 6px" }}
                        onChange={(e) => onUpdateBatchExpiry(b.facId, b.medId, b.batchId, Math.max(1, Number(e.target.value) || 1))}
                      />
                      <span style={{ color: "var(--text-secondary)" }}>d</span>
                    </div>
                  </td>
                  <td style={{ minWidth: 165 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", marginBottom: 4 }} className="tabular-nums">
                      <span style={{ color: "#34d399" }}>{Math.round(b.consumedLocal)}u used</span>
                      <span style={{ color: b.atRiskUnits > 0 ? "#fb7185" : "var(--text-muted)" }}>
                        {b.atRiskUnits > 0 ? `${b.atRiskUnits.toFixed(1)}u waste` : "0u waste"}
                      </span>
                    </div>
                    <div style={{ height: 7, borderRadius: 999, background: "#1e293b", overflow: "hidden", display: "flex" }}>
                      <div style={{ width: `${pctUsed}%`, background: "#10b981" }} />
                      <div style={{ width: `${100 - pctUsed}%`, background: "#f43f5e" }} />
                    </div>
                  </td>
                  <td>
                    {matchProp ? (
                      <button className="btn btn-primary" onClick={() => onExecuteProposal(matchProp)}>
                        Transfer {matchProp.qty}u → {matchProp.to}
                      </button>
                    ) : (
                      <span className={`badge ${cls}`}>{b.status}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
