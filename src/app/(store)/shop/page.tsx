"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProductGrid } from "@/components/ProductGrid";
import { useStore } from "@/components/Providers";
import { PageTitle } from "@/components/ui";
import { api, type Category, type Product } from "@/lib/api";
import { loc } from "@/lib/i18n";

function Shop() {
  const { t, lang } = useStore();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = sp.get("q") ?? "";
  const category = sp.get("category") ?? "";
  const sale = sp.get("sale") === "1";
  const sort = sp.get("sort") ?? "new";
  const [cats, setCats] = useState<Category[]>([]);
  const [list, setList] = useState<Product[] | null>(null);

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
    api<Product[]>(`/products?${p}`).then((r) => setList(Array.isArray(r.data) ? r.data : []));
  }, [q, category, sale, sort]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`${pathname}?${p}`);
  };

  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${active ? "bg-navy-900 text-gold-300 shadow-md" : "bg-white text-navy-700 ring-1 ring-navy-100 hover:ring-gold-400"}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageTitle sub={q ? `«${q}»` : undefined}>{sale ? `🔥 ${t("special_offers")}` : t("shop")}</PageTitle>

      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button className={chip(!category)} onClick={() => set("category", "")}>
          {t("all")}
        </button>
        {cats.map((c) => (
          <button key={c.id} className={chip(category === String(c.id))} onClick={() => set("category", String(c.id))}>
            {c.icon} {loc(c, "name", lang)}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200">
          <input type="checkbox" checked={sale} onChange={(e) => set("sale", e.target.checked ? "1" : "")} className="accent-red-600" />
          🔥 {t("offers")}
        </label>
        <select value={sort} onChange={(e) => set("sort", e.target.value)} className="field !w-auto !rounded-full !py-2 text-sm" aria-label={t("sort")}>
          <option value="new">{t("newest")}</option>
          <option value="price-asc">{t("cheapest")}</option>
          <option value="price-desc">{t("priciest")}</option>
          <option value="discount">{t("biggest_discount")}</option>
        </select>
        {q && (
          <button onClick={() => set("q", "")} className="rounded-full bg-gold-100 px-4 py-2 text-sm font-semibold text-gold-700">
            ✕ {q}
          </button>
        )}
      </div>

      <ProductGrid products={list} />
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={null}>
      <Shop />
    </Suspense>
  );
}
