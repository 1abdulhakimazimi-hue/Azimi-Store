"use client";

import Link from "next/link";
import type { Product } from "@/lib/api";
import { loc } from "@/lib/i18n";
import { useStore } from "./Providers";
import { Img, PriceBlock, Stars } from "./ui";

export default function ProductCard({ p }: { p: Product }) {
  const { lang, t, n, addToCart, wishIds, toggleWish } = useStore();
  const wished = wishIds.includes(p.id);
  const name = loc(p, "name", lang);
  const soldOut = p.stock <= 0;
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative">
        <Link href={`/product/${p.id}`} className="block overflow-hidden">
          <Img src={p.images[0]} alt={name} className="aspect-square w-full transition duration-500 group-hover:scale-105" />
        </Link>
        {p.discountPercent > 0 && (
          <span className="absolute top-2 start-2 rounded-full bg-red-600 px-2.5 py-1 text-xs font-extrabold text-white shadow-lg">
            {n(p.discountPercent)}٪ {t("off")}
          </span>
        )}
        <button
          onClick={() => toggleWish(p.id)}
          aria-label={t("wishlist")}
          className="absolute top-2 end-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-xl shadow-md transition hover:scale-110"
        >
          <span className={wished ? "text-red-500" : "text-navy-300"}>{wished ? "♥" : "♡"}</span>
        </button>
        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-navy-950/55 text-lg font-bold text-white">{t("out_of_stock")}</div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <Link href={`/product/${p.id}`} className="line-clamp-2 min-h-[2.8rem] font-bold leading-snug text-navy-900 hover:text-gold-600">
          {name}
        </Link>
        <div className="flex items-center gap-1.5 text-xs text-navy-400">
          <Stars value={p.ratingAvg} />
          <span>({n(p.ratingCount)})</span>
        </div>
        <div className="mt-auto pt-1">
          <PriceBlock price={p.price} salePrice={p.salePrice} percent={p.discountPercent} />
        </div>
        <button
          disabled={soldOut}
          onClick={() => addToCart(p.id)}
          className="btn-gold mt-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
        >
          🛒 {soldOut ? t("out_of_stock") : t("add_to_cart")}
        </button>
      </div>
    </div>
  );
}
