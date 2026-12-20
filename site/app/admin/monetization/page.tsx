import { notFound } from "next/navigation";
import { flags } from "../../market/server";
import Panel from "../../market/Panel";
export default function Admin() {
  if (!flags.ads && !flags.wallet && !flags.leaders) notFound();
  return <Panel admin />;
}
