import type {
  CellAnalysis,
  DaySeriesPoint,
  DecisionBrief,
  ExpiryBatchRow,
  FacilityId,
  FacilityMedicineCell,
  FacilityMeta,
  MedicineId,
  MedicineMeta,
  PresetKey,
  ProcurementItem,
  RouteMeta,
  ScheduledTransfer,
  SimulationState,
  TransferProposal,
} from "../types/supply";

export const FACILITY_IDS: FacilityId[] = ["A", "B", "C"];
export const MEDICINE_IDS: MedicineId[] = ["X", "Y", "Z"];

export const FACILITIES: Record<FacilityId, FacilityMeta> = {
  A: {
    id: "A",
    name: "Facility A",
    subtitle: "Metro General Hospital",
    role: "Acute & Emergency Care",
    coldChainCapable: true,
    coords3d: [-5.2, 0, 2.7],
  },
  B: {
    id: "B",
    name: "Facility B",
    subtitle: "Northside Regional Clinic",
    role: "Outpatient & Buffer Hub",
    coldChainCapable: true,
    coords3d: [0.1, 0, -4.3],
  },
  C: {
    id: "C",
    name: "Facility C",
    subtitle: "Harbor Community Medical",
    role: "District Trauma Center",
    coldChainCapable: true,
    coords3d: [5.3, 0, 2.5],
  },
};

export const MEDICINES: Record<MedicineId, MedicineMeta> = {
  X: {
    id: "X",
    name: "Medicine X",
    clinicalName: "Ceftriaxone 1g IV (Essential Antibiotic)",
    storage: "Ambient 15-25°C",
    coldChain: false,
    unitCost: 24,
    safetyDays: 7,
    targetCoverDays: 21,
    leadTimeDays: 10,
    accentHex: "#22d3ee",
    accentInt: 0x22d3ee,
  },
  Y: {
    id: "Y",
    name: "Medicine Y",
    clinicalName: "Insulin Glargine 100U/mL (Cold-Chain)",
    storage: "Cold-Chain 2-8°C",
    coldChain: true,
    unitCost: 42,
    safetyDays: 7,
    targetCoverDays: 21,
    leadTimeDays: 12,
    accentHex: "#a855f7",
    accentInt: 0xa855f7,
  },
  Z: {
    id: "Z",
    name: "Medicine Z",
    clinicalName: "Epinephrine 1mg/mL (Emergency ICU)",
    storage: "Ambient 15-25°C",
    coldChain: false,
    unitCost: 31,
    safetyDays: 7,
    targetCoverDays: 21,
    leadTimeDays: 11,
    accentHex: "#38bdf8",
    accentInt: 0x38bdf8,
  },
};

export const ROUTES: Record<string, RouteMeta> = {
  "A-B": { distanceKm: 18, transitDays: 0.25, hours: 6, cost: 45, coldChainOk: true },
  "B-A": { distanceKm: 18, transitDays: 0.25, hours: 6, cost: 45, coldChainOk: true },
  "B-C": { distanceKm: 26, transitDays: 0.35, hours: 8, cost: 62, coldChainOk: true },
  "C-B": { distanceKm: 26, transitDays: 0.35, hours: 8, cost: 62, coldChainOk: true },
  "A-C": { distanceKm: 22, transitDays: 0.3, hours: 7, cost: 54, coldChainOk: true },
  "C-A": { distanceKm: 22, transitDays: 0.3, hours: 7, cost: 54, coldChainOk: true },
};

export function cellKey(facId: FacilityId, medId: MedicineId): string {
  return `${facId}-${medId}`;
}

export function cloneState(state: SimulationState): SimulationState {
  return JSON.parse(JSON.stringify(state)) as SimulationState;
}

export function buildHistory14d(dailyBurn: number, trendPct: number): number[] {
  const arr: number[] = [];
  const factorStart = 1 - trendPct / 100;
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const wave = Math.sin(i * 1.4) * 0.12;
    const val = Math.max(0.2, dailyBurn * (factorStart + (1 - factorStart) * t + wave));
    arr.push(Number(val.toFixed(2)));
  }
  return arr;
}

export function makePreset(preset: PresetKey): SimulationState {
  const base: SimulationState = {
    preset: "realistic",
    simDay: 0,
    demandShockPct: { A: 0, B: 0, C: 0 },
    leadTimeDelta: 0,
    minDonorBufferDays: 14,
    enforceColdChain: true,
    blockedRoute: "none",
    includeTransfersInPO: true,
    inventory: {
      "A-X": { dailyBurn: 1.25, trendPct: 12, batches: [{ id: "AX-101", qty: 5, expiresInDays: 45 }] },
      "B-X": {
        dailyBurn: 2.0,
        trendPct: 0,
        batches: [
          { id: "BX-204", qty: 60, expiresInDays: 21 },
          { id: "BX-209", qty: 40, expiresInDays: 80 },
        ],
      },
      "C-X": { dailyBurn: 1.5, trendPct: 4, batches: [{ id: "CX-301", qty: 20, expiresInDays: 38 }] },
      "A-Y": {
        dailyBurn: 2.5,
        trendPct: -5,
        batches: [
          { id: "AY-112", qty: 50, expiresInDays: 16 },
          { id: "AY-118", qty: 30, expiresInDays: 65 },
        ],
      },
      "B-Y": { dailyBurn: 2.5, trendPct: 10, batches: [{ id: "BY-215", qty: 10, expiresInDays: 42 }] },
      "C-Y": { dailyBurn: 2.0, trendPct: 8, batches: [{ id: "CY-310", qty: 15, expiresInDays: 35 }] },
      "A-Z": { dailyBurn: 2.0, trendPct: 5, batches: [{ id: "AZ-130", qty: 20, expiresInDays: 44 }] },
      "B-Z": { dailyBurn: 3.0, trendPct: 14, batches: [{ id: "BZ-231", qty: 15, expiresInDays: 36 }] },
      "C-Z": {
        dailyBurn: 2.5,
        trendPct: -4,
        batches: [
          { id: "CZ-340", qty: 70, expiresInDays: 22 },
          { id: "CZ-349", qty: 50, expiresInDays: 90 },
        ],
      },
    },
    scheduledTransfers: [],
    purchaseOrders: [],
    dismissedProposalKeys: [],
    activityLog: [
      {
        day: 0,
        type: "info",
        text: "Loaded Realistic 3×3 Example: Facility A holds 5u Medicine X (4.0d runway); Facility B holds 100u Medicine X (18u expiring before local use).",
      },
    ],
  };

  if (preset === "surge") {
    base.preset = "surge";
    base.demandShockPct = { A: 60, B: 0, C: 15 };
    base.inventory["A-X"].batches = [{ id: "AX-101", qty: 8, expiresInDays: 40 }];
    base.inventory["A-X"].dailyBurn = 1.6;
    base.inventory["A-Z"].batches = [{ id: "AZ-130", qty: 12, expiresInDays: 38 }];
    base.inventory["A-Z"].dailyBurn = 2.5;
    base.activityLog = [
      {
        day: 0,
        type: "warn",
        text: "Seasonal Surge Scenario: +60% acute ER demand at Facility A accelerating Medicine X & Z depletion.",
      },
    ];
    return base;
  }

  if (preset === "leadtime") {
    base.preset = "leadtime";
    base.leadTimeDelta = 8;
    base.activityLog = [
      {
        day: 0,
        type: "warn",
        text: "Supplier Delay Crisis: +8 days added to vendor lead times across all medicines.",
      },
    ];
    return base;
  }

  return base;
}

export function getCellTotalQty(cell: FacilityMedicineCell): number {
  return cell.batches.reduce((sum, b) => sum + b.qty, 0);
}

export function getEffectiveBurn(state: SimulationState, facId: FacilityId, medId: MedicineId): number {
  const cell = state.inventory[cellKey(facId, medId)];
  const shock = (state.demandShockPct[facId] || 0) / 100;
  return Math.max(0.1, Number((cell.dailyBurn * (1 + shock)).toFixed(2)));
}

export function getLeadTime(state: SimulationState, medId: MedicineId): number {
  return Math.max(2, MEDICINES[medId].leadTimeDays + state.leadTimeDelta);
}

export function isRouteBlocked(state: SimulationState, fromFac: FacilityId, toFac: FacilityId): boolean {
  if (state.blockedRoute === "none") return false;
  const pair = [fromFac, toFac].sort().join("-");
  return pair === state.blockedRoute;
}

interface SimIncoming {
  arriveOffset: number;
  qty: number;
  expiresInDays: number;
  id: string;
}

interface SimOutgoing {
  qty: number;
  batchId?: string;
}

export function simulateCell30Days(
  state: SimulationState,
  facId: FacilityId,
  medId: MedicineId,
  extraIncoming: SimIncoming[] = [],
  extraOutgoing: SimOutgoing[] = []
): CellAnalysis {
  const cell = state.inventory[cellKey(facId, medId)];
  const burn = getEffectiveBurn(state, facId, medId);

  let batches = cell.batches
    .filter((b) => b.qty > 0 && b.expiresInDays > 0)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.expiresInDays - b.expiresInDays);

  for (const out of extraOutgoing) {
    let rem = out.qty;
    if (out.batchId) {
      const match = batches.find((b) => b.id === out.batchId);
      if (match && match.qty > 0) {
        const take = Math.min(match.qty, rem);
        match.qty -= take;
        rem -= take;
      }
    }
    for (const b of batches) {
      if (rem <= 0) break;
      const take = Math.min(b.qty, rem);
      b.qty -= take;
      rem -= take;
    }
  }

  const startStock = batches.reduce((s, b) => s + b.qty, 0);
  const series: DaySeriesPoint[] = [{ day: 0, stock: Number(startStock.toFixed(1)), expired: 0, unmet: 0 }];
  let firstStockoutDay: number | null = null;
  let firstExpiryDay: number | null = null;
  let totalExpired = 0;
  let totalUnmet = 0;

  const allIncoming: SimIncoming[] = [
    ...state.scheduledTransfers
      .filter((t) => t.to === facId && t.med === medId && t.status === "in_transit")
      .map((t) => ({
        arriveOffset: Math.max(0, Math.ceil(t.arrivesOnDay - state.simDay)),
        qty: t.qty,
        expiresInDays: Math.max(1, t.batchExpiresInDays),
        id: t.batchId,
      })),
    ...state.purchaseOrders
      .filter((po) => po.fac === facId && po.med === medId && po.status === "ordered")
      .map((po) => ({
        arriveOffset: Math.max(1, Math.ceil(po.arrivesOnDay - state.simDay)),
        qty: po.qty,
        expiresInDays: 180,
        id: po.id,
      })),
    ...extraIncoming,
  ];

  for (const inc of allIncoming.filter((x) => x.arriveOffset === 0)) {
    batches.push({ id: inc.id, qty: inc.qty, expiresInDays: inc.expiresInDays });
    batches.sort((a, b) => a.expiresInDays - b.expiresInDays);
  }
  if (allIncoming.some((x) => x.arriveOffset === 0)) {
    series[0].stock = Number(batches.reduce((s, b) => s + b.qty, 0).toFixed(1));
  }

  for (let d = 1; d <= 30; d++) {
    for (const inc of allIncoming.filter((x) => x.arriveOffset === d)) {
      batches.push({ id: inc.id, qty: inc.qty, expiresInDays: inc.expiresInDays });
    }
    batches = batches.filter((b) => b.qty > 0.0001).sort((a, b) => a.expiresInDays - b.expiresInDays);

    let need = burn;
    for (const b of batches) {
      if (need <= 0) break;
      const take = Math.min(b.qty, need);
      b.qty -= take;
      need -= take;
    }

    if (need > 0.01) {
      if (firstStockoutDay === null) {
        const prevStock = series[series.length - 1].stock;
        firstStockoutDay = d - 1 + prevStock / burn;
      }
      totalUnmet += need;
    }

    let dayExpired = 0;
    for (const b of batches) {
      b.expiresInDays -= 1;
      if (b.expiresInDays <= 0 && b.qty > 0.01) {
        const expQty = Number(b.qty.toFixed(1));
        dayExpired += expQty;
        totalExpired += expQty;
        if (firstExpiryDay === null) firstExpiryDay = d;
        b.qty = 0;
      }
    }
    batches = batches.filter((b) => b.qty > 0.0001);

    const endStock = batches.reduce((s, b) => s + b.qty, 0);
    series.push({
      day: d,
      stock: Number(endStock.toFixed(1)),
      expired: Number(dayExpired.toFixed(1)),
      unmet: Number(need.toFixed(1)),
    });
  }

  const currentRunwayDays = burn > 0 ? startStock / burn : 999;

  return {
    facId,
    medId,
    startStock: Number(startStock.toFixed(1)),
    burn,
    currentRunwayDays: Number(currentRunwayDays.toFixed(1)),
    stockoutInDays: firstStockoutDay !== null ? Number(firstStockoutDay.toFixed(1)) : null,
    effectiveRunwayDays:
      firstStockoutDay !== null ? Number(firstStockoutDay.toFixed(1)) : Number(currentRunwayDays.toFixed(1)),
    totalExpired30d: Number(totalExpired.toFixed(1)),
    firstExpiryDay,
    totalUnmet30d: Number(totalUnmet.toFixed(1)),
    series,
  };
}

export function computeNetworkAnalysis(state: SimulationState): Record<string, CellAnalysis> {
  const analyses: Record<string, CellAnalysis> = {};
  for (const f of FACILITY_IDS) {
    for (const m of MEDICINE_IDS) {
      analyses[cellKey(f, m)] = simulateCell30Days(state, f, m);
    }
  }
  return analyses;
}

export function generateRedistributionProposals(
  state: SimulationState,
  analyses: Record<string, CellAnalysis>
): TransferProposal[] {
  const proposals: TransferProposal[] = [];

  for (const m of MEDICINE_IDS) {
    const med = MEDICINES[m];
    const leadTime = getLeadTime(state, m);

    const recipients = FACILITY_IDS.map((f) => analyses[cellKey(f, m)])
      .filter((a) => a.effectiveRunwayDays <= leadTime)
      .sort((a, b) => a.effectiveRunwayDays - b.effectiveRunwayDays);

    const donorPool: Partial<
      Record<
        FacilityId,
        {
          available: number;
          currentRunway: number;
          expiryAtRisk: number;
          committedOutgoing: SimOutgoing[];
          batches: { id: string; qty: number; expiresInDays: number }[];
        }
      >
    > = {};

    for (const f of FACILITY_IDS) {
      const a = analyses[cellKey(f, m)];
      const cell = state.inventory[cellKey(f, m)];
      const bufferUnits = Math.ceil(a.burn * state.minDonorBufferDays);
      const surplusAboveBuffer = Math.max(0, Math.floor(a.startStock - bufferUnits));
      if (surplusAboveBuffer > 0) {
        donorPool[f] = {
          available: surplusAboveBuffer,
          currentRunway: a.effectiveRunwayDays,
          expiryAtRisk: a.totalExpired30d,
          committedOutgoing: [],
          batches: cell.batches
            .filter((b) => b.qty > 0)
            .map((b) => ({ ...b }))
            .sort((a, b) => a.expiresInDays - b.expiresInDays),
        };
      }
    }

    const fairTargetDays = Math.min(med.targetCoverDays, leadTime + 4);
    const recipientNeeds: Partial<Record<FacilityId, number>> = {};
    for (const rec of recipients) {
      recipientNeeds[rec.facId] = Math.max(0, Math.ceil(rec.burn * fairTargetDays) - Math.floor(rec.startStock));
    }

    for (const rec of recipients) {
      let needed = recipientNeeds[rec.facId] ?? 0;
      if (needed <= 0) continue;

      const candidateDonors = (Object.keys(donorPool) as FacilityId[])
        .filter((df) => {
          const pool = donorPool[df];
          return df !== rec.facId && pool && pool.available > 0 && pool.currentRunway >= rec.effectiveRunwayDays + 4;
        })
        .sort((d1, d2) => {
          const p1 = donorPool[d1]!;
          const p2 = donorPool[d2]!;
          if (p2.expiryAtRisk !== p1.expiryAtRisk) return p2.expiryAtRisk - p1.expiryAtRisk;
          return p2.available - p1.available;
        });

      for (const df of candidateDonors) {
        if (needed <= 0) break;
        const pool = donorPool[df]!;
        if (pool.available <= 0) continue;

        const route = ROUTES[`${df}-${rec.facId}`];
        const blocked = isRouteBlocked(state, df, rec.facId);
        const coldChainPass =
          !med.coldChain ||
          (route.coldChainOk &&
            FACILITIES[df].coldChainCapable &&
            FACILITIES[rec.facId].coldChainCapable &&
            state.enforceColdChain);

        const batch =
          pool.batches.find((b) => b.qty >= 2 && b.expiresInDays > route.transitDays + 4) ||
          pool.batches.find((b) => b.qty >= 2);
        if (!batch) continue;

        const maxConsumableBeforeExpiry = Math.max(
          0,
          Math.floor((batch.expiresInDays - route.transitDays) * rec.burn)
        );

        const baseQty = Math.min(needed, pool.available, Math.floor(batch.qty));
        const expiryFlushFloor =
          pool.expiryAtRisk > 0
            ? Math.min(Math.ceil(pool.expiryAtRisk), pool.available, Math.floor(batch.qty), maxConsumableBeforeExpiry)
            : 0;
        let proposedQty = Math.max(baseQty, expiryFlushFloor);
        if (batch.expiresInDays <= 35 && maxConsumableBeforeExpiry > 0) {
          proposedQty = Math.min(proposedQty, maxConsumableBeforeExpiry);
        }
        if (proposedQty < 2) continue;

        const key = `${df}->${rec.facId}:${m}:${batch.id}`;
        if (state.dismissedProposalKeys.includes(key)) continue;

        const recAfter = simulateCell30Days(
          state,
          rec.facId,
          m,
          [{ arriveOffset: 0, qty: proposedQty, expiresInDays: batch.expiresInDays, id: batch.id }],
          []
        );
        const donorBeforeThis = simulateCell30Days(state, df, m, [], pool.committedOutgoing);
        const donorAfterThis = simulateCell30Days(state, df, m, [], [
          ...pool.committedOutgoing,
          { qty: proposedQty, batchId: batch.id },
        ]);

        const expirySaved = Math.max(
          0,
          Number(
            (
              donorBeforeThis.totalExpired30d -
              donorAfterThis.totalExpired30d -
              Math.max(0, recAfter.totalExpired30d - rec.totalExpired30d)
            ).toFixed(1)
          )
        );
        const shelfLifePass =
          batch.expiresInDays > route.transitDays + 3 && recAfter.totalExpired30d <= rec.totalExpired30d + 0.5;
        const donorBufferPass = donorAfterThis.effectiveRunwayDays >= state.minDonorBufferDays;

        const priority: TransferProposal["priority"] =
          rec.effectiveRunwayDays <= 5 ? "CRITICAL RESCUE" : expirySaved >= 5 ? "EXPIRY SAVE" : "REBALANCE";

        proposals.push({
          id: `TRP-${df}${rec.facId}-${m}`,
          key,
          from: df,
          to: rec.facId,
          med: m,
          batchId: batch.id,
          batchExpiresInDays: batch.expiresInDays,
          qty: proposedQty,
          priority,
          route,
          blocked,
          coldChainPass,
          donorBufferPass,
          shelfLifePass,
          allConstraintsPass: !blocked && coldChainPass && donorBufferPass && shelfLifePass,
          recRunwayBefore: rec.effectiveRunwayDays,
          recRunwayAfter: recAfter.effectiveRunwayDays,
          donorRunwayBefore: donorBeforeThis.effectiveRunwayDays,
          donorRunwayAfter: donorAfterThis.effectiveRunwayDays,
          expirySaved,
          valueSaved: Math.round(
            expirySaved * med.unitCost +
              (rec.stockoutInDays !== null && rec.stockoutInDays <= leadTime
                ? proposedQty * med.unitCost * 0.35
                : 0)
          ),
        });

        pool.available -= proposedQty;
        pool.currentRunway = donorAfterThis.effectiveRunwayDays;
        pool.expiryAtRisk = donorAfterThis.totalExpired30d;
        pool.committedOutgoing.push({ qty: proposedQty, batchId: batch.id });
        batch.qty -= proposedQty;
        needed = Math.max(0, needed - proposedQty);
      }
    }
  }

  return proposals.sort((a, b) => {
    const rank: Record<TransferProposal["priority"], number> = {
      "CRITICAL RESCUE": 0,
      "EXPIRY SAVE": 1,
      REBALANCE: 2,
    };
    if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
    return a.recRunwayBefore - b.recRunwayBefore;
  });
}

export function generateProcurementPlan(
  state: SimulationState,
  analyses: Record<string, CellAnalysis>,
  proposals: TransferProposal[]
): ProcurementItem[] {
  const items: ProcurementItem[] = [];

  for (const f of FACILITY_IDS) {
    for (const m of MEDICINE_IDS) {
      const med = MEDICINES[m];
      const a = analyses[cellKey(f, m)];
      const leadTime = getLeadTime(state, m);

      const pendingPOQty = state.purchaseOrders
        .filter((po) => po.fac === f && po.med === m && po.status === "ordered")
        .reduce((s, po) => s + po.qty, 0);

      const recIncoming = state.includeTransfersInPO
        ? proposals.filter((p) => p.to === f && p.med === m && p.allConstraintsPass).reduce((s, p) => s + p.qty, 0)
        : 0;
      const recOutgoing = state.includeTransfersInPO
        ? proposals.filter((p) => p.from === f && p.med === m && p.allConstraintsPass).reduce((s, p) => s + p.qty, 0)
        : 0;

      const netPosition = Math.max(0, a.startStock + pendingPOQty + recIncoming - recOutgoing);
      const effectivePostRunway = a.burn > 0 ? Number((netPosition / a.burn).toFixed(1)) : 999;

      const rop = Math.ceil(a.burn * (leadTime + med.safetyDays));
      const targetStock = Math.ceil(a.burn * (leadTime + 14));
      const suggestedQty = netPosition <= rop ? Math.max(5, Math.ceil(targetStock - netPosition)) : 0;

      let status: ProcurementItem["status"] = "OPTIMAL";
      if (suggestedQty > 0) {
        status = effectivePostRunway < leadTime ? "EXPEDITE PO" : "REORDER";
      }

      const baselinePos = a.startStock + pendingPOQty;
      const baselineQty = baselinePos <= rop ? Math.max(5, Math.ceil(targetStock - baselinePos)) : 0;
      const avoidedUnits = Math.max(0, baselineQty - suggestedQty);

      items.push({
        facId: f,
        medId: m,
        currentStock: a.startStock,
        pendingPOQty,
        netTransferDelta: recIncoming - recOutgoing,
        netPosition: Number(netPosition.toFixed(1)),
        burn: a.burn,
        leadTime,
        rop,
        targetStock,
        effectivePostRunway,
        suggestedQty,
        estCost: suggestedQty * med.unitCost,
        avoidedCost: avoidedUnits * med.unitCost,
        status,
      });
    }
  }

  return items.sort((a, b) => {
    const ord: Record<ProcurementItem["status"], number> = {
      "EXPEDITE PO": 0,
      REORDER: 1,
      OPTIMAL: 2,
    };
    if (ord[a.status] !== ord[b.status]) return ord[a.status] - ord[b.status];
    return a.effectivePostRunway - b.effectivePostRunway;
  });
}

export function collectExpiryBatches(
  state: SimulationState,
  analyses: Record<string, CellAnalysis>
): ExpiryBatchRow[] {
  const list: ExpiryBatchRow[] = [];
  for (const f of FACILITY_IDS) {
    for (const m of MEDICINE_IDS) {
      const cell = state.inventory[cellKey(f, m)];
      const a = analyses[cellKey(f, m)];
      let cumulativeConsumeBefore = 0;
      const sorted = [...cell.batches].filter((b) => b.qty > 0).sort((x, y) => x.expiresInDays - y.expiresInDays);
      for (const b of sorted) {
        const capacityInWindow = b.expiresInDays * a.burn;
        const availableCapacityForThisBatch = Math.max(0, capacityInWindow - cumulativeConsumeBefore);
        const consumedLocal = Math.min(b.qty, Number(availableCapacityForThisBatch.toFixed(1)));
        const atRiskUnits = Math.max(0, Number((b.qty - consumedLocal).toFixed(1)));
        cumulativeConsumeBefore += consumedLocal;

        list.push({
          facId: f,
          medId: m,
          batchId: b.id,
          qty: b.qty,
          expiresInDays: b.expiresInDays,
          burn: a.burn,
          consumedLocal,
          atRiskUnits,
          atRiskValue: Math.round(atRiskUnits * MEDICINES[m].unitCost),
          status: atRiskUnits > 0.5 ? "EXPIRING UNUSED" : b.expiresInDays <= 25 ? "WATCH" : "HEALTHY",
        });
      }
    }
  }
  return list.sort((x, y) => {
    if (y.atRiskUnits !== x.atRiskUnits) return y.atRiskUnits - x.atRiskUnits;
    return x.expiresInDays - y.expiresInDays;
  });
}

export function buildDecisionBrief(
  state: SimulationState,
  analyses: Record<string, CellAnalysis>,
  proposals: TransferProposal[],
  procPlan: ProcurementItem[],
  batches: ExpiryBatchRow[]
): DecisionBrief {
  const critCells = Object.values(analyses)
    .filter((a) => a.effectiveRunwayDays <= getLeadTime(state, a.medId))
    .sort((a, b) => a.effectiveRunwayDays - b.effectiveRunwayDays);

  const expiringBatches = batches.filter((b) => b.atRiskUnits > 0.5);
  const totalExpiryRiskUnits = expiringBatches.reduce((s, b) => s + b.atRiskUnits, 0);
  const totalExpiryRiskValue = expiringBatches.reduce((s, b) => s + b.atRiskValue, 0);

  const totalUnmetBaseline = Object.values(analyses).reduce((s, a) => s + a.totalUnmet30d, 0);
  const totalStockoutFacilities = Object.values(analyses).filter((a) => a.stockoutInDays !== null).length;

  let unmetAfterAI = 0;
  let expiredAfterAI = 0;
  for (const f of FACILITY_IDS) {
    for (const m of MEDICINE_IDS) {
      const inc = proposals
        .filter((p) => p.to === f && p.med === m && p.allConstraintsPass)
        .map((p) => ({ arriveOffset: 0, qty: p.qty, expiresInDays: p.batchExpiresInDays, id: p.batchId }));
      const out = proposals
        .filter((p) => p.from === f && p.med === m && p.allConstraintsPass)
        .map((p) => ({ qty: p.qty, batchId: p.batchId }));
      const post = simulateCell30Days(state, f, m, inc, out);
      unmetAfterAI += post.totalUnmet30d;
      expiredAfterAI += post.totalExpired30d;
    }
  }

  const totalPOSavings = procPlan.reduce((s, p) => s + p.avoidedCost, 0);

  return {
    critCells,
    expiringBatches,
    totalExpiryRiskUnits: Number(totalExpiryRiskUnits.toFixed(1)),
    totalExpiryRiskValue,
    totalUnmetBaseline: Number(totalUnmetBaseline.toFixed(1)),
    totalStockoutFacilities,
    unmetAfterAI: Number(unmetAfterAI.toFixed(1)),
    expiredAfterAI: Number(expiredAfterAI.toFixed(1)),
    totalPOSavings,
  };
}

export function applyStepOneDay(prevState: SimulationState): SimulationState {
  const next = cloneState(prevState);
  next.simDay += 1;
  const logMsgs: { type: "crit" | "warn" | "ok" | "info"; text: string }[] = [];

  for (const tr of next.scheduledTransfers) {
    if (tr.status === "in_transit" && next.simDay >= tr.arrivesOnDay) {
      const dest = next.inventory[cellKey(tr.to, tr.med)];
      dest.batches.push({ id: tr.batchId, qty: tr.qty, expiresInDays: Math.max(1, tr.batchExpiresInDays) });
      tr.status = "delivered";
      logMsgs.push({
        type: "ok",
        text: `Delivered ${tr.qty}u ${MEDICINES[tr.med].name} (${tr.batchId}) from ${FACILITIES[tr.from].name} → ${FACILITIES[tr.to].name}.`,
      });
    }
  }

  for (const po of next.purchaseOrders) {
    if (po.status === "ordered" && next.simDay >= po.arrivesOnDay) {
      const dest = next.inventory[cellKey(po.fac, po.med)];
      dest.batches.push({ id: po.id, qty: po.qty, expiresInDays: 180 });
      po.status = "received";
      logMsgs.push({
        type: "ok",
        text: `PO ${po.id} received: +${po.qty}u ${MEDICINES[po.med].name} at ${FACILITIES[po.fac].name}.`,
      });
    }
  }

  for (const f of FACILITY_IDS) {
    for (const m of MEDICINE_IDS) {
      const cell = next.inventory[cellKey(f, m)];
      const burn = getEffectiveBurn(next, f, m);
      cell.batches.sort((a, b) => a.expiresInDays - b.expiresInDays);
      let need = burn;
      for (const b of cell.batches) {
        if (need <= 0) break;
        const take = Math.min(b.qty, need);
        b.qty = Number((b.qty - take).toFixed(2));
        need = Number((need - take).toFixed(2));
      }
      if (need > 0.05) {
        logMsgs.push({
          type: "crit",
          text: `STOCKOUT ALERT: ${FACILITIES[f].name} ran out of ${MEDICINES[m].name} (short ${need.toFixed(1)}u).`,
        });
      }
      for (const b of cell.batches) {
        b.expiresInDays -= 1;
        if (b.expiresInDays <= 0 && b.qty > 0.05) {
          logMsgs.push({
            type: "warn",
            text: `EXPIRY LOSS: ${b.qty.toFixed(1)}u of ${MEDICINES[m].name} (${b.id}) expired at ${FACILITIES[f].name}.`,
          });
          b.qty = 0;
        }
      }
      cell.batches = cell.batches.filter((b) => b.qty > 0.05);
    }
  }

  if (logMsgs.length > 0) {
    for (const msg of logMsgs) {
      next.activityLog.unshift({ day: next.simDay, ...msg });
    }
  } else {
    next.activityLog.unshift({
      day: next.simDay,
      type: "info",
      text: `Day ${next.simDay}: Daily consumption processed across all 3 facilities.`,
    });
  }
  next.activityLog = next.activityLog.slice(0, 24);
  return next;
}

export function applyExecuteTransfer(
  prevState: SimulationState,
  input: {
    id: string;
    from: FacilityId;
    to: FacilityId;
    med: MedicineId;
    batchId: string;
    batchExpiresInDays: number;
    qty: number;
    route: RouteMeta;
  }
): { nextState: SimulationState; executed: ScheduledTransfer | null } {
  const next = cloneState(prevState);
  const sourceCell = next.inventory[cellKey(input.from, input.med)];
  sourceCell.batches.sort((a, b) => a.expiresInDays - b.expiresInDays);

  let rem = input.qty;
  let actualQty = 0;
  let shippedExpiry = input.batchExpiresInDays;

  const targetBatch = sourceCell.batches.find((b) => b.id === input.batchId) || sourceCell.batches[0];
  if (targetBatch && targetBatch.qty > 0) {
    const take = Math.min(targetBatch.qty, rem);
    targetBatch.qty = Number((targetBatch.qty - take).toFixed(2));
    shippedExpiry = targetBatch.expiresInDays;
    actualQty += take;
    rem -= take;
  }
  for (const b of sourceCell.batches) {
    if (rem <= 0) break;
    const take = Math.min(b.qty, rem);
    b.qty = Number((b.qty - take).toFixed(2));
    actualQty += take;
    rem -= take;
  }
  sourceCell.batches = sourceCell.batches.filter((b) => b.qty > 0.05);
  if (actualQty <= 0) return { nextState: prevState, executed: null };

  const arrivesOnDay = next.simDay + (input.route.transitDays <= 0.5 ? 0 : 1);
  const transferObj: ScheduledTransfer = {
    id: `${input.id}-${next.scheduledTransfers.length + 1}`,
    from: input.from,
    to: input.to,
    med: input.med,
    batchId: input.batchId,
    batchExpiresInDays: shippedExpiry,
    qty: Number(actualQty.toFixed(1)),
    dispatchedDay: next.simDay,
    arrivesOnDay,
    transitHours: input.route.hours,
    distanceKm: input.route.distanceKm,
    cost: input.route.cost,
    status: arrivesOnDay <= next.simDay ? "delivered" : "in_transit",
  };

  if (transferObj.status === "delivered") {
    const destCell = next.inventory[cellKey(transferObj.to, transferObj.med)];
    destCell.batches.push({
      id: transferObj.batchId,
      qty: transferObj.qty,
      expiresInDays: Math.max(1, shippedExpiry),
    });
  }

  next.scheduledTransfers.unshift(transferObj);
  next.activityLog.unshift({
    day: next.simDay,
    type: "ok",
    text: `Authorised ${transferObj.id}: ${transferObj.qty}u ${MEDICINES[transferObj.med].name} (${FACILITIES[transferObj.from].name} → ${FACILITIES[transferObj.to].name}).`,
  });
  next.activityLog = next.activityLog.slice(0, 24);
  return { nextState: next, executed: transferObj };
}

export function answerCopilotQuestion(
  query: string,
  state: SimulationState,
  analyses: Record<string, CellAnalysis>,
  proposals: TransferProposal[],
  procPlan: ProcurementItem[],
  batches: ExpiryBatchRow[],
  brief: DecisionBrief
): string {
  const q = query.toLowerCase();
  const mentionedMed: MedicineId | null =
    q.includes("medicine x") || q.includes("med x") || /\bx\b/.test(q)
      ? "X"
      : q.includes("medicine y") || q.includes("med y") || /\by\b/.test(q)
        ? "Y"
        : q.includes("medicine z") || q.includes("med z") || /\bz\b/.test(q)
          ? "Z"
          : null;

  const mentionedFac: FacilityId | null =
    q.includes("facility a") || /\ba\b/.test(q)
      ? "A"
      : q.includes("facility b") || /\bb\b/.test(q)
        ? "B"
        : q.includes("facility c") || /\bc\b/.test(q)
          ? "C"
          : null;

  if (mentionedFac && mentionedMed) {
    const a = analyses[cellKey(mentionedFac, mentionedMed)];
    const relProps = proposals.filter((p) => (p.to === mentionedFac || p.from === mentionedFac) && p.med === mentionedMed);
    const relBatch = batches.filter((b) => b.facId === mentionedFac && b.medId === mentionedMed);
    const expNote = relBatch.some((b) => b.atRiskUnits > 0)
      ? `Expiry risk: ${relBatch
          .filter((b) => b.atRiskUnits > 0)
          .map((b) => `Batch ${b.batchId} has ${b.atRiskUnits}u expiring in ${b.expiresInDays}d`)
          .join("; ")}.`
      : "No immediate expiry wastage detected locally.";
    const propNote = relProps.length
      ? `AI Recommendation: ${relProps
          .map(
            (p) =>
              `Transfer ${p.qty}u from ${FACILITIES[p.from].name} → ${FACILITIES[p.to].name} (runway improves ${p.recRunwayBefore}d → ${p.recRunwayAfter}d)`
          )
          .join("; ")}.`
      : "No cross-facility transfer needed right now.";
    return `${FACILITIES[mentionedFac].name} holds ${a.startStock}u of ${MEDICINES[mentionedMed].name} against ${a.burn}/day burn (${a.effectiveRunwayDays}d cover vs ${getLeadTime(state, mentionedMed)}d supplier lead time). ${expNote} ${propNote}`;
  }

  if (q.includes("expir") || q.includes("waste") || q.includes("batch")) {
    if (brief.expiringBatches.length === 0) {
      return "All active batches across Facilities A, B, and C are projected to be consumed before their expiry dates.";
    }
    const lines = brief.expiringBatches.map(
      (b) =>
        `• ${FACILITIES[b.facId].name} · ${MEDICINES[b.medId].name} (${b.batchId}): ${b.qty}u exp ${b.expiresInDays}d, local burn uses ${b.consumedLocal}u → ${b.atRiskUnits}u ($${b.atRiskValue}) at risk.`
    );
    return `Detected ${brief.totalExpiryRiskUnits} units ($${brief.totalExpiryRiskValue.toLocaleString()}) at expiry risk:\n${lines.join("\n")}\n\nRedistributing short-dated batches into deficit facilities converts waste into patient coverage.`;
  }

  if (q.includes("procure") || q.includes("order") || q.includes("cost") || q.includes("save") || q.includes("lead")) {
    const urgentPOs = procPlan.filter((p) => p.suggestedQty > 0);
    return `Intra-network redistribution reduces emergency PO spend by $${brief.totalPOSavings.toLocaleString()}. ${urgentPOs.length} lines are below Reorder Point: ${
      urgentPOs
        .slice(0, 3)
        .map((p) => `${FACILITIES[p.facId].name} ${MEDICINES[p.medId].name} (${p.suggestedQty}u @ $${p.estCost})`)
        .join(", ") || "none"
    }.`;
  }

  if (q.includes("transfer") || q.includes("redistrib") || q.includes("recommend") || q.includes("move")) {
    if (proposals.length === 0) return "Network is balanced — no cross-facility transfers are currently needed.";
    return (
      `AI generated ${proposals.length} constraint-verified transfer proposals:\n` +
      proposals
        .map(
          (p) =>
            `• [${p.priority}] ${FACILITIES[p.from].name} → ${FACILITIES[p.to].name}: ${p.qty}u ${MEDICINES[p.med].name} (${p.batchId}, exp ${p.batchExpiresInDays}d) — ${FACILITIES[p.to].name} extends ${p.recRunwayBefore}d → ${p.recRunwayAfter}d${p.expirySaved > 0 ? `, saves ${p.expirySaved}u expiry` : ""}.`
        )
        .join("\n")
    );
  }

  const topCrit = brief.critCells[0];
  const topProp = proposals[0];
  return `Network Diagnosis (Day ${state.simDay}): ${brief.critCells.length} facility-medicine lines hold less cover than vendor lead time${
    topCrit
      ? ` (most urgent: ${FACILITIES[topCrit.facId].name} runs out of ${MEDICINES[topCrit.medId].name} in ${topCrit.effectiveRunwayDays} days)`
      : ""
  }. Simultaneously, ${brief.totalExpiryRiskUnits} units ($${brief.totalExpiryRiskValue}) sit in surplus batches that will expire unused.\n\n${
    topProp
      ? `Top Action: Transfer ${topProp.qty}u of ${MEDICINES[topProp.med].name} (${topProp.batchId}) from ${FACILITIES[topProp.from].name} to ${FACILITIES[topProp.to].name}, raising runway from ${topProp.recRunwayBefore}d to ${topProp.recRunwayAfter}d and saving ${topProp.expirySaved}u from expiry.`
      : "Monitor consumption or issue scheduled purchase orders."
  }`;
}
