import assert from "node:assert/strict";
import {
  isError,
  type ContractTransactionResponse,
  type TransactionReceipt,
} from "ethers";
import type { TransactionRecord } from "../../shared/api";

export async function confirmed(
  transaction: Promise<ContractTransactionResponse>,
  label: string,
  records: TransactionRecord[],
) {
  const tx = await transaction;
  const receipt = await tx.wait(1, 15000);
  assert.ok(receipt && receipt.status === 1, "Транзакция не подтверждена.");
  records.push({
    label,
    txHash: receipt.hash,
    signer: receipt.from,
    status: receipt.status,
    events: receipt.logs.length,
  });
}
export async function rejected(
  simulate: () => Promise<unknown>,
  send: () => Promise<ContractTransactionResponse>,
  snapshot: () => Promise<string>,
  expectedError: string,
  records: TransactionRecord[],
) {
  const before = await snapshot();
  await assert.rejects(
    simulate,
    (error) =>
      isError(error, "CALL_EXCEPTION") && error.revert?.name === expectedError,
  );
  const tx = await send();
  let receipt: TransactionReceipt | null;
  try {
    receipt = await tx.wait(1, 15000);
  } catch (error) {
    if (isError(error, "CALL_EXCEPTION") && error.receipt?.status === 0)
      receipt = error.receipt;
    else throw error;
  }
  assert.ok(receipt && receipt.status === 0, "Ожидался отказ транзакции.");
  assert.equal(
    receipt.logs.length,
    0,
    "Отклонённая транзакция создала события.",
  );
  assert.equal(
    await snapshot(),
    before,
    "Отклонённая транзакция изменила записи.",
  );
  records.push({
    label: expectedError,
    txHash: receipt.hash,
    signer: receipt.from,
    status: 0,
    events: 0,
  });
}
export function errorMessage(error: unknown): string {
  if (isError(error, "CALL_EXCEPTION")) {
    const code = error.revert?.name;
    return (
      (
        {
          Unauthorized: "Этот ключ не имеет права выполнять действие.",
          InvalidDeliveryState: "Поставка уже прошла этот этап.",
          InvalidRoute: "Назначенный участник или рукав недоступен.",
          SaleNotPublished: "Продажа ещё не опубликована.",
        } as Record<string, string>
      )[code ?? ""] ??
      "Контракт отклонил действие: " + (code ?? error.shortMessage)
    );
  }
  return error instanceof Error
    ? error.message
    : "Не удалось выполнить действие.";
}
