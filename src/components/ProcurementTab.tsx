import React from "react";
import { PackageCheck } from "lucide-react";
import { FACILITIES, MEDICINES } from "../engine/supplyEngine";
import type { DecisionBrief, FacilityId, MedicineId, ProcurementItem, SimulationState } from "../types/supply";

interface ProcurementTabProps {
  simState: SimulationState;
  procPlan: ProcurementItem[];
  brief: DecisionBrief;
  onToggleNetTransfers: (enabled: boolean) => void;
  onChangeLeadTimeDelta: (delta: number) => void;
  onPlacePO: (fac: FacilityId, med: MedicineId, qty: number) => void;
}

export const ProcurementTab: React.FC<ProcurementTabProps> = ({
  simState,
  procPlan,
  brief,
  onToggleNetTransfers,
  onChangeLeadTimeDelta,
  onPlacePO,
}) => {
  const totalSpend = procPlan.reduce((s, p) => s + p.estCost, 0);
  const expediteCount = procPlan.filter((p) => p.status === "EXPEDITE PO").length;

  return (
    <>
      <div className="card-box">
        <div className="card-header">
          <div>
            <h2 className="card-title">4. Intelligent Procurement Planning</h2>
            <p className="card-subtitle">
              Computes dynamic Reorder Points (ROP) and order quantities from consumption velocity &amp; replenishment lead time.
            </p>
          </div>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: "0.76rem",
              padding: "6px 10px",
              borderRadius: 8,
              background: "rgba(8, 13, 26, 0.72)",
              border: "1px solid var(--border-subtle)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={simState.includeTransfersInPO}
              onChange={(e) => onToggleNetTransfers(e.target.checked)}
              style={{ accentColor: "var(--accent-cyan)" }}
            />
            Net out AI Redistributions first
          </label>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 10,
            padding: 10,
            borderRadius: 10,
            background: "rgba(8, 13, 26, 0.72)",
            border: "1px solid var(--border-subtle)",
            fontSize: "0.76rem",
          }}
        >
          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--text-secondary)" }}>Lead-Time Shock:</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input
                type="range"
                min={-5}
                max={12}
                value={simState.leadTimeDelta}
                style={{ width: 84, accentColor: "var(--accent-cyan)" }}
                onChange={(e) => onChangeLeadTimeDelta(Number(e.target.value))}
              />
              <strong className="mono tabular-nums">
                {simState.leadTimeDelta >= 0 ? "+" : ""}
                {simState.leadTimeDelta}d
              </strong>
            </span>
          </label>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "var(--text-secondary)" }}>Recommended PO Spend:</span>
            <strong className="mono tabular-nums">${totalSpend.toLocaleString()} ({expediteCount} urgent)</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "var(--text-secondary)" }}>Saved via Transfers:</span>
            <strong className="mono tabular-nums" style={{ color: "#34d399" }}>
              ${brief.totalPOSavings.toLocaleString()}
            </strong>
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Facility &amp; Medicine</th>
                <th>Net Stock</th>
                <th>Burn &amp; Lead</th>
                <th>ROP / Target</th>
                <th>Order Signal</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {procPlan.map((item) => {
                const cls =
                  item.status === "EXPEDITE PO" ? "badge-crit" : item.status === "REORDER" ? "badge-warn" : "badge-ok";
                return (
                  <tr key={`${item.facId}-${item.medId}`}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{FACILITIES[item.facId].name} · {MEDICINES[item.medId].name}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                        {item.pendingPOQty > 0 ? `+${item.pendingPOQty}u on order` : "No open PO"}
                      </div>
                    </td>
                    <td className="mono tabular-nums">
                      <div style={{ fontWeight: 700 }}>{item.netPosition}u</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                        Raw {item.currentStock}u {item.netTransferDelta !== 0 ? `(${item.netTransferDelta > 0 ? "+" : ""}${item.netTransferDelta}u)` : ""}
                      </div>
                    </td>
                    <td className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                      <div>{item.burn}/d</div>
                      <div>{item.leadTime}d lead</div>
                    </td>
                    <td className="mono tabular-nums" style={{ color: "var(--text-secondary)" }}>
                      <div>ROP: {item.rop}u</div>
                      <div>Tgt: {item.targetStock}u</div>
                    </td>
                    <td>
                      <span className={`badge ${cls}`}>{item.status}</span>
                      <div className="mono tabular-nums" style={{ fontSize: "0.72rem", marginTop: 4 }}>
                        {item.suggestedQty > 0 ? `${item.suggestedQty}u ($${item.estCost.toLocaleString()})` : `${item.effectivePostRunway}d cover`}
                      </div>
                    </td>
                    <td>
                      {item.suggestedQty > 0 ? (
                        <button
                          className="btn btn-primary"
                          onClick={() => onPlacePO(item.facId, item.medId, item.suggestedQty)}
                        >
                          <PackageCheck size={13} /> Issue PO
                        </button>
                      ) : (
                        <span style={{ color: "var(--text-muted)" }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-box">
        <h3 className="card-title">Issued Purchase Orders ({simState.purchaseOrders.length})</h3>
        {simState.purchaseOrders.length === 0 ? (
          <p className="card-subtitle">No vendor POs placed yet. Click "Issue PO" above to schedule vendor replenishment.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 8 }}>
            {simState.purchaseOrders.map((po) => (
              <div
                key={po.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "rgba(8, 13, 26, 0.72)",
                  border: "1px solid var(--border-subtle)",
                  fontSize: "0.75rem",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{po.id}: {FACILITIES[po.fac].name} · {MEDICINES[po.med].name}</div>
                  <div className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                    {po.qty}u (${po.cost.toLocaleString()}) · Ordered D{po.orderedDay}
                  </div>
                </div>
                <span className={`badge ${po.status === "received" ? "badge-ok" : "badge-info"}`}>
                  {po.status === "received" ? "Received" : `ETA D${po.arrivesOnDay}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
