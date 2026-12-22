import { MessagesPage } from "@/app/(store)/messages/page";

export default async function SellerConversationRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sellerId = Number(id);
  if (!Number.isSafeInteger(sellerId) || sellerId < 1) return <MessagesPage />;
  return <MessagesPage conversation={{ kind: "seller", id: sellerId }} />;
}
