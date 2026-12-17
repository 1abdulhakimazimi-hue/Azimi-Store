"use client";

import type { Product } from "@/lib/api";
import ProductCard from "./ProductCard";
import { useStore } from "./Providers";

export function ProductGrid({ products, loading }: { products: Product[] | null; loading?: boolean }) {
  const { t } = useStore();
  if (loading || products === null) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card h-72 animate-pulse bg-navy-50" />
        ))}
      </div>
    );
  }
  if (!products.length) {
    return <div className="card p-10 text-center text-navy-400">🔍 {t("no_products")}</div>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
