"use client";

import type { Product } from "@/lib/api";
import ProductCard from "./ProductCard";
import { useStore } from "./Providers";

const gridClass = "grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10";

export function ProductGrid({ products, loading }: { products: Product[] | null; loading?: boolean }) {
  const { t } = useStore();
  if (loading || products === null) {
    return (
      <div className={gridClass}>
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="card h-56 animate-pulse bg-navy-50 sm:h-64" />
        ))}
      </div>
    );
  }
  if (!products.length) {
    return <div className="card p-10 text-center text-navy-400">🔍 {t("no_products")}</div>;
  }
  return (
    <div className={gridClass}>
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
