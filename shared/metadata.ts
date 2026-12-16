import original from "../data/example.json" with { type: "json" };
type Source = typeof original;
export interface PassportMetadata {
  batchId: string;
  passportId: string;
  supplierId: string;
  grade: string;
  number?: string;
  issuedOn?: string;
  manufacturer?: string;
  tests: { name: string; value: number; unit: string }[];
  pdfPath: string;
  sha256: string;
  signer: string;
  registeredAt: number;
}
export type Metadata = Omit<Source, "passports"> & {
  passports: PassportMetadata[];
};
export type RouteMetadata = Pick<
  Metadata["dispatches"][number],
  "batchId" | "carrierId" | "truckId" | "compartmentId" | "hoseId" | "stationId"
>;
export const metadata: Metadata = original;
