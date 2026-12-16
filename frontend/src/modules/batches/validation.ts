import type { Batch } from "./types";

export function validateBatchDetails(
  number: string,
  grade: string,
  batches: readonly Batch[],
  grades: readonly string[],
): string | null {
  if (!/^[A-Z0-9][A-Z0-9-]{0,30}$/.test(number)) {
    return "Номер: до 31 символа — заглавные латинские буквы, цифры и дефис.";
  }
  if (batches.some((batch) => batch.number === number)) {
    return "Партия с таким номером уже есть.";
  }
  if (!grades.includes(grade)) {
    return "Выберите марку бензина.";
  }
  return null;
}
