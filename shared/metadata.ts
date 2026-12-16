import metadata from "../data/example.json" with { type: "json" };
export type Metadata = typeof metadata;
export type RouteMetadata = Pick<
  Metadata["dispatches"][number],
  "batchId" | "carrierId" | "truckId" | "compartmentId" | "hoseId" | "stationId"
>;
export { metadata };
