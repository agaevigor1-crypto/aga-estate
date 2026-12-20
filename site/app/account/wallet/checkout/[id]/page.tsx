import { notFound } from "next/navigation";
import { flags } from "../../../../market/server";
import Panel from "../../../../market/Panel";
export const metadata = { robots: { index: false, follow: false } };
export default async function Checkout({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!flags.wallet || !/^[a-f0-9-]{36}$/i.test(id)) notFound();
  return <Panel orderId={id} />;
}
