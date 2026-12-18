"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProductGrid } from "@/components/ProductGrid";
import { useStore } from "@/components/Providers";
import { api, type Category, type Product } from "@/lib/api";
import { loc } from "@/lib/i18n";

function Shop() {
  const { t, lang, n } = useStore();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = sp.get("q") ?? "";
  const category = sp.get("category") ?? "";
  const sale = sp.get("sale") === "1";
  const sort = sp.get("sort") ?? "new";
  const [cats, setCats] = useState<Category[]>([]);
  const [list, setList] = useState<Product[] | null>(null);
  const [searchText, setSearchText] = useState(q);

  useEffect(() => { setSearchText(q); }, [q]);

  useEffect(() => {
    api<Category[]>("/categories").then((r) => setCats(Array.isArray(r.data) ? r.data : []));
  }, []);

  useEffect(() => {
    setList(null);
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (sale) p.set("sale", "1");
    p.set("sort", sort);
    p.set("limit", "100");
    api<Product[]>("/products?" + p).then((r) => setList(Array.isArray(r.data) ? r.data : []));
  }, [q, category, sale, sort]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(pathname + "?" + p);
  };

  const clearFilters = () => {
    setSearchText("");
    router.replace("/shop");
  };

  const chip = (active: boolean) =>
    "shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition-all duration-200 " +
    (active ? "bg-navy-900 text-gold-200 shadow-lg ring-2 ring-gold-400" : "bg-white text-navy-700 ring-1 ring-navy-100 hover:-translate-y-0.5 hover:ring-gold-400");

  return (
    <div className="min-h-[65vh] pb-10">
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 text-white">
        <div className="pointer-events-none absolute -end-24 -top-32 h-80 w-80 rounded-full bg-gold-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -start-20 bottom-[-8rem] h-72 w-72 rounded-full bg-blue-400/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:py-14">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-300/40 bg-white/10 px-4 py-1.5 text-xs font-bold tracking-wide text-gold-200">
              👑 AZIMI STORE · انتخاب باکیفیت
            </span>
            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">
              {sale ? "🔥 " + t("special_offers") : t("shop")}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
              از میان محصولات متنوع فروشگاه عظیمی، محصول دلخواهت را آسان پیدا کن و با اطمینان سفارش بده.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                set("q", searchText.trim());
              }}
              className="mt-6 flex max-w-2xl overflow-hidden rounded-2xl bg-white p-1.5 shadow-2xl ring-1 ring-white/30"
            >
              <span className="flex items-center px-3 text-xl text-navy-400">⌕</span>
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t("search")}
                className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm text-navy-900 outline-none placeholder:text-navy-300"
                aria-label={t("search")}
              />
              <button type="submit" className="btn-gold rounded-xl px-5 py-2.5 text-sm font-extrabold">جست‌وجو</button>
            </form>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-white/80">
              <span className="rounded-full bg-white/10 px-3 py-1.5">✓ خرید آسان</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">✓ انتخاب متنوع</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">✓ پشتیبانی مشتری</span>
            </div>
          </div>
        </div>
        <div className="h-1 bg-gradient-to-r from-gold-700 via-gold-200 to-gold-700" />
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-7 sm:pt-9">
        <section className="rounded-3xl border border-navy-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-navy-900">دسته‌بندی محصولات</h2>
              <p className="mt-1 text-xs text-navy-400">برای دیدن محصولات، دستهٔ دلخواهت را انتخاب کن.</p>
            </div>
            <span className="hidden rounded-full bg-gold-50 px-3 py-1 text-xs font-bold text-gold-700 sm:inline-flex">فروشگاه عظیمی</span>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <button className={chip(!category)} onClick={() => set("category", "")}>{t("all")}</button>
            {cats.map((c) => (
              <button key={c.id} className={chip(category === String(c.id))} onClick={() => set("category", String(c.id))}>
                {c.icon} {loc(c, "name", lang)}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <label className={"flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition " + (sale ? "bg-red-600 text-white shadow-md" : "bg-red-50 text-red-700 ring-1 ring-red-100")}>
              <input type="checkbox" checked={sale} onChange={(e) => set("sale", e.target.checked ? "1" : "")} className="accent-red-600" />
              🔥 {t("offers")}
            </label>
            <span className="rounded-full bg-navy-50 px-4 py-2 text-sm font-semibold text-navy-700">
              {list === null ? "در حال بارگذاری..." : n(list.length) + " محصول پیدا شد"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="shop-sort" className="whitespace-nowrap text-sm font-semibold text-navy-600">{t("sort")}:</label>
            <select id="shop-sort" value={sort} onChange={(e) => set("sort", e.target.value)} className="field !w-full !rounded-xl !py-2.5 text-sm sm:!w-auto">
              <option value="new">{t("newest")}</option>
              <option value="price-asc">{t("cheapest")}</option>
              <option value="price-desc">{t("priciest")}</option>
              <option value="discount">{t("biggest_discount")}</option>
            </select>
          </div>
        </section>

        {(q || category || sale) && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-800">
            <span className="min-w-0 truncate font-semibold">فیلترهای فعال: {q ? "«" + q + "» " : ""}{sale ? "تخفیف‌دار " : ""}{category ? "دسته‌بندی انتخاب‌شده" : ""}</span>
            <button onClick={clearFilters} className="shrink-0 rounded-full bg-white px-3 py-1.5 font-bold shadow-sm hover:bg-gold-100">پاک‌کردن</button>
          </div>
        )}

        <div className="mb-4 mt-7 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-black text-navy-900 sm:text-2xl">{sale ? t("special_offers") : "همه محصولات"}</h2>
            <span className="mt-2 block h-1 w-16 rounded-full bg-gradient-to-r from-gold-300 to-gold-600" />
          </div>
          <span className="text-xs font-semibold text-navy-400">AZIMI STORE</span>
        </div>
        <ProductGrid products={list} />
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-center text-navy-500">در حال آماده‌سازی فروشگاه...</div>}>
      <Shop />
    </Suspense>
  );
}
