"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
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
    { href: "/track", label: t("track") },
    { href: "/customers", label: "👥 مشتریان" },
    { href: "/messages", label: "💬 پیام‌رسان" },
    { href: "/business/dashboard", label: "🏪 حساب تجاری" },
  ];

  const iconBtn = "relative flex h-10 w-10 items-center justify-center rounded-full text-xl text-gray-700 transition hover:bg-orange-50 hover:text-[#e65b00]";

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white shadow-sm">
      <div className="hidden bg-[#f7f7f7] text-xs text-gray-600 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5">
          <span>📍 {settings.address}</span>
          <span className="flex items-center gap-4">
            <a href={whatsappLink(settings.whatsapp || "09908561971")} target="_blank" rel="noreferrer" className="hover:text-[#e65b00]">
              💬 {settings.whatsapp}
            </a>
            <a href={`mailto:${settings.email}`} className="hover:text-white" dir="ltr">
              ✉ {settings.email}
            </a>
          </span>
        </div>
      </div>
      <div className="bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-4">
          <Logo size={46} />
          <form onSubmit={submit} className="mx-2 hidden flex-1 md:flex">
            <div className="flex w-full max-w-2xl overflow-hidden rounded-full border-2 border-[#e65b00] bg-white shadow-sm focus-within:ring-2 focus-within:ring-orange-200">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="flex-1 bg-transparent px-5 py-2.5 text-sm outline-none" />
              <button className="bg-[#e65b00] px-6 text-sm font-bold text-white hover:bg-[#c84c00]" aria-label="search">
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
            <a href={whatsappLink(settings.whatsapp || "09908561971", "سلام، از فروشگاه عظیمی سوال دارم")} target="_blank" rel="noreferrer" className={iconBtn} aria-label={t("whatsapp")}>💬</a>
            <a href={telLink(settings.whatsapp || "09908561971")} className={iconBtn} aria-label={t("call")}>📞</a>
          </div>
        </div>
        <form onSubmit={submit} className="px-3 pb-2.5 md:hidden">
          <div className="flex overflow-hidden rounded-full border-2 border-[#e65b00] bg-white">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm outline-none" />
            <button className="bg-[#e65b00] px-5 font-bold text-white" aria-label="search">
              🔍
            </button>
          </div>
        </form>
      </div>
      <nav className="border-t border-gray-100 bg-white">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 sm:px-4">
          {links.map((l) => {
            const active = l.href === "/" ? pathname === "/" : l.href === "/shop" ? pathname === "/shop" : l.href === "/track" ? pathname === "/track" : false;
            return (
              <Link key={l.href} href={l.href} className={`shrink-0 px-3 py-2.5 text-xs font-semibold text-gray-700 transition hover:text-[#e65b00] sm:px-4 sm:text-sm ${active ? "font-black text-[#e65b00]" : ""}`}>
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
    <footer className="mt-16 bg-[#222] text-white">
      <div className="h-1 bg-gradient-to-r from-[#e65b00] via-[#ff9a45] to-[#e65b00]" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <Logo light size={52} />
          <p className="mt-4 text-sm leading-7 text-white/70">{t("footer_about")}</p>
        </div>
        <div>
          <h3 className="mb-3 font-bold text-orange-300">{t("quick_links")}</h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link href="/shop" className="hover:text-orange-300">{t("shop")}</Link></li>
            <li><Link href="/shop?sale=1" className="hover:text-gold-300">{t("offers")}</Link></li>
            <li><Link href="/track" className="hover:text-gold-300">{t("track")}</Link></li>
            <li><Link href="/account" className="hover:text-gold-300">{t("account")}</Link></li>
            <li><Link href="/business/dashboard" className="hover:text-orange-300">🏪 حساب تجاری / پنل فروشنده</Link></li>
            <li><Link href="/settings" className="hover:text-gold-300">⚙️ تنظیمات فروشگاه</Link></li>
            <li><Link href="/admin" className="hover:text-gold-300">{t("admin_panel")}</Link></li>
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
        © {new Date().getFullYear()} {t("brand")} — Mazar-i-Sharif, Afghanistan
      </div>
    </footer>
  );
}

export default function StoreShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <Header />
      <main>{children}</main>
      <Footer />

    </div>
  );
}
