export const urgencyOptions = [
  {
    value: "urgent",
    label: "Срочно",
    classes: "border-red-300 bg-red-50 text-red-800",
    badgeClasses: "bg-red-100 text-red-800",
  },
  {
    value: "standard",
    label: "Обычный срок",
    classes: "border-yellow-300 bg-yellow-50 text-yellow-900",
    badgeClasses: "bg-yellow-100 text-yellow-900",
  },
  {
    value: "flexible",
    label: "Без спешки",
    classes: "border-green-300 bg-green-50 text-green-800",
    badgeClasses: "bg-green-100 text-green-800",
  },
] as const;

export type UrgencyLevel = (typeof urgencyOptions)[number]["value"];

export function isUrgencyLevel(value: unknown): value is UrgencyLevel {
  return urgencyOptions.some((option) => option.value === value);
}

export function getUrgencyOption(value: UrgencyLevel) {
  return urgencyOptions.find((option) => option.value === value)!;
}
