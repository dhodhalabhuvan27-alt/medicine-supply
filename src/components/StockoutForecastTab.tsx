import React from "react";
import {
  FACILITIES,
  FACILITY_IDS,
  MEDICINES,
  MEDICINE_IDS,
  buildHistory14d,
  cellKey,
  getLeadTime,
  simulateCell30Days,
} from "../engine/supplyEngine";
import type {
  CellAnalysis,
  FacilityId,
  MedicineId,
  SimulationState,
  TransferProposal,
} from "../types/supply";

interface StockoutForecastTabProps {
  simState: SimulationState;
  analyses: Record<string, CellAnalysis>;
  proposals: TransferProposal[];
  selectedFac: FacilityId;
  selectedMed: MedicineId;
  onSelectCell: (fac: FacilityId, med: MedicineId) => void;
  onChangeShock: (fac: FacilityId, shockPct: number) => void;
}

export const StockoutForecastTab: React.FC<StockoutForecastTabProps> = ({
  simState,
  analyses,
  proposals,
  selectedFac,
  selectedMed,
  onSelectCell,
  onChangeShock,
}) => {
  const baseline = analyses[cellKey(selectedFac, selectedMed)];
  const cell = simState.inventory[cellKey(selectedFac, selectedMed)];
  const med = MEDICINES[selectedMed];
  const lead = getLeadTime(simState, selectedMed);
  const shock = simState.demandShockPct[selectedFac] || 0;

  const relIn = proposals
    .filter((p) => p.to === selectedFac && p.med === selectedMed && p.allConstraintsPass)
    .map((p) => ({ arriveOffset: 0, qty: p.qty, expiresInDays: p.batchExpiresInDays, id: p.batchId }));
  const relOut = proposals
    .filter((p) => p.from === selectedFac && p.med === selectedMed && p.allConstraintsPass)
    .map((p) => ({ qty: p.qty, batchId: p.batchId }));
  const withAction = simulateCell30Days(simState, selectedFac, selectedMed, relIn, relOut);

  const safetyUnits = Number((baseline.burn * med.safetyDays).toFixed(1));
  const maxY = Math.max(
    20,
    safetyUnits * 1.6,
    ...baseline.series.map((s) => s.stock),
    ...withAction.series.map((s) => s.stock)
  );

  const W = 640;
  const H = 245;
  const padL = 44;
  const padR = 18;
  const padT = 22;
  const padB = 32;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xOf = (day: number) => padL + (day / 30) * plotW;
  const yOf = (val: number) => padT + plotH - (Math.min(maxY, Math.max(0, val)) / maxY) * plotH;

  const basePath = baseline.series
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.day).toFixed(1)},${yOf(p.stock).toFixed(1)}`)
    .join(" ");
  const actionPath = withAction.series
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.day).toFixed(1)},${yOf(p.stock).toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
  const xTicks = [0, 5, 10, 15, 20, 25, 30];

  const hist = buildHistory14d(cell.dailyBurn, cell.trendPct);
  const maxHist = Math.max(...hist, 1);

  const ranked = Object.values(analyses).sort((x, y) => x.effectiveRunwayDays - y.effectiveRunwayDays);

  return (
    <>
      <div className="card-box">
        <div className="card-header">
          <div>
            <h2 className="card-title">1. Predictive Stockout Intelligence (30-Day Runway)</h2>
            <p className="card-subtitle">
              Compares Status Quo depletion against AI Redistribution &amp; open PO coverage.
            </p>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <select
              className="select-ctrl"
              value={selectedFac}
              onChange={(e) => onSelectCell(e.target.value as FacilityId, selectedMed)}
            >
              {FACILITY_IDS.map((f) => (
                <option key={f} value={f}>
                  {FACILITIES[f].name}
                </option>
              ))}
            </select>
            <select
              className="select-ctrl"
              value={selectedMed}
              onChange={(e) => onSelectCell(selectedFac, e.target.value as MedicineId)}
            >
              {MEDICINE_IDS.map((m) => (
                <option key={m} value={m}>
                  {MEDICINES[m].name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Demand Surge What-If */}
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
          <label style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, fontSize: "0.76rem" }}>
            <span>{FACILITIES[selectedFac].name} Demand Surge:</span>
            <input
              type="range"
              min={-30}
              max={100}
              step={5}
              value={shock}
              style={{ flex: 1, accentColor: "var(--accent-cyan)" }}
              onChange={(e) => onChangeShock(selectedFac, Number(e.target.value))}
            />
            <span className="mono tabular-nums" style={{ fontWeight: 700, minWidth: 48, textAlign: "right" }}>
              {shock >= 0 ? "+" : ""}
              {shock}%
            </span>
          </label>
          <span className="tabular-nums" style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Burn: <strong style={{ color: "var(--text-primary)" }}>{baseline.burn}/d</strong> · Lead Time: {lead}d
          </span>
        </div>

        {/* 30-day SVG Projection */}
        <div
          style={{
            padding: 10,
            borderRadius: 10,
            background: "rgba(6, 10, 22, 0.85)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, fontSize: "0.75rem", marginBottom: 6 }}>
            <div style={{ display: "flex", gap: 14 }}>
              <span style={{ color: "#22d3ee" }}>━ Status Quo ({baseline.effectiveRunwayDays}d)</span>
              <span style={{ color: "#34d399" }}>┄ With AI Plan ({withAction.effectiveRunwayDays}d)</span>
            </div>
            <span style={{ color: "var(--text-secondary)" }}>Safety Floor: {safetyUnits}u</span>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} role="img" aria-label="Stockout Projection Chart">
            {yTicks.map((v) => (
              <g key={v}>
                <line x1={padL} y1={yOf(v)} x2={W - padR} y2={yOf(v)} stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
                <text x={padL - 8} y={yOf(v) + 4} textAnchor="end" fontSize={12} fill="#94a3b8">
                  {v}
                </text>
              </g>
            ))}
            {xTicks.map((d) => (
              <text key={d} x={xOf(d)} y={H - 8} textAnchor="middle" fontSize={12} fill="#94a3b8">
                D+{d}
              </text>
            ))}

            <line
              x1={padL}
              y1={yOf(safetyUnits)}
              x2={W - padR}
              y2={yOf(safetyUnits)}
              stroke="#f59e0b"
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <path d={actionPath} fill="none" stroke="#10b981" strokeWidth={2.5} strokeDasharray="6 4" />
            <path d={basePath} fill="none" stroke="#22d3ee" strokeWidth={2.75} />

            {baseline.stockoutInDays !== null && baseline.stockoutInDays <= 30 && (
              <g>
                <line
                  x1={xOf(baseline.stockoutInDays)}
                  y1={padT}
                  x2={xOf(baseline.stockoutInDays)}
                  y2={padT + plotH}
                  stroke="#f43f5e"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
                <rect
                  x={Math.min(W - 110, Math.max(padL, xOf(baseline.stockoutInDays) - 42))}
                  y={padT}
                  width={92}
                  height={20}
                  rx={6}
                  fill="#0f172a"
                  stroke="#f43f5e"
                />
                <text
                  x={Math.min(W - 64, Math.max(padL + 46, xOf(baseline.stockoutInDays) + 4))}
                  y={padT + 14}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill="#fb7185"
                >
                  Out Day {baseline.stockoutInDays}
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* 14-day Historical Consumption */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", marginBottom: 6 }}>
            <span style={{ fontWeight: 600 }}>14-Day Historical Consumption ({FACILITIES[selectedFac].name})</span>
            <span className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
              7d Trend: {cell.trendPct >= 0 ? "+" : ""}
              {cell.trendPct}%
            </span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(14, minmax(0, 1fr))",
              gap: 4,
              alignItems: "end",
              height: 54,
              padding: 8,
              borderRadius: 8,
              background: "rgba(8, 13, 26, 0.72)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {hist.map((v, i) => (
              <div
                key={i}
                title={`Day -${14 - i}: ${v}u`}
                style={{
                  height: `${Math.max(15, Math.round((v / maxHist) * 100))}%`,
                  background: med.accentHex,
                  opacity: 0.4 + (i / 14) * 0.6,
                  borderRadius: "3px 3px 0 0",
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Network Runway Watchlist */}
      <div className="card-box">
        <h3 className="card-title">Network Stockout Runway Ranking</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 8 }}>
          {ranked.map((item) => {
            const lm = getLeadTime(simState, item.medId);
            const cls = item.effectiveRunwayDays <= 5 ? "badge-crit" : item.effectiveRunwayDays <= lm ? "badge-warn" : "badge-ok";
            const active = item.facId === selectedFac && item.medId === selectedMed;
            return (
              <button
                key={cellKey(item.facId, item.medId)}
                className={`matrix-cell ${active ? "selected" : ""}`}
                style={{ textAlign: "left" }}
                onClick={() => onSelectCell(item.facId, item.medId)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: "0.78rem", color: "var(--text-primary)" }}>
                    {FACILITIES[item.facId].name} · {MEDICINES[item.medId].name}
                  </span>
                  <span className={`badge ${cls} mono tabular-nums`}>{item.effectiveRunwayDays}d</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: "0.73rem", color: "var(--text-secondary)", marginTop: 4 }}>
                  Stock: {item.startStock}u · Burn: {item.burn}/d · Lead: {lm}d
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
