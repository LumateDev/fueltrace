import type { HistoryEvent, SaleStatus } from "../../../../shared/api";
const dateTime = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeStyle: "medium",
});
export const formatTimestamp = (value: number | null | undefined) =>
  value ? dateTime.format(value * 1000) : "—";
export const saleLabels: Record<SaleStatus, string> = {
  unpublished: "Продажа не опубликована",
  available: "В наличии",
  expired: "Срок наличия истёк",
  withdrawn: "Снято с продажи",
};
export const eventLabels: Record<HistoryEvent["type"], string> = {
  BatchRegistered: "Регистрация партии",
  DeliveryDispatched: "Отгрузка",
  UnloadRecorded: "Слив",
  DeliveryAccepted: "Приёмка",
  SaleUpdated: "Обновление продажи",
};
export const roleLabels: Readonly<Record<string, string>> = {
  Supplier: "Поставщик",
  Carrier: "Перевозчик",
  Station: "АЗС",
  Hose: "Сливной рукав",
};
