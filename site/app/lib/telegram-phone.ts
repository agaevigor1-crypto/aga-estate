export function normalizeTelegramPhone(value: string): string | null {
  const input = value.trim();
  if (!input || !/^\+?[\d\s()-]+$/.test(input)) return null;
  const digits = input.replace(/\D/g, "");
  if (!input.startsWith("+") && digits.length === 9) return "+998" + digits;
  if (/^998\d{9}$/.test(digits)) return "+" + digits;
  if (input.startsWith("+") && /^[1-9]\d{7,14}$/.test(digits)) return "+" + digits;
  return null;
}
