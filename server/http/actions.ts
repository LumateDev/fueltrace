import {
  demoCommands,
  type DemoCommand,
  type ExpiryBoundary,
  type TraceAction,
} from "../../shared/api";

function isDemoCommand(value: unknown): value is DemoCommand {
  return demoCommands.some((command) => command === value);
}
function isBoundary(value: unknown): value is ExpiryBoundary {
  return value === "before" || value === "at" || value === "after";
}
export function parseAction(value: unknown): TraceAction {
  if (!value || typeof value !== "object")
    throw new Error("Не задано действие.");
  const item = value as Record<string, unknown>;
  if (item.kind === "demo" && isDemoCommand(item.command)) {
    if (
      item.boundary !== undefined &&
      (!isBoundary(item.boundary) || item.command !== "expiry")
    )
      throw new Error("Неверная граница срока.");
    return {
      kind: "demo",
      command: item.command,
      ...(isBoundary(item.boundary) ? { boundary: item.boundary } : {}),
    };
  }
  if (
    item.kind === "delivery" &&
    (item.operation === "accept" || item.operation === "unload") &&
    typeof item.deliveryId === "string"
  )
    return {
      kind: "delivery",
      operation: item.operation,
      deliveryId: item.deliveryId,
    };
  if (
    item.kind === "access" &&
    (item.entity === "participant" || item.entity === "hose") &&
    typeof item.id === "string" &&
    typeof item.active === "boolean"
  )
    return {
      kind: "access",
      entity: item.entity,
      id: item.id,
      active: item.active,
    };
  if (
    item.kind === "sale" &&
    (item.operation === "publish" || item.operation === "withdraw") &&
    typeof item.stationId === "string" &&
    typeof item.tankId === "string"
  ) {
    const deliveryIds = item.deliveryIds;
    if (
      deliveryIds !== undefined &&
      (!Array.isArray(deliveryIds) ||
        !deliveryIds.every((key: unknown) => typeof key === "string"))
    )
      throw new Error("Некорректный список поставок.");
    return {
      kind: "sale",
      operation: item.operation,
      stationId: item.stationId,
      tankId: item.tankId,
      ...(Array.isArray(deliveryIds) ? { deliveryIds } : {}),
    };
  }
  throw new Error("Неизвестное действие.");
}
