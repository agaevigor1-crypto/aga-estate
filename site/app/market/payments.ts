import { createHash, timingSafeEqual } from "node:crypto";
type Fields = Record<string, string>;
type Tx = {
  id: string;
  order_id: string;
  state: string;
  external_id: string;
  created_ms: number;
  paid_ms: number;
  cancel_ms: number;
  amount: number;
  reason: number | null;
  prepare_id: number;
};
type Call = (op: string, args: Record<string, unknown>) => Promise<Tx>;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
function verify(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function state(tx: Tx) {
  return (
    { prepared: 1, paid: 2, cancelled: -1, refunded: -2, pending: 0 }[
      tx.state
    ] ?? 0
  );
}
function record(tx: Tx) {
  return {
    transaction: tx.order_id,
    create_time: tx.created_ms,
    perform_time: tx.paid_ms,
    cancel_time: tx.cancel_ms,
    state: state(tx),
    reason: tx.reason,
  };
}
export async function payme(req: Request, key: string, call: Call) {
  let id: unknown = null;
  const error = (code: number) => ({
    id,
    error: {
      code,
      message: {
        ru: "Операция отклонена",
        uz: "Rad etildi",
        en: "Request rejected",
      },
    },
  });
  if (
    !key ||
    !verify(
      req.headers.get("authorization") || "",
      "Basic " + Buffer.from("Paycom:" + key).toString("base64"),
    )
  )
    return error(-32504);
  try {
    const body = await req.json();
    id = body.id;
    const p = body.params,
      method = body.method;
    const base = { provider: "payme", currency: "UZS" };
    if (method === "GetStatement") {
      if (
        !Number.isSafeInteger(p.from) ||
        !Number.isSafeInteger(p.to) ||
        p.to < p.from
      )
        return error(-32600);
      const rows = (await call("statement", {
        ...base,
        from: p.from,
        to: p.to,
      })) as unknown as Tx[];
      return {
        id,
        result: {
          transactions: rows.map((t) => ({
            ...record(t),
            id: t.external_id,
            time: t.created_ms,
            amount: t.amount * 100,
            account: { order_id: t.order_id },
            receivers: null,
          })),
        },
      };
    }
    if (
      method === "CheckPerformTransaction" ||
      method === "CreateTransaction"
    ) {
      const order = p.account?.order_id;
      if (typeof order !== "string" || !uuid.test(order)) return error(-31050);
      if (!Number.isSafeInteger(p.amount) || p.amount % 100 || p.amount <= 0)
        return error(-31001);
      const input = { ...base, order, amount: p.amount / 100 };
      if (method === "CheckPerformTransaction") {
        const tx = await call("check", input);
        return tx.state === "pending"
          ? { id, result: { allow: true } }
          : error(-31008);
      }
      if (
        typeof p.id !== "string" ||
        !/^[a-f\d]{24}$/i.test(p.id) ||
        !Number.isSafeInteger(p.time)
      )
        return error(-32600);
      const tx = await call("prepare", {
        ...input,
        external: p.id,
        time: p.time,
      });
      if (tx.state !== "prepared") return error(-31008);
      return {
        id,
        result: {
          transaction: tx.order_id,
          create_time: tx.created_ms,
          state: 1,
        },
      };
    }
    if (
      !["CheckTransaction", "PerformTransaction", "CancelTransaction"].includes(
        method,
      )
    )
      return error(-32601);
    if (typeof p.id !== "string" || !/^[a-f\d]{24}$/i.test(p.id))
      return error(-31003);
    if (method === "CancelTransaction" && !Number.isInteger(p.reason))
      return error(-32600);
    const tx = await call(
      method === "CheckTransaction"
        ? "lookup"
        : method === "PerformTransaction"
          ? "settle"
          : "cancel",
      { ...base, external: p.id, reason: p.reason },
    );
    if (method === "PerformTransaction" && tx.state !== "paid")
      return error(-31008);
    return { id, result: record(tx) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return error(
      msg === "amount_mismatch"
        ? -31001
        : msg === "order_missing"
          ? -31003
          : msg === "insufficient"
            ? -31007
            : msg === "tx_conflict"
              ? -31099
              : -31008,
    );
  }
}
export async function click(
  p: Fields,
  service: string,
  key: string,
  call: Call,
) {
  const error = (code: number) => ({ error: code, error_note: "Rejected" });
  const {
    action,
    merchant_trans_id: order,
    click_trans_id: external,
    merchant_prepare_id: prepare,
    sign_time: time,
    amount,
  } = p;
  if (
    !service ||
    !key ||
    p.service_id !== service ||
    !/^\d{1,15}$/.test(external) ||
    !uuid.test(order) ||
    !/^\d+(?:\.0{1,2})?$/.test(amount) ||
    !Number.isSafeInteger(+amount) ||
    +amount <= 0
  )
    return error(-2);
  if (action !== "0" && action !== "1") return error(-3);
  if (
    !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(time) ||
    !/^-[1-9]\d*$|^0$/.test(p.error)
  )
    return error(-8);
  const signed = [
    external,
    service,
    key,
    order,
    action === "1" ? prepare : "",
    amount,
    action,
    time,
  ].join("");
  // Click SHOP signature format. No card information enters this endpoint.
  if (
    !verify(createHash("md5").update(signed).digest("hex"), p.sign_string || "")
  )
    return error(-1);
  const data = {
    provider: "click",
    currency: "UZS",
    external,
    order,
    amount: Number(amount),
  };
  try {
    const base = {
      click_trans_id: Number(external),
      merchant_trans_id: order,
      error: 0,
      error_note: "Success",
    };
    if (action === "0") {
      if (p.error !== "0") return error(-8);
      const t = await call("prepare", data);
      if (t.state !== "prepared") return error(t.state === "paid" ? -4 : -9);
      return { ...base, merchant_prepare_id: t.prepare_id };
    }
    const tx = await call("lookup", data);
    if (tx.external_id !== external || String(tx.prepare_id) !== prepare)
      return error(-6);
    if (tx.state === "paid") return error(-4);
    const out = await call(Number(p.error) < 0 ? "cancel" : "settle", data);
    return out.state === "paid"
      ? { ...base, merchant_confirm_id: out.prepare_id }
      : error(-9);
  } catch (e) {
    return error(
      e instanceof Error && e.message === "amount_mismatch" ? -2 : -5,
    );
  }
}
