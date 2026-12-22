"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { LANGS } from "@/lib/i18n";
import { useStore } from "./Providers";
import { Logo, telLink, whatsappLink } from "./ui";

function Badge({ n }: { n: number }) {
  const { n: fmt } = useStore();
  if (!n) return null;
  return (
    <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
      {fmt(n)}
    </span>
  );
}

function Header() {
  const { t, lang, setLang, cartCount, wishIds, unread, customer, settings } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [langOpen, setLangOpen] = useState(false);
  const pathname = usePathname();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
  };

  const links = [
    { href: "/", label: t("home") },
    { href: "/shop", label: t("shop") },
    { href: "/shop?sale=1", label: "🔥 " + t("offers") },
    { href: "/raffle", label: "🎁 قرعه‌کشی بزرگ" },
    { href: "/track", label: t("track") },
    { href: "/customers", label: "👥 مشتریان" },
    { href: "/messages", label: "💬 پیام‌رسان" },
    { href: "/business/dashboard", label: "🏪 حساب تجاری" },
  ];

  const iconBtn = "relative flex h-10 w-10 items-center justify-center rounded-full text-xl text-navy-700 transition hover:bg-gold-50 hover:text-navy-950";

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white shadow-sm">
      <div className="hidden bg-navy-950 text-xs text-white/70 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5">
          <span>📍 {settings.address}</span>
          <span className="flex items-center gap-4">
            <a href={whatsappLink(settings.whatsapp || "09908561971")} target="_blank" rel="noreferrer" className="hover:text-gold-300">
              💬 {settings.whatsapp}
            </a>
            <a href={`mailto:${settings.email}`} className="hover:text-gold-300" dir="ltr">
              ✉ {settings.email}
            </a>
          </span>
        </div>
      </div>
      <div className="bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-4">
          <Logo size={46} />
          <form onSubmit={submit} className="mx-2 hidden flex-1 md:flex">
            <div className="flex w-full max-w-2xl overflow-hidden rounded-2xl border border-navy-100 bg-navy-50/60 shadow-inner focus-within:ring-2 focus-within:ring-gold-200">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="flex-1 bg-transparent px-5 py-2.5 text-sm outline-none" />
              <button className="bg-navy-900 px-6 text-sm font-bold text-gold-200 hover:bg-navy-800" aria-label="search">
                🔍
              </button>
            </div>
          </form>
          <div className="ms-auto flex items-center gap-0.5 sm:gap-1">
            <div className="relative">
              <button onClick={() => setLangOpen((v) => !v)} className={iconBtn} aria-label={t("language")}>
                🌐
              </button>
              {langOpen && (
                <div className="absolute end-0 top-12 z-50 w-36 overflow-hidden rounded-xl bg-white text-sm text-navy-900 shadow-2xl ring-1 ring-navy-100">
                  {LANGS.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLang(l.code);
                        setLangOpen(false);
                      }}
                      className={`block w-full px-4 py-2.5 text-start hover:bg-gold-50 ${lang === l.code ? "bg-gold-100 font-bold" : ""}`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Link href="/settings" className={iconBtn} aria-label="تنظیمات">⚙️</Link>
            <Link href="/notifications" className={iconBtn} aria-label={t("notifications")}>
              🔔
              <Badge n={unread} />
            </Link>
            <Link href="/wishlist" className={`${iconBtn} hidden sm:flex`} aria-label={t("wishlist")}>
              ❤️
              <Badge n={wishIds.length} />
            </Link>
            <Link href="/account" className={`${iconBtn} hidden sm:flex`} aria-label={t("account")}>
              👤
              {customer && <span className="absolute bottom-1.5 end-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-navy-800" />}
            </Link>
            <Link href="/cart" className={iconBtn} aria-label={t("cart")}>
              🛒
              <Badge n={cartCount} />
            </Link>
            <Link href="/messages" className={iconBtn} aria-label="پیام‌رسان داخلی">💬</Link>
            <a href={telLink(settings.whatsapp || "09908561971")} className={iconBtn} aria-label={t("call")}>📞</a>
          </div>
        </div>
        <form onSubmit={submit} className="px-3 pb-2.5 md:hidden">
          <div className="flex overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-sm">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm outline-none" />
            <button className="bg-navy-900 px-5 font-bold text-gold-200" aria-label="search">
              🔍
            </button>
          </div>
        </form>
      </div>
      <nav className="hidden border-t border-white/10 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 md:block">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 sm:px-4">
          {links.map((l) => {
            const base = l.href.split("?")[0];
            const active = pathname === base && !l.href.includes("sale=1");
            return (
              <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-semibold transition hover:text-gold-200 sm:px-4 sm:text-sm ${active ? "border-gold-400 font-black text-gold-300" : "border-transparent text-white/75"}`}>
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  const { t, settings } = useStore();
  const phone = settings.whatsapp || "09908561971";
  return (
    <footer className="mt-16 hidden bg-gradient-to-br from-navy-950 via-navy-900 to-[#101f43] text-white md:block">
      <div className="h-1 bg-gradient-to-r from-gold-700 via-gold-300 to-gold-600" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <Logo light size={52} />
          <p className="mt-4 text-sm leading-7 text-white/70">{t("footer_about")}</p>
        </div>
        <div>
          <h3 className="mb-3 font-bold text-gold-300">{t("quick_links")}</h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link href="/shop" className="hover:text-gold-200">{t("shop")}</Link></li>
            <li><Link href="/shop?sale=1" className="hover:text-gold-300">{t("offers")}</Link></li>
            <li><Link href="/track" className="hover:text-gold-300">{t("track")}</Link></li>
            <li><Link href="/account" className="hover:text-gold-300">{t("account")}</Link></li>
            <li><Link href="/business/dashboard" className="hover:text-orange-300">🏪 حساب تجاری / پنل فروشنده</Link></li>
            <li><Link href="/settings" className="hover:text-gold-300">⚙️ تنظیمات فروشگاه</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-bold text-gold-300">{t("contact")}</h3>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li>📍 {settings.address}</li>
            <li>
              <a href={telLink(phone)} className="hover:text-gold-300" dir="ltr">📞 {settings.phone}</a>
            </li>
            <li>
              <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className="hover:text-gold-300" dir="ltr">💬 WhatsApp: {settings.whatsapp}</a>
            </li>
            <li>
              <a href={`mailto:${settings.email}`} className="hover:text-gold-300" dir="ltr">✉ {settings.email}</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {t("brand")} — Afghanistan
      </div>
    </footer>
  );
}

export default function StoreShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isChatRoute = pathname.startsWith("/messages");
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    setIsNavigating(false);
  }, [pathname]);

  const handleNavigation = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest("a[href]") as HTMLAnchorElement | null;
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin || destination.pathname === pathname) return;
    setIsNavigating(true);
  };

  return (
    <div onClick={handleNavigation} className={isChatRoute ? "min-h-[100dvh] bg-slate-50 pb-0" : "min-h-screen pb-20 md:pb-0"}>
      {isNavigating && (
        <div className="fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-gold-100/70" role="status" aria-label="در حال باز شدن صفحه">
          <div className="h-full w-2/5 animate-[store-loading_1s_ease-in-out_infinite] rounded-full bg-gold-500" />
        </div>
      )}
      {!isChatRoute && <Header />}
      <main>{children}</main>
      {!isChatRoute && <Footer />}
      {!isChatRoute && <nav aria-label="دسترسی سریع موبایل" className="fixed inset-x-0 bottom-0 z-50 border-t border-navy-100 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 shadow-[0_-8px_28px_rgba(11,27,67,.12)] backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {[
            { href: "/", icon: "⌂", label: "خانه" },
            { href: "/shop", icon: "▦", label: "فروشگاه" },
            { href: "/raffle", icon: "🎁", label: "قرعه‌کشی" },
            { href: "/messages", icon: "💬", label: "پیام‌ها" },
            { href: "/account", icon: "👤", label: "حساب من" },
          ].map((item) => {
            const active = pathname === item.href;
            return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={"flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition " + (active ? "bg-gold-50 text-navy-950" : "text-navy-400 hover:bg-navy-50")}>
              <span className="text-xl leading-5">{item.icon}</span><span className="truncate">{item.label}</span>
            </Link>;
          })}
        </div>
      </nav>}
    </div>
  );
}
