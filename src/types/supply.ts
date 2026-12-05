export type FacilityId = "A" | "B" | "C";
export type MedicineId = "X" | "Y" | "Z";
export type PresetKey = "realistic" | "surge" | "leadtime";
export type SupplyTab =
  | "overview"
  | "stockout"
  | "expiry"
  | "redistribution"
  | "procurement"
  | "decision";

export interface FacilityMeta {
  id: FacilityId;
  name: string;
  subtitle: string;
  role: string;
  coldChainCapable: boolean;
  coords3d: [number, number, number];
}

export interface MedicineMeta {
  id: MedicineId;
  name: string;
  clinicalName: string;
  storage: string;
  coldChain: boolean;
  unitCost: number;
  safetyDays: number;
  targetCoverDays: number;
  leadTimeDays: number;
  accentHex: string;
  accentInt: number;
}

export interface RouteMeta {
  distanceKm: number;
  transitDays: number;
  hours: number;
  cost: number;
  coldChainOk: boolean;
}

export interface StockBatch {
  id: string;
  qty: number;
  expiresInDays: number;
}

export interface FacilityMedicineCell {
  dailyBurn: number;
  trendPct: number;
  batches: StockBatch[];
}

export interface ScheduledTransfer {
  id: string;
  from: FacilityId;
  to: FacilityId;
  med: MedicineId;
  batchId: string;
  batchExpiresInDays: number;
  qty: number;
  dispatchedDay: number;
  arrivesOnDay: number;
  transitHours: number;
  distanceKm: number;
  cost: number;
  status: "in_transit" | "delivered";
}

export interface PurchaseOrder {
  id: string;
  fac: FacilityId;
  med: MedicineId;
  qty: number;
  orderedDay: number;
  arrivesOnDay: number;
  cost: number;
  status: "ordered" | "received";
}

export interface ActivityEvent {
  day: number;
  type: "info" | "warn" | "crit" | "ok";
  text: string;
}

export interface SimulationState {
  preset: PresetKey;
  simDay: number;
  demandShockPct: Record<FacilityId, number>;
  leadTimeDelta: number;
  minDonorBufferDays: number;
  enforceColdChain: boolean;
  blockedRoute: "none" | "A-B" | "B-C" | "A-C";
  includeTransfersInPO: boolean;
  inventory: Record<string, FacilityMedicineCell>;
  scheduledTransfers: ScheduledTransfer[];
  purchaseOrders: PurchaseOrder[];
  dismissedProposalKeys: string[];
  activityLog: ActivityEvent[];
}

export interface DaySeriesPoint {
  day: number;
  stock: number;
  expired: number;
  unmet: number;
}

export interface CellAnalysis {
  facId: FacilityId;
  medId: MedicineId;
  startStock: number;
  burn: number;
  currentRunwayDays: number;
  stockoutInDays: number | null;
  effectiveRunwayDays: number;
  totalExpired30d: number;
  firstExpiryDay: number | null;
  totalUnmet30d: number;
  series: DaySeriesPoint[];
}

export interface TransferProposal {
  id: string;
  key: string;
  from: FacilityId;
  to: FacilityId;
  med: MedicineId;
  batchId: string;
  batchExpiresInDays: number;
  qty: number;
  priority: "CRITICAL RESCUE" | "EXPIRY SAVE" | "REBALANCE";
  route: RouteMeta;
  blocked: boolean;
  coldChainPass: boolean;
  donorBufferPass: boolean;
  shelfLifePass: boolean;
  allConstraintsPass: boolean;
  recRunwayBefore: number;
  recRunwayAfter: number;
  donorRunwayBefore: number;
  donorRunwayAfter: number;
  expirySaved: number;
  valueSaved: number;
}

export interface ProcurementItem {
  facId: FacilityId;
  medId: MedicineId;
  currentStock: number;
  pendingPOQty: number;
  netTransferDelta: number;
  netPosition: number;
  burn: number;
  leadTime: number;
  rop: number;
  targetStock: number;
  effectivePostRunway: number;
  suggestedQty: number;
  estCost: number;
  avoidedCost: number;
  status: "EXPEDITE PO" | "REORDER" | "OPTIMAL";
}

export interface ExpiryBatchRow {
  facId: FacilityId;
  medId: MedicineId;
  batchId: string;
  qty: number;
  expiresInDays: number;
  burn: number;
  consumedLocal: number;
  atRiskUnits: number;
  atRiskValue: number;
  status: "EXPIRING UNUSED" | "WATCH" | "HEALTHY";
}

export interface DecisionBrief {
  critCells: CellAnalysis[];
  expiringBatches: ExpiryBatchRow[];
  totalExpiryRiskUnits: number;
  totalExpiryRiskValue: number;
  totalUnmetBaseline: number;
  totalStockoutFacilities: number;
  unmetAfterAI: number;
  expiredAfterAI: number;
  totalPOSavings: number;
}

export interface DispatchAnimationSignal {
  seq: number;
  from: FacilityId;
  to: FacilityId;
  med: MedicineId;
  qty: number;
}
