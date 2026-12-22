import { MessagesPage } from "@/app/(store)/messages/page";

export default function SupportConversationRoute() {
  return <MessagesPage conversation={{ kind: "support" }} />;
}
