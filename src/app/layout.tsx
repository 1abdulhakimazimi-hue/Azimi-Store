import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "./globals.css";
import Providers from "@/components/Providers";
import { LANG_COOKIE, isRtl, type Lang } from "@/lib/i18n";

export const metadata: Metadata = {
  title: { default: "فروشگاه عظیمی | مزارشریف", template: "%s | فروشگاه عظیمی" },
  description: "فروشگاه عظیمی؛ لوازم کودکانه، آرایشی و زیبایی با کیفیت عالی و ارسال به سراسر افغانستان.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, title: "فروشگاه عظیمی", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b1b43",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  const lang: Lang = c === "ps" || c === "en" ? c : "fa";
  return (
    <html lang={lang} dir={isRtl(lang) ? "rtl" : "ltr"}>
      <body className="antialiased">
        <Providers initialLang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
