import type { Metadata } from "next";
import { getPublishedProperties } from "../lib/public-properties";
import AccountClient from "./AccountClient";
import MortgageAdminLink from "./MortgageAdminLink";
import { messageId } from "../lib/message-id";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Личный кабинет",
  description: "Личный кабинет A.G.A. Estate: избранные объекты и объявления на модерации.",
  robots: { index: false, follow: false },
};

export default async function AccountPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [properties, query] = await Promise.all([getPublishedProperties(), searchParams]);
  const messageFor = messageId(query.messageFor);
  const messageThread = messageId(query.messageThread);
  const messageDestination = messageThread ? `/messages?thread=${messageThread}` :
    messageFor ? `/messages?object=${messageFor}` : query.next === "messages" ? "/messages" : undefined;
  return <><MortgageAdminLink /><AccountClient properties={properties} messageDestination={messageDestination} /></>;
}
