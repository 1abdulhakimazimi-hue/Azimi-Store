import MessagesPage from "@/components/MessagesPage";

export default function SupportConversationRoute() {
  return <MessagesPage conversation={{ kind: "support" }} />;
}
