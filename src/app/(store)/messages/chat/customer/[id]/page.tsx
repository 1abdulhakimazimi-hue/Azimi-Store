import { MessagesPage } from "@/app/(store)/messages/page";

export default async function CustomerConversationRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isSafeInteger(customerId) || customerId < 1) return <MessagesPage />;
  return <MessagesPage conversation={{ kind: "customer", id: customerId }} />;
}
