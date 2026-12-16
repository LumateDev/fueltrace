export const demoCommands = [
  "prepare",
  "accept",
  "happy",
  "mixed",
  "wrong-hose",
  "wrong-station",
  "repeat-unload",
  "passport",
  "expiry",
  "withdraw",
  "reset",
] as const;
export type DemoCommand = (typeof demoCommands)[number];
export type ExpiryBoundary = "before" | "at" | "after";
export type SaleStatus = "unpublished" | "available" | "expired" | "withdrawn";
export type PassportStatus =
  | "Verified"
  | "HashMismatch"
  | "MissingFile"
  | "ReadError"
  | "MissingMetadata"
  | "MetadataMismatch"
  | "UnknownBatch"
  | "ChainUnavailable";
export interface HistoryEvent {
  type:
    | "BatchRegistered"
    | "DeliveryDispatched"
    | "UnloadRecorded"
    | "DeliveryAccepted"
    | "SaleUpdated";
  timestamp: number;
  signer: string;
  txHash: string;
  passportId?: string;
  unloadId?: string;
  occurredAt?: number;
  tankId?: string;
  forSale?: boolean;
}
export interface DeliveryView {
  deliveryId: string;
  batchId: string;
  grade: string;
  stationId: string;
  stationName: string;
  carrierId: string;
  truckId: string;
  compartmentId: string;
  hoseId: string;
  tankId: string | null;
  state: "dispatched" | "unloaded" | "accepted";
  canUnload: boolean;
  canAccept: boolean;
  history: HistoryEvent[];
}
export interface PassportView {
  batchId: string;
  passportId: string;
  sha256: string;
  metadataStatus?: PassportStatus;
  passport?: {
    number?: string;
    issuedOn?: string;
    manufacturer?: string;
    tests: { name: string; value: number; unit: string }[];
    hasScenario: boolean;
  };
  deliveries: DeliveryView[];
}
export interface OfferView {
  tankId: string | null;
  grade: string;
  status: SaleStatus;
  updatedAt: number | null;
  expiresAt: number | null;
  batches: PassportView[];
}
export interface StationView {
  stationId: string;
  name: string;
  address: string;
  offers: OfferView[];
}
export interface ParticipantView {
  id: string;
  name: string;
  role: string;
  signer: string;
  active: boolean;
  kind: "participant" | "hose";
  carrierId?: string;
  carrierActive?: boolean;
}
export interface TraceSnapshot {
  chainId: number;
  block: number;
  timestamp: number;
  stations: StationView[];
  deliveries: DeliveryView[];
  participants: ParticipantView[];
}
export interface TransactionRecord {
  label: string;
  txHash: string;
  signer: string;
  status: number;
  events: number;
}
export interface CheckResult {
  label: string;
  detail: string;
}
export interface ActionResult {
  message: string;
  transactions: TransactionRecord[];
  checks: CheckResult[];
}
export type TraceAction =
  | { kind: "demo"; command: DemoCommand; boundary?: ExpiryBoundary }
  | { kind: "delivery"; operation: "unload" | "accept"; deliveryId: string }
  | {
      kind: "sale";
      operation: "publish" | "withdraw";
      stationId: string;
      tankId: string;
      deliveryIds?: string[];
    }
  | {
      kind: "access";
      entity: "participant" | "hose";
      id: string;
      active: boolean;
    };
export interface ApiFailure {
  status: string;
  message: string;
}

export interface BatchSummary {
  readonly number: string;
  readonly grade: string;
  readonly passportUrl: string;
  readonly verificationId: string;
}
export interface NewDeliveryInput {
  deliveryId: string;
  batchId: string;
  compartmentId: string;
  hoseId: string;
  stationId: string;
}
export interface WorkflowOptions {
  batches: { id: string; grade: string }[];
  compartments: { id: string; truckId: string; carrierId: string }[];
  hoses: { id: string; carrierId: string }[];
  stations: { id: string; name: string; tankIds: string[] }[];
}
