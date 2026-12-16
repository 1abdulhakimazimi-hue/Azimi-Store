"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/ProductGrid";
import { useStore } from "@/components/Providers";
import { PageTitle } from "@/components/ui";
import { api, type Product } from "@/lib/api";

export default function WishlistPage() {
  const { t, customer, authLoaded, wishIds } = useStore();
  const [list, setList] = useState<Product[] | null>(null);

  useEffect(() => {
    if (!customer) return;
    api<{ products: Product[] }>("/wishlist").then((r) => setList(r.data.products ?? []));
  }, [customer]);

  if (!authLoaded) return null;
  if (!customer) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="text-6xl">❤️</div>
        <p className="mt-3 text-navy-600">{t("login_required")}</p>
        <Link href="/account" className="btn-gold mt-5 inline-block rounded-full px-8 py-3">{t("login")}</Link>
      </div>
    );
  }
  const shown = list ? list.filter((p) => wishIds.includes(p.id)) : null;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageTitle>❤️ {t("wishlist")}</PageTitle>
      {shown && shown.length === 0 ? <div className="card p-10 text-center text-navy-400">💔 {t("wishlist_empty")}</div> : <ProductGrid products={shown} />}
    </div>
  );
}
