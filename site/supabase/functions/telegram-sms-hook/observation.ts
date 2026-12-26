export type GatewayObservation = { requestId: string; cost: number | null; remaining: number | null; refunded: boolean };

export function gatewayObservation(value: unknown): GatewayObservation | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  const amount = (item: unknown) => typeof item === "number" && Number.isFinite(item) && item >= 0 && item <= 1e12 ? item : null;
  const cost = amount(result.request_cost);
  const remaining = amount(result.remaining_balance);
  if (typeof result.request_id !== "string" || !result.request_id || result.request_id.length > 256 || (cost === null && remaining === null)) return null;
  return { requestId: result.request_id, cost, remaining, refunded: result.is_refunded === true };
}
