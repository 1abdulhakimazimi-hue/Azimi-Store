"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/ProductGrid";
import { useStore } from "@/components/Providers";
import { api, type Category, type Product } from "@/lib/api";
import { loc } from "@/lib/i18n";

function SectionHead({ title, href }: { title: string; href: string }) {
  const { t } = useStore();
  return (
    <div className="mb-5 flex items-center justify-between border-b border-gold-100 pb-3">
      <h2 className="text-lg font-black text-navy-900 sm:text-2xl">{title}</h2>
      <Link href={href} className="text-sm font-bold text-[#a97c10] hover:text-[#bd4600]">{t("view_all")} ←</Link>
    </div>
  );
}

function HomeHero({ cats }: { cats: Category[] }) {
  const { t, settings, lang } = useStore();
  const banner = settings.bannerImage;
  return (
    <section className="mx-auto max-w-7xl px-3 pt-4 sm:px-4 sm:pt-6">
      <div className="grid gap-3 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="hidden rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:block">
          <h2 className="mb-3 text-base font-black text-navy-900">دسته‌بندی کالاها</h2>
          <div className="space-y-1">
            {cats.slice(0, 8).map((item) => (
              <Link key={item.id} href={`/shop?category=${item.id}`} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-navy-700 transition hover:bg-gold-50 hover:text-navy-950">
                <span className="flex min-w-0 items-center gap-2"><span className="text-lg">{item.icon}</span><span className="truncate">{loc(item, "name", lang)}</span></span><span className="text-navy-300">‹</span>
              </Link>
            ))}
            {!cats.length && <p className="px-3 py-5 text-xs leading-6 text-navy-400">دسته‌بندی‌ها در حال بارگذاری هستند.</p>}
          </div>
          <Link href="/shop" className="mt-3 block rounded-lg bg-gold-50 px-3 py-2 text-center text-sm font-bold text-[#a97c10]">دیدن تمام دسته‌بندی‌ها</Link>
        </aside>

        <div className="relative min-h-[280px] overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 via-navy-800 to-navy-600 text-white shadow-sm sm:min-h-[350px]">
          {banner ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={banner} alt={settings.bannerTitle || t("brand")} className="absolute inset-0 h-full w-full object-cover opacity-35" />
          ) : null}
          <div className="absolute -end-16 -top-20 h-72 w-72 rounded-full border-[35px] border-white/10" />
          <div className="absolute -bottom-28 start-1/3 h-72 w-72 rounded-full bg-yellow-300/20 blur-3xl" />
          <div className="relative z-10 flex min-h-[280px] flex-col justify-center p-6 sm:min-h-[350px] sm:p-10 lg:max-w-[72%]">
            <span className="mb-3 inline-flex w-fit rounded-full border border-white/40 bg-white/15 px-3 py-1 text-xs font-bold">فروشگاه آنلاین AZIMI STORE</span>
            <h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-5xl">{settings.bannerTitle || "هرآنچه نیاز دارید، یک‌جا پیدا کنید"}</h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/90 sm:text-base">{settings.bannerText || "محصولات متنوع را جست‌وجو کنید، قیمت‌ها را مقایسه کنید و آسان سفارش دهید."}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/shop" className="rounded-full bg-white px-6 py-3 text-sm font-black text-[#0b1b43] shadow-lg transition hover:-translate-y-0.5">همین حالا خرید کنید</Link>
              <Link href="/shop?sale=1" className="rounded-full border border-white/80 bg-white/10 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/20">مشاهده تخفیف‌ها</Link>
            </div>
          </div>
          <div className="absolute bottom-4 end-5 hidden rounded-xl border border-white/30 bg-black/10 px-4 py-2 text-xs font-bold backdrop-blur-sm sm:block">خرید آسان • انتخاب هوشمند • پشتیبانی سریع</div>
        </div>
      </div>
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

  return (
    <div className="min-h-screen bg-navy-50/40 pb-8">
      <HomeHero cats={cats} />

      <section className="mx-auto max-w-7xl px-3 pt-5 sm:px-4 sm:pt-7">
        <div className="flex flex-col items-center justify-between gap-4 overflow-hidden rounded-2xl border border-gold-200 bg-gradient-to-l from-[#111b35] via-[#172b50] to-[#263d68] p-5 text-center text-white shadow-md sm:flex-row sm:px-8 sm:py-6 sm:text-right">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-4xl">📱</div>
            <div>
              <p className="text-xs font-bold text-gold-300">نسخه اندروید فروشگاه</p>
              <h2 className="mt-1 text-xl font-black sm:text-2xl">اپلیکیشن AZIMI STORE</h2>
              <p className="mt-1 text-sm text-white/75">فروشگاه را همیشه در موبایل خود داشته باشید • نسخه ۱.۷.۰</p>
            </div>
          </div>
          <a href="https://github.com/1abdulhakimazimi-hue/Azimi-Store/releases/download/v1.7.0/app-release.apk" download className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#f59e0b] px-7 py-3.5 text-sm font-black text-[#172033] shadow-lg transition hover:-translate-y-0.5 hover:bg-amber-300 sm:w-auto">
            ⬇️ دانلود اپلیکیشن اندروید
          </a>
        </div>
        <p className="mt-2 text-center text-[11px] leading-5 text-gray-500">پس از دانلود، فایل APK را باز کنید. ممکن است اندروید اجازه نصب از این منبع را از شما بخواهد.</p>
      </section>

      <section className="mx-auto max-w-7xl px-3 pt-5 sm:px-4 sm:pt-7">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["🚚","ارسال و تحویل سفارش"],["🛡️","خرید مطمئن"],["💬","پشتیبانی مشتریان"],["💳","پرداخت آسان"]].map(([icon,label]) => (
            <div key={label} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:gap-3 sm:p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-50 text-xl">{icon}</span>
              <span className="text-xs font-bold text-gray-700 sm:text-sm">{label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-3 pt-8 sm:px-4">
        <SectionHead title="دسته‌بندی‌های پرطرفدار" href="/shop" />
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-8">
          {cats.slice(0, 8).map((c) => (
            <Link key={c.id} href={`/shop?category=${c.id}`} className="group flex min-w-0 flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-2.5 text-center shadow-sm transition hover:-translate-y-1 hover:border-gold-300 sm:p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-50 text-2xl transition group-hover:bg-gold-100 sm:h-14 sm:w-14">{c.icon}</span>
              <span className="line-clamp-2 text-[10px] font-bold leading-5 text-gray-700 sm:text-xs">{loc(c, "name", lang)}</span>
            </Link>
          ))}
        </div>
      </section>

      {(sale === null || sale.length > 0) && (
        <section className="mx-auto max-w-7xl px-3 pt-8 sm:px-4">
          <div className="mb-4 rounded-xl bg-gradient-to-l from-[#0b1b43] to-[#1d3873] px-4 py-3 text-white">
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-xs font-bold text-white/80">فرصت‌های ویژه خرید</p><h2 className="mt-1 text-lg font-black sm:text-xl">🔥 {t("special_offers")}</h2></div>
              <Link href="/shop?sale=1" className="rounded-full bg-white px-4 py-2 text-xs font-black text-[#0b1b43]">همه تخفیف‌ها</Link>
            </div>
          </div>
          <ProductGrid products={sale} />
        </section>
      )}

      {(featured === null || featured.length > 0) && (
        <section className="mx-auto max-w-7xl px-3 pt-8 sm:px-4">
          <SectionHead title={`⭐ ${t("featured")}`} href="/shop" />
          <ProductGrid products={featured} />
        </section>
      )}

      <section className="mx-auto max-w-7xl px-3 pt-8 sm:px-4">
        <SectionHead title={`✨ ${t("newest_products")}`} href="/shop" />
        <ProductGrid products={latest} />
      </section>

      <section className="mx-auto mt-10 max-w-7xl px-3 sm:px-4">
        <div className="rounded-2xl border border-gold-100 bg-white p-6 text-center shadow-sm sm:p-9">
          <h2 className="text-2xl font-black text-navy-900">{t("call_us")}</h2>
          <p className="mt-2 text-sm text-gray-500">📍 {settings.address}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <a href={`https://wa.me/${(settings.whatsapp || "09908561971").replace(/[^0-9]/g, "")}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#20b866] px-6 py-3 font-bold text-white">💬 واتساپ</a>
            <a href={`tel:${settings.phone || settings.whatsapp || "09908561971"}`} className="rounded-full bg-[#a97c10] px-6 py-3 font-bold text-white">📞 تماس با ما</a>
          </div>
        </div>
      </section>
    </div>
  );
}
