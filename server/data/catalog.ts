import {
  metadata as original,
  type Metadata,
  type PassportMetadata,
} from "../../shared/metadata";
export const catalog: Metadata = structuredClone(original);
export function updateCatalog(
  passports: PassportMetadata[],
  dispatches: Metadata["dispatches"],
) {
  catalog.passports = [...structuredClone(original.passports), ...passports];
  catalog.dispatches = [...structuredClone(original.dispatches), ...dispatches];
}
