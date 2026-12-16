import type { PassportStatus } from "../../../../shared/api";
export const passportLabels: Record<PassportStatus, string> = {
  Verified: "Отпечаток паспорта совпадает с реестром.",
  HashMismatch: "Отпечаток паспорта не совпадает с записью в реестре.",
  MissingFile: "Файл паспорта недоступен.",
  ReadError: "Не удалось прочитать PDF.",
  MissingMetadata: "Сведения о паспорте недоступны.",
  MetadataMismatch: "Данные паспорта не совпадают с реестром.",
  UnknownBatch: "Партия не найдена в реестре.",
  ChainUnavailable: "Локальная сеть недоступна.",
};
export function getPassportStatus(value: unknown): PassportStatus {
  if (
    value &&
    typeof value === "object" &&
    "status" in value &&
    typeof value.status === "string" &&
    Object.hasOwn(passportLabels, value.status)
  )
    return value.status as PassportStatus;
  return "ReadError";
}
