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
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-navy-100/90 bg-white shadow-[0_8px_28px_-20px_rgba(11,27,67,.55)] transition duration-300 hover:-translate-y-1 hover:border-gold-300 hover:shadow-[0_18px_38px_-18px_rgba(11,27,67,.28)] sm:rounded-3xl">
      <div className="relative isolate overflow-hidden bg-gradient-to-br from-navy-50 via-white to-gold-50">
        <Link href={"/product/" + p.id} className="block overflow-hidden">
          <Img
            src={p.images[0]}
            alt={name}
            className="aspect-square w-full object-contain p-2 transition duration-500 group-hover:scale-[1.06] sm:p-3"
          />
        </Link>

        {p.discountPercent > 0 && (
          <span className="absolute start-2 top-2 rounded-full bg-gradient-to-r from-red-600 to-rose-500 px-2.5 py-1 text-[11px] font-black text-white shadow-lg sm:start-3 sm:top-3 sm:text-xs">
            {n(p.discountPercent)}٪ {t("off")}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWish(p.id)}
          aria-label={t("wishlist")}
          aria-pressed={wished}
          className="absolute end-2 top-2 flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/95 text-xl shadow-lg backdrop-blur transition hover:scale-110 sm:end-3 sm:top-3"
        >
          <span className={wished ? "text-red-500" : "text-navy-400"}>{wished ? "♥" : "♡"}</span>
        </button>

        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-navy-950/65 px-2 text-center text-sm font-extrabold text-white backdrop-blur-[2px] sm:text-base">
            {t("out_of_stock")}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:gap-2.5 sm:p-4">
        <Link
          href={"/product/" + p.id}
          className="line-clamp-2 min-h-[2.7rem] text-sm font-extrabold leading-6 text-navy-900 transition-colors hover:text-gold-700 sm:min-h-[3rem] sm:text-base"
        >
          {name}
        </Link>

        <div className="flex min-h-5 items-center gap-1.5">
          <Stars value={p.ratingAvg} />
          <span className="text-[11px] font-semibold text-navy-400">({n(p.ratingCount)})</span>
        </div>

        <div className="mt-auto rounded-xl bg-navy-50/70 px-2.5 py-2 sm:px-3">
          <PriceBlock price={p.price} salePrice={p.salePrice} percent={p.discountPercent} />
        </div>

        <button
          type="button"
          disabled={soldOut}
          onClick={() => addToCart(p.id)}
          className="btn-gold mt-0.5 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold shadow-md transition hover:shadow-lg sm:py-3 sm:text-sm"
        >
          <span aria-hidden="true">🛒</span>
          {soldOut ? t("out_of_stock") : t("add_to_cart")}
        </button>
      </div>
    </article>
  );
}
