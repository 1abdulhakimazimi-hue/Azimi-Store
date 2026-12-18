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
    { href: "/messages", label: "💬 پیام‌رسان" },
  ];

  const iconBtn = "relative flex h-11 w-11 items-center justify-center rounded-full text-xl text-white transition hover:bg-white/10";

  return (
    <header className="sticky top-0 z-40 shadow-lg">
      <div className="hidden bg-navy-950 text-xs text-gold-200 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5">
          <span>📍 {settings.address}</span>
          <span className="flex items-center gap-4">
            <a href={whatsappLink(settings.whatsapp || "09908561971")} target="_blank" rel="noreferrer" className="hover:text-white">
              💬 {settings.whatsapp}
            </a>
            <a href={`mailto:${settings.email}`} className="hover:text-white" dir="ltr">
              ✉ {settings.email}
            </a>
          </span>
        </div>
      </div>
      <div className="bg-gradient-to-l from-navy-900 to-navy-800">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-4">
          <Logo light size={46} />
          <form onSubmit={submit} className="mx-2 hidden flex-1 md:flex">
            <div className="flex w-full max-w-2xl overflow-hidden rounded-full bg-white shadow-inner ring-2 ring-gold-400/60 focus-within:ring-gold-400">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="flex-1 bg-transparent px-5 py-2.5 text-sm outline-none" />
              <button className="btn-gold px-6 text-sm" aria-label="search">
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
            <Link href="/cart" className={`${iconBtn} hidden sm:flex`} aria-label={t("cart")}>
              🛒
              <Badge n={cartCount} />
            </Link>
          </div>
        </div>
        <form onSubmit={submit} className="px-3 pb-2.5 md:hidden">
          <div className="flex overflow-hidden rounded-full bg-white ring-2 ring-gold-400/60">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm outline-none" />
            <button className="btn-gold px-5" aria-label="search">
              🔍
            </button>
          </div>
        </form>
      </div>
      <nav className="hidden bg-navy-700/95 backdrop-blur md:block">
        <div className="mx-auto flex max-w-7xl gap-1 px-4">
          {links.map((l) => {
            const active = l.href === "/" ? pathname === "/" : l.href === "/shop" ? pathname === "/shop" : l.href === "/track" ? pathname === "/track" : false;
            return (
              <Link key={l.href} href={l.href} className={`px-4 py-2.5 text-sm font-medium text-white/90 transition hover:text-gold-300 ${active ? "text-gold-300" : ""}`}>
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}

function BottomNav() {
  const { t, cartCount, n } = useStore();
  const path = usePathname();
  const items = [
    { href: "/", icon: "🏠", label: t("home") },
    { href: "/shop", icon: "🛍️", label: t("shop") },
    { href: "/cart", icon: "🛒", label: t("cart"), badge: cartCount },
    { href: "/messages", icon: "💬", label: "پیام‌ها" },
    { href: "/wishlist", icon: "❤️", label: t("wishlist") },
    { href: "/account", icon: "👤", label: t("account") },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-400/40 bg-navy-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
      <div className="grid grid-cols-6">
        {items.map((i) => {
          const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
          return (
            <Link key={i.href} href={i.href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "text-gold-300" : "text-white/70"}`}>
              <span className="relative text-xl">
                {i.icon}
                {!!i.badge && (
                  <span className="absolute -top-1 -end-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{n(i.badge)}</span>
                )}
              </span>
              {i.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Floating() {
  const { settings, t } = useStore();
  const phone = settings.whatsapp || "09908561971";
  return (
    <div className="fixed bottom-20 end-3 z-30 flex flex-col gap-2.5 sm:bottom-6 sm:end-5">
      <a
        href={whatsappLink(phone, "سلام، از فروشگاه عظیمی سوال دارم")}
        target="_blank"
        rel="noreferrer"
        aria-label={t("whatsapp")}
        className="flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366] text-2xl text-white shadow-xl ring-4 ring-white/70 transition hover:scale-110"
        style={{ width: 52, height: 52 }}
      >
        💬
      </a>
      <a
        href={telLink(phone)}
        aria-label={t("call")}
        className="btn-gold flex items-center justify-center rounded-full text-2xl shadow-xl ring-4 ring-white/70 transition hover:scale-110"
        style={{ width: 52, height: 52 }}
      >
        📞
      </a>
    </div>
  );
}

function Footer() {
  const { t, settings } = useStore();
  const phone = settings.whatsapp || "09908561971";
  return (
    <footer className="mt-16 bg-navy-950 pb-20 text-white sm:pb-0">
      <div className="h-1 bg-gradient-to-r from-gold-600 via-gold-200 to-gold-600" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <Logo light size={52} />
          <p className="mt-4 text-sm leading-7 text-white/70">{t("footer_about")}</p>
        </div>
        <div>
          <h3 className="mb-3 font-bold text-gold-300">{t("quick_links")}</h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link href="/shop" className="hover:text-gold-300">{t("shop")}</Link></li>
            <li><Link href="/shop?sale=1" className="hover:text-gold-300">{t("offers")}</Link></li>
            <li><Link href="/track" className="hover:text-gold-300">{t("track")}</Link></li>
            <li><Link href="/account" className="hover:text-gold-300">{t("account")}</Link></li>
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
      <Floating />
      <BottomNav />
    </div>
  );
}
