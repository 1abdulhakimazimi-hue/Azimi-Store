"use client";

import type { Product } from "@/lib/api";
import ProductCard from "./ProductCard";
import { useStore } from "./Providers";

const rowClass = "flex w-full min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-3 snap-x snap-proximity [scrollbar-width:thin]";
const itemClass = "w-[150px] min-w-[150px] shrink-0 snap-start sm:w-[calc((100%-32px)/5)] sm:min-w-[140px] lg:w-[calc((100%-72px)/10)] lg:min-w-[105px]";

export function ProductGrid({ products, loading }: { products: Product[] | null; loading?: boolean }) {
  const { t } = useStore();
  if (loading || products === null) {
    return (
      <div className={rowClass} dir="ltr">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className={`${itemClass} card h-56 animate-pulse bg-navy-50 sm:h-64`} />
        ))}
      </div>
    );
  }
  if (!products.length) {
    return <div className="card p-10 text-center text-navy-400">🔍 {t("no_products")}</div>;
  }
  return (
    <div className={rowClass} dir="ltr" aria-label="محصولات در یک ردیف افقی">
      {products.map((p) => (
        <div key={p.id} className={itemClass} dir="rtl">
          <ProductCard p={p} />
        </div>
      ))}
    </div>
  );
}
