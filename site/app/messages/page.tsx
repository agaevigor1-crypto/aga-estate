import type { Metadata } from "next";
import { messageId } from "../lib/message-id";
import Messages from "./Messages";

export const metadata: Metadata = { title: "Сообщения", robots: { index: false, follow: false } };

export default async function MessagesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const listing = messageId(query.object);
  const thread = messageId(query.thread);
  return <><Messages key={thread ?? listing ?? "inbox"} listing={listing} thread={thread} /></>;
}
