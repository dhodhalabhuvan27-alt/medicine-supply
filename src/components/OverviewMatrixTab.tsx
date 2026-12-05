import React from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import {
  FACILITIES,
  FACILITY_IDS,
  MEDICINES,
  MEDICINE_IDS,
  cellKey,
  getLeadTime,
} from "../engine/supplyEngine";
import type {
  CellAnalysis,
  FacilityId,
  MedicineId,
  SimulationState,
  SupplyTab,
  TransferProposal,
} from "../types/supply";

interface OverviewMatrixTabProps {
  simState: SimulationState;
  analyses: Record<string, CellAnalysis>;
  proposals: TransferProposal[];
  selectedFac: FacilityId;
  selectedMed: MedicineId;
  onSelectCell: (fac: FacilityId, med: MedicineId) => void;
  onUpdateStock: (fac: FacilityId, med: MedicineId, newTotal: number) => void;
  onUpdateBurn: (fac: FacilityId, med: MedicineId, newBurn: number) => void;
  onExecuteProposal: (p: TransferProposal) => void;
  onJumpTab: (tab: SupplyTab) => void;
}

export const OverviewMatrixTab: React.FC<OverviewMatrixTabProps> = ({
  simState,
  analyses,
  proposals,
  selectedFac,
  selectedMed,
  onSelectCell,
  onUpdateStock,
  onUpdateBurn,
  onExecuteProposal,
  onJumpTab,
}) => {
  const topProp = proposals.find((p) => p.allConstraintsPass);
  const selectedCell = simState.inventory[cellKey(selectedFac, selectedMed)];

  return (
    <>
      <div className="card-box">
        <div className="card-header">
          <div>
            <h2 className="card-title">Live Multi-Facility Inventory Matrix</h2>
            <p className="card-subtitle">
              Click any cell to focus the 3D digital twin or edit stock quantities directly.
            </p>
          </div>
          {topProp && (
            <button className="btn btn-primary" onClick={() => onExecuteProposal(topProp)}>
              <Sparkles size={13} />
              Execute Top Transfer ({topProp.from}→{topProp.to}: {topProp.qty}u {topProp.med})
            </button>
          )}
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Medicine &amp; Lead Time</th>
                {FACILITY_IDS.map((f) => (
                  <th key={f}>
                    <div style={{ color: "var(--text-primary)" }}>{FACILITIES[f].name}</div>
                    <div style={{ fontWeight: 400, fontSize: "0.72rem" }}>{FACILITIES[f].subtitle}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MEDICINE_IDS.map((m) => {
                const med = MEDICINES[m];
                const lead = getLeadTime(simState, m);
                return (
                  <tr key={m}>
                    <td>
                      <div style={{ fontWeight: 700, color: med.accentHex }}>{med.name}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>{med.storage}</div>
                      <div className="mono tabular-nums" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                        Lead: {lead}d · ${med.unitCost}/u
                      </div>
                    </td>
                    {FACILITY_IDS.map((f) => {
                      const a = analyses[cellKey(f, m)];
                      const isSelected = selectedFac === f && selectedMed === m;
                      const isCrit = a.effectiveRunwayDays <= 5;
                      const isWarn = !isCrit && a.effectiveRunwayDays <= lead;
                      const badgeCls = isCrit
                        ? "badge-crit"
                        : isWarn
                          ? "badge-warn"
                          : a.totalExpired30d > 0
                            ? "badge-info"
                            : "badge-ok";
                      const badgeText = isCrit
                        ? `${a.effectiveRunwayDays}d CRIT`
                        : isWarn
                          ? `${a.effectiveRunwayDays}d WATCH`
                          : `${a.effectiveRunwayDays}d OK`;

                      return (
                        <td key={f}>
                          <div
                            className={`matrix-cell ${isSelected ? "selected" : ""}`}
                            onClick={() => onSelectCell(f, m)}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  step={1}
                                  value={Math.round(a.startStock)}
                                  aria-label={`${FACILITIES[f].name} ${med.name} units`}
                                  className="input-ctrl mono tabular-nums"
                                  style={{ width: 60, padding: "4px 6px", fontWeight: 700 }}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => onUpdateStock(f, m, Number(e.target.value))}
                                />
                                <span style={{ color: "var(--text-secondary)", fontSize: "0.75rem" }}>u</span>
                              </div>
                              <span className={`badge ${badgeCls} tabular-nums`}>{badgeText}</span>
                            </div>

                            <div
                              className="tabular-nums"
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                marginTop: 6,
                                fontSize: "0.74rem",
                                color: "var(--text-secondary)",
                              }}
                            >
                              <span>Burn: {a.burn}/d</span>
                              <span style={{ color: a.totalExpired30d > 0 ? "#fbbf24" : "var(--text-muted)" }}>
                                {a.totalExpired30d > 0 ? `${a.totalExpired30d}u exp` : "0u exp"}
                              </span>
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Focused Cell Inspector */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: 10,
            borderRadius: 10,
            background: "rgba(8, 13, 26, 0.72)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: "0.78rem", fontWeight: 600 }}>
              Inspecting {FACILITIES[selectedFac].name} · {MEDICINES[selectedMed].name}{" "}
              <span style={{ color: "var(--text-secondary)", fontWeight: 400 }}>
                ({MEDICINES[selectedMed].clinicalName})
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {selectedCell.batches.length === 0 ? (
                <span className="badge badge-crit">0 units in stock</span>
              ) : (
                selectedCell.batches.map((b) => (
                  <span key={b.id} className="badge badge-muted mono tabular-nums">
                    {b.id}: {Math.round(b.qty)}u (exp {b.expiresInDays}d)
                  </span>
                ))
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6 }}>
              Burn/day:
              <input
                type="number"
                min={0.2}
                max={30}
                step={0.25}
                value={selectedCell.dailyBurn}
                className="input-ctrl mono tabular-nums"
                style={{ width: 66, padding: "4px 6px" }}
                onChange={(e) => onUpdateBurn(selectedFac, selectedMed, Number(e.target.value))}
              />
            </label>
            <button className="btn" onClick={() => onJumpTab("stockout")}>
              30d Forecast <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Activity Feed */}
      <div className="card-box">
        <div className="card-header">
          <h3 className="card-title">Live Telemetry &amp; Decision Log</h3>
          <button className="btn btn-ghost" onClick={() => onJumpTab("decision")}>
            AI Decision Briefing <ArrowRight size={13} />
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 190, overflowY: "auto" }}>
          {simState.activityLog.slice(0, 8).map((ev, idx) => {
            const cls =
              ev.type === "crit"
                ? "badge-crit"
                : ev.type === "warn"
                  ? "badge-warn"
                  : ev.type === "ok"
                    ? "badge-ok"
                    : "badge-muted";
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  padding: "7px 9px",
                  borderRadius: 8,
                  background: "rgba(8, 13, 26, 0.7)",
                  border: "1px solid var(--border-subtle)",
                  fontSize: "0.76rem",
                  lineHeight: 1.45,
                }}
              >
                <span className={`badge ${cls} mono`} style={{ flexShrink: 0 }}>
                  D{ev.day}
                </span>
                <span>{ev.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};
