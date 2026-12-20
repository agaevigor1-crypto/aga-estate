import { notFound } from "next/navigation";
import { flags } from "../../market/server";
import Panel from "../../market/Panel";
export default function Wallet() {
  if (!flags.wallet) notFound();
  return <Panel />;
}
