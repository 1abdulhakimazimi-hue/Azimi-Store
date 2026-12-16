"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/ProductGrid";
import { useStore } from "@/components/Providers";
import { CrownMark, telLink, whatsappLink } from "@/components/ui";
import { api, type Category, type Product } from "@/lib/api";
import { loc } from "@/lib/i18n";

function SectionHead({ title, href }: { title: string; href: string }) {
  const { t } = useStore();
  return (
    <div className="mb-5 flex items-end justify-between">
      <h2 className="text-xl font-extrabold text-navy-900 sm:text-2xl">
        {title}
        <span className="mt-1.5 block h-1 w-14 rounded-full bg-gradient-to-r from-gold-300 to-gold-600" />
      </h2>
      <Link href={href} className="text-sm font-semibold text-gold-600 hover:text-gold-500">
        {t("view_all")} ←
      </Link>
    </div>
  );
}

function Hero() {
  const { t, settings, lang } = useStore();
  const banner = settings.bannerImage;
  const title = settings.bannerTitle || t("brand");
  return (
    <section className="hero-bg pattern relative overflow-hidden">
      <div className="absolute -top-24 start-1/3 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 md:grid-cols-2 md:py-14 lg:grid-cols-[1fr_1.1fr]">
        {/* عکس اصلی بنر */}
        <div className="order-1 md:order-2">
          <div className="relative mx-auto w-full max-w-[600px]">
            <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-gold-200 via-gold-500 to-gold-700 opacity-90 blur-[2px]" />
            <div className="shine relative aspect-square overflow-hidden rounded-[1.7rem] border-4 border-gold-300 bg-navy-800 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
              {banner ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={banner} alt={title} className="h-full w-full object-cover" fetchPriority="high" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 p-8 text-center">
                  <div className="floaty">
                    <CrownMark size={150} />
                  </div>
                  <div className="gold-text text-5xl font-black">فروشگاه عظیمی</div>
                  <div className="text-white/70">{t("tagline")}</div>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/5 bg-gradient-to-t from-navy-950/30 to-transparent" />
            </div>
            <div className="absolute -bottom-4 start-4 rounded-2xl bg-white px-4 py-2 text-sm font-bold text-navy-900 shadow-xl ring-2 ring-gold-400">
              📦 {t("f_ship")}
            </div>
          </div>
        </div>

        <div className="order-2 text-center md:order-1 md:text-start">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-white/5 px-4 py-1.5 text-sm text-gold-200">
            👑 {t("tagline")}
          </span>
          <h1 className="mt-4 text-4xl font-black leading-tight text-white sm:text-5xl lg:text-6xl">
            <span className="block text-2xl font-bold text-white/90 sm:text-3xl">{lang === "en" ? "Welcome to" : "به"}</span>
            <span className="gold-text drop-shadow-[0_4px_20px_rgba(230,185,44,0.35)]">{title}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-white/75 md:mx-0 md:text-lg">{settings.bannerText}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
            <Link href="/shop" className="btn-gold rounded-full px-7 py-3 text-base">
              {t("hero_cta")}
            </Link>
            <Link href="/shop?sale=1" className="rounded-full border-2 border-gold-400 px-7 py-3 text-base font-bold text-gold-200 transition hover:bg-gold-400/10">
              🔥 {t("hero_cta2")}
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2 md:justify-start">
            {[t("f_quality"), t("f_price"), t("f_easy")].map((f) => (
              <span key={f} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm text-white/90 ring-1 ring-white/15">
                ✔ {f}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="h-1.5 bg-gradient-to-r from-gold-700 via-gold-200 to-gold-700" />
    </section>
  );
}

export default function HomePage() {
  const { t, lang, settings } = useStore();
  const [cats, setCats] = useState<Category[]>([]);
  const [sale, setSale] = useState<Product[] | null>(null);
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [latest, setLatest] = useState<Product[] | null>(null);

  useEffect(() => {
    api<Category[]>("/categories").then((r) => setCats(Array.isArray(r.data) ? r.data : []));
    api<Product[]>("/products?sale=1&limit=8&sort=discount").then((r) => setSale(Array.isArray(r.data) ? r.data : []));
    api<Product[]>("/products?featured=1&limit=8").then((r) => setFeatured(Array.isArray(r.data) ? r.data : []));
    api<Product[]>("/products?limit=8").then((r) => setLatest(Array.isArray(r.data) ? r.data : []));
  }, []);

  const phone = settings.whatsapp || "09908561971";

  return (
    <>
      <Hero />

      <section className="mx-auto max-w-7xl px-4 pt-10">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["💎", t("f_quality")],
            ["🏷️", t("f_price")],
            ["📱", t("f_easy")],
            ["🚚", t("f_ship")],
          ].map(([i, l]) => (
            <div key={l} className="card flex items-center gap-3 p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-gold-100 to-gold-200 text-2xl">{i}</span>
              <span className="font-bold text-navy-800">{l}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-10">
        <SectionHead title={t("categories")} href="/shop" />
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
          {cats.map((c) => (
            <Link
              key={c.id}
              href={`/shop?category=${c.id}`}
              className="card group flex w-32 shrink-0 flex-col items-center gap-2 p-4 text-center transition hover:-translate-y-1 hover:border-gold-400 sm:w-40"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-navy-700 to-navy-900 text-3xl shadow-lg ring-2 ring-gold-300 transition group-hover:scale-110">
                {c.icon}
              </span>
              <span className="text-sm font-bold text-navy-800">{loc(c, "name", lang)}</span>
            </Link>
          ))}
        </div>
      </section>

      {(sale === null || sale.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pt-10">
          <SectionHead title={`🔥 ${t("special_offers")}`} href="/shop?sale=1" />
          <ProductGrid products={sale} />
        </section>
      )}

      {(featured === null || featured.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pt-10">
          <SectionHead title={`⭐ ${t("featured")}`} href="/shop" />
          <ProductGrid products={featured} />
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pt-10">
        <SectionHead title={`✨ ${t("newest_products")}`} href="/shop" />
        <ProductGrid products={latest} />
      </section>

      <section className="mx-auto mt-12 max-w-7xl px-4">
        <div className="hero-bg relative overflow-hidden rounded-3xl p-8 text-center text-white ring-2 ring-gold-400/60 sm:p-12">
          <h2 className="gold-text text-2xl font-black sm:text-4xl">{t("call_us")}</h2>
          <p className="mt-3 text-white/75">📍 {settings.address}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-7 py-3 font-bold text-white shadow-lg hover:brightness-110">
              💬 {t("whatsapp")}
            </a>
            <a href={telLink(phone)} className="btn-gold rounded-full px-7 py-3">
              📞 {t("call")}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
