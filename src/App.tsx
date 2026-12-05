import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  Box,
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShoppingCart,
  StepForward,
  Truck,
} from "lucide-react";
import { DecisionIntelTab } from "./components/DecisionIntelTab";
import { ExpiryWatchTab } from "./components/ExpiryWatchTab";
import { ManifestModal } from "./components/ManifestModal";
import { OverviewMatrixTab } from "./components/OverviewMatrixTab";
import { ProcurementTab } from "./components/ProcurementTab";
import { RedistributionTab } from "./components/RedistributionTab";
import { StockoutForecastTab } from "./components/StockoutForecastTab";
import { SupplyNetwork3DCanvas } from "./components/SupplyNetwork3DCanvas";
import {
  MEDICINES,
  ROUTES,
  applyExecuteTransfer,
  applyStepOneDay,
  buildDecisionBrief,
  cellKey,
  cloneState,
  collectExpiryBatches,
  computeNetworkAnalysis,
  generateProcurementPlan,
  generateRedistributionProposals,
  getCellTotalQty,
  makePreset,
} from "./engine/supplyEngine";
import type {
  DispatchAnimationSignal,
  FacilityId,
  MedicineId,
  PresetKey,
  SimulationState,
  SupplyTab,
  TransferProposal,
} from "./types/supply";

export function App() {
  const [simState, setSimState] = useState<SimulationState>(() => makePreset("realistic"));
  const [activeTab, setActiveTab] = useState<SupplyTab>("overview");
  const [selectedFac, setSelectedFac] = useState<FacilityId>("A");
  const [selectedMed, setSelectedMed] = useState<MedicineId>("X");
  const [fullscreen3D, setFullscreen3D] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [manifestProposal, setManifestProposal] = useState<TransferProposal | null>(null);
  const [dispatchSignal, setDispatchSignal] = useState<DispatchAnimationSignal | null>(null);

  const analyses = useMemo(() => computeNetworkAnalysis(simState), [simState]);
  const proposals = useMemo(() => generateRedistributionProposals(simState, analyses), [simState, analyses]);
  const procPlan = useMemo(() => generateProcurementPlan(simState, analyses, proposals), [simState, analyses, proposals]);
  const batches = useMemo(() => collectExpiryBatches(simState, analyses), [simState, analyses]);
  const brief = useMemo(
    () => buildDecisionBrief(simState, analyses, proposals, procPlan, batches),
    [simState, analyses, proposals, procPlan, batches]
  );

  useEffect(() => {
    if (!playing) return;
    if (simState.simDay >= 30) {
      setPlaying(false);
      return;
    }
    const timer = setInterval(() => {
      setSimState((prev) => applyStepOneDay(prev));
    }, 1300);
    return () => clearInterval(timer);
  }, [playing, simState.simDay]);

  const handleSelectCell = (fac: FacilityId, med?: MedicineId) => {
    setSelectedFac(fac);
    if (med) setSelectedMed(med);
  };

  const handlePresetChange = (preset: PresetKey) => {
    setPlaying(false);
    setSimState(makePreset(preset));
  };

  const handleReset = () => {
    setPlaying(false);
    setSimState((prev) => makePreset(prev.preset));
  };

  const handleUpdateStock = (fac: FacilityId, med: MedicineId, newTotal: number) => {
    setSimState((prev) => {
      const next = cloneState(prev);
      const cell = next.inventory[cellKey(fac, med)];
      const target = Math.max(0, newTotal || 0);
      const current = getCellTotalQty(cell);
      const diff = target - current;
      if (Math.abs(diff) < 0.01) return prev;

      if (diff > 0) {
        if (cell.batches.length === 0) {
          cell.batches.push({ id: `${fac}${med}-NEW`, qty: diff, expiresInDays: 45 });
        } else {
          const sorted = [...cell.batches].sort((a, b) => b.expiresInDays - a.expiresInDays);
          sorted[0].qty = Number((sorted[0].qty + diff).toFixed(1));
        }
      } else {
        let remove = -diff;
        cell.batches.sort((a, b) => a.expiresInDays - b.expiresInDays);
        for (const b of cell.batches) {
          if (remove <= 0) break;
          const take = Math.min(b.qty, remove);
          b.qty = Number((b.qty - take).toFixed(1));
          remove -= take;
        }
        cell.batches = cell.batches.filter((b) => b.qty > 0.05);
      }
      return next;
    });
  };

  const handleUpdateBurn = (fac: FacilityId, med: MedicineId, newBurn: number) => {
    setSimState((prev) => {
      const next = cloneState(prev);
      next.inventory[cellKey(fac, med)].dailyBurn = Math.max(0.2, newBurn || 1);
      return next;
    });
  };

  const handleExecuteProposal = (p: TransferProposal) => {
    const { nextState, executed } = applyExecuteTransfer(simState, p);
    if (!executed) return;
    setSimState(nextState);
    setDispatchSignal((sig) => ({
      seq: (sig?.seq ?? 0) + 1,
      from: p.from,
      to: p.to,
      med: p.med,
      qty: p.qty,
    }));
  };

  const handleExecuteAllValid = () => {
    const valid = proposals.filter((p) => p.allConstraintsPass);
    if (valid.length === 0) return;

    let cur = simState;
    const launched: TransferProposal[] = [];
    valid.forEach((p) => {
      const res = applyExecuteTransfer(cur, p);
      cur = res.nextState;
      if (res.executed) launched.push(p);
    });
    setSimState(cur);
    launched.forEach((p, idx) => {
      setTimeout(() => {
        setDispatchSignal((sig) => ({
          seq: (sig?.seq ?? 0) + 1,
          from: p.from,
          to: p.to,
          med: p.med,
          qty: p.qty,
        }));
      }, idx * 240);
    });
  };

  const handleExecuteCustomTransfer = (from: FacilityId, to: FacilityId, med: MedicineId, qty: number) => {
    const src = simState.inventory[cellKey(from, med)];
    const firstBatch = [...src.batches].sort((a, b) => a.expiresInDays - b.expiresInDays)[0];
    if (!firstBatch) return;
    const { nextState, executed } = applyExecuteTransfer(simState, {
      id: `MAN-${from}${to}-${med}`,
      from,
      to,
      med,
      batchId: firstBatch.id,
      batchExpiresInDays: firstBatch.expiresInDays,
      qty,
      route: ROUTES[`${from}-${to}`],
    });
    if (!executed) return;
    setSimState(nextState);
    setDispatchSignal((sig) => ({ seq: (sig?.seq ?? 0) + 1, from, to, med, qty }));
  };

  const handlePlacePO = (fac: FacilityId, med: MedicineId, qty: number) => {
    if (qty <= 0) return;
    setSimState((prev) => {
      const next = cloneState(prev);
      const lead = Math.max(2, MEDICINES[med].leadTimeDays + next.leadTimeDelta);
      const po = {
        id: `PO-${fac}${med}-${next.purchaseOrders.length + 101}`,
        fac,
        med,
        qty,
        orderedDay: next.simDay,
        arrivesOnDay: next.simDay + lead,
        cost: qty * MEDICINES[med].unitCost,
        status: "ordered" as const,
      };
      next.purchaseOrders.unshift(po);
      next.activityLog.unshift({
        day: next.simDay,
        type: "info",
        text: `Issued ${po.id}: ${qty}u ${MEDICINES[med].name} for Facility ${fac} (ETA Day ${po.arrivesOnDay}).`,
      });
      return next;
    });
  };

  const validProps = proposals.filter((p) => p.allConstraintsPass);
  const totalMoveUnits = validProps.reduce((s, p) => s + p.qty, 0);
  const healthBefore = Math.max(
    15,
    Math.round(100 - brief.critCells.length * 14 - Math.min(35, brief.totalExpiryRiskUnits * 0.7))
  );
  const healthAfter = Math.min(
    99,
    Math.round(healthBefore + validProps.length * 11 + (brief.totalExpiryRiskUnits - brief.expiredAfterAI) * 0.6)
  );

  const tabs: Array<{ id: SupplyTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview & Matrix", icon: <Box size={14} /> },
    { id: "stockout", label: "1. Stockouts", icon: <Activity size={14} /> },
    { id: "expiry", label: "2. Expiry", icon: <Clock size={14} /> },
    { id: "redistribution", label: `3. Transfers (${validProps.length})`, icon: <Truck size={14} /> },
    { id: "procurement", label: "4. Procurement", icon: <ShoppingCart size={14} /> },
    { id: "decision", label: "5. AI Intel", icon: <Bot size={14} /> },
  ];

  return (
    <div className="app-shell">
      {/* Top Sticky Header */}
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-logo" aria-hidden="true">
            <Activity size={20} />
          </div>
          <div>
            <h1 className="brand-title">
              MedPulse 3D
              <span className="badge badge-info mono tabular-nums">Day {simState.simDay}</span>
            </h1>
            <p className="brand-subtitle">
              AI-Powered Healthcare Medicine Supply Intelligence &amp; 3D Network Twin
            </p>
          </div>
        </div>

        <div className="topbar-controls">
          <select
            className="select-ctrl"
            aria-label="Scenario preset"
            value={simState.preset}
            onChange={(e) => handlePresetChange(e.target.value as PresetKey)}
          >
            <option value="realistic">Realistic 3×3 Example (Prompt)</option>
            <option value="surge">Seasonal Respiratory Surge (+60% at A)</option>
            <option value="leadtime">Supplier Delay Crisis (+8d Lead Time)</option>
          </select>

          <div className="sim-cluster">
            <button className="btn" onClick={() => setSimState((s) => applyStepOneDay(s))}>
              <StepForward size={13} /> +1 Day
            </button>
            <button className="btn btn-primary" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? "Pause" : "Play Sim"}
            </button>
            <button className="btn btn-ghost" onClick={handleReset}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        </div>
      </header>

      {/* Executive KPI Strip */}
      <section className="kpi-strip" aria-label="Network health metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Stockout Risk Lines</span>
            <AlertTriangle size={14} color={brief.critCells.length > 0 ? "#fb7185" : "#34d399"} />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value tabular-nums" style={{ color: brief.critCells.length > 0 ? "#fb7185" : "#34d399" }}>
              {brief.critCells.length} / 9
            </span>
            <span className="kpi-meta tabular-nums">
              {brief.critCells[0]
                ? `Fac ${brief.critCells[0].facId} Med ${brief.critCells[0].medId}: ${brief.critCells[0].effectiveRunwayDays}d`
                : "All covered"}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Expiry Wastage Risk</span>
            <Clock size={14} color="#fbbf24" />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value tabular-nums" style={{ color: brief.totalExpiryRiskUnits > 0 ? "#fbbf24" : "#34d399" }}>
              {brief.totalExpiryRiskUnits}u
            </span>
            <span className="kpi-meta tabular-nums">${brief.totalExpiryRiskValue.toLocaleString()} at risk</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>AI Transfer Matches</span>
            <Truck size={14} color="#22d3ee" />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value tabular-nums" style={{ color: "#22d3ee" }}>
              {validProps.length} routes
            </span>
            <span className="kpi-meta tabular-nums">{totalMoveUnits}u · ${brief.totalPOSavings.toLocaleString()} PO saved</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Network Readiness</span>
            <Activity size={14} color="#34d399" />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value tabular-nums">
              {healthBefore}% → <span style={{ color: "#34d399" }}>{healthAfter}%</span>
            </span>
            <span className="kpi-meta">Post-AI outlook</span>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: 3D Network Twin + 6-Tab Intelligence Deck */}
      <main className={`workspace-grid ${fullscreen3D ? "fullscreen-3d" : ""}`}>
        <SupplyNetwork3DCanvas
          simState={simState}
          analyses={analyses}
          proposals={proposals}
          selectedFac={selectedFac}
          selectedMed={selectedMed}
          onSelectCell={handleSelectCell}
          dispatchSignal={dispatchSignal}
          fullscreen={fullscreen3D}
          onToggleFullscreen={() => setFullscreen3D((f) => !f)}
          onExecuteTopProposal={
            validProps[0] ? () => handleExecuteProposal(validProps[0]) : undefined
          }
        />

        {!fullscreen3D && (
          <section className="deck-panel" aria-label="Supply Intelligence Deck">
            <nav className="deck-tabs" aria-label="Module tabs">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  className={`deck-tab ${activeTab === t.id ? "active" : ""}`}
                  onClick={() => setActiveTab(t.id)}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </nav>

            <div className="deck-body">
              {activeTab === "overview" && (
                <OverviewMatrixTab
                  simState={simState}
                  analyses={analyses}
                  proposals={proposals}
                  selectedFac={selectedFac}
                  selectedMed={selectedMed}
                  onSelectCell={handleSelectCell}
                  onUpdateStock={handleUpdateStock}
                  onUpdateBurn={handleUpdateBurn}
                  onExecuteProposal={handleExecuteProposal}
                  onJumpTab={setActiveTab}
                />
              )}

              {activeTab === "stockout" && (
                <StockoutForecastTab
                  simState={simState}
                  analyses={analyses}
                  proposals={proposals}
                  selectedFac={selectedFac}
                  selectedMed={selectedMed}
                  onSelectCell={handleSelectCell}
                  onChangeShock={(fac, pct) =>
                    setSimState((prev) => ({
                      ...prev,
                      demandShockPct: { ...prev.demandShockPct, [fac]: pct },
                    }))
                  }
                />
              )}

              {activeTab === "expiry" && (
                <ExpiryWatchTab
                  batches={batches}
                  proposals={proposals}
                  onUpdateBatchExpiry={(fac, med, batchId, days) =>
                    setSimState((prev) => {
                      const next = cloneState(prev);
                      const batch = next.inventory[cellKey(fac, med)].batches.find((b) => b.id === batchId);
                      if (batch) batch.expiresInDays = days;
                      return next;
                    })
                  }
                  onExecuteProposal={handleExecuteProposal}
                />
              )}

              {activeTab === "redistribution" && (
                <RedistributionTab
                  simState={simState}
                  proposals={proposals}
                  onUpdateBuffer={(days) => setSimState((prev) => ({ ...prev, minDonorBufferDays: days }))}
                  onUpdateBlockedRoute={(blockedRoute) => setSimState((prev) => ({ ...prev, blockedRoute }))}
                  onToggleColdChain={(enforceColdChain) => setSimState((prev) => ({ ...prev, enforceColdChain }))}
                  onExecuteProposal={handleExecuteProposal}
                  onExecuteAllValid={handleExecuteAllValid}
                  onDismissProposal={(key) =>
                    setSimState((prev) => ({
                      ...prev,
                      dismissedProposalKeys: [...prev.dismissedProposalKeys, key],
                    }))
                  }
                  onPreviewManifest={setManifestProposal}
                  onExecuteCustomTransfer={handleExecuteCustomTransfer}
                />
              )}

              {activeTab === "procurement" && (
                <ProcurementTab
                  simState={simState}
                  procPlan={procPlan}
                  brief={brief}
                  onToggleNetTransfers={(includeTransfersInPO) =>
                    setSimState((prev) => ({ ...prev, includeTransfersInPO }))
                  }
                  onChangeLeadTimeDelta={(leadTimeDelta) => setSimState((prev) => ({ ...prev, leadTimeDelta }))}
                  onPlacePO={handlePlacePO}
                />
              )}

              {activeTab === "decision" && (
                <DecisionIntelTab
                  simState={simState}
                  analyses={analyses}
                  proposals={proposals}
                  procPlan={procPlan}
                  batches={batches}
                  brief={brief}
                />
              )}
            </div>
          </section>
        )}
      </main>

      <ManifestModal
        proposal={manifestProposal}
        simDay={simState.simDay}
        minDonorBufferDays={simState.minDonorBufferDays}
        onClose={() => setManifestProposal(null)}
      />
    </div>
  );
}

export default App;
