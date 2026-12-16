import type { ReactNode } from "react";
import StoreShell from "@/components/StoreShell";

export default function StoreLayout({ children }: { children: ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
