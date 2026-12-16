import type { DemoCommand, ExpiryBoundary } from "../../../../shared/api";
export interface Scenario {
  command: DemoCommand;
  title: string;
  detail: string;
  boundary?: ExpiryBoundary;
}
export const scenarios: readonly Scenario[] = [
  {
    command: "happy",
    title: "Одна партия в продаже",
    detail: "Провести первую поставку до публикации наличия.",
  },
  {
    command: "mixed",
    title: "Смешение двух партий",
    detail: "Принять обе поставки в один резервуар и показать два паспорта.",
  },
  {
    command: "accept",
    title: "Приёмка без продажи",
    detail: "Принять первую поставку; наличие публикуется отдельно.",
  },
  {
    command: "wrong-hose",
    title: "Чужой рукав",
    detail: "До первого слива проверить отказ ключа HOSE-02 для DELIVERY-001.",
  },
  {
    command: "wrong-station",
    title: "Чужая АЗС",
    detail: "До приёмки проверить отказ второй станции.",
  },
  {
    command: "repeat-unload",
    title: "Повторный слив",
    detail: "Повторить событие и убедиться, что дубликат не создаётся.",
  },
  {
    command: "passport",
    title: "Целостность паспортов",
    detail: "Проверить оригинал, изменённый и отсутствующий PDF.",
  },
  {
    command: "expiry",
    boundary: "before",
    title: "За секунду до истечения",
    detail: "Перевести время блока на +7199 секунд.",
  },
  {
    command: "expiry",
    boundary: "at",
    title: "Ровно через два часа",
    detail: "Перевести время блока на +7200 секунд.",
  },
  {
    command: "expiry",
    boundary: "after",
    title: "После двух часов",
    detail: "Перевести время блока на +7201 секунду.",
  },
  {
    command: "withdraw",
    title: "Снять с продажи",
    detail: "Немедленно убрать опубликованное наличие.",
  },
];
