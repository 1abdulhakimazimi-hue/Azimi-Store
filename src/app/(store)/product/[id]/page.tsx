"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ProductGrid } from "@/components/ProductGrid";
import { useStore } from "@/components/Providers";
import { Img, PriceBlock, RatingInput, Stars, telLink, whatsappLink } from "@/components/ui";
import { api, type Product } from "@/lib/api";
import { fmtDate, loc } from "@/lib/i18n";

type Review = { id: number; name: string; rating: number; comment: string; createdAt: string };
type Detail = { product: Product; reviews: Review[]; related: Product[] };

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, lang, n, addToCart, wishIds, toggleWish, customer, toast, err, settings } = useStore();
  const [d, setD] = useState<Detail | null>(null);
  const [missing, setMissing] = useState(false);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<Detail>(`/products/${id}`);
    if (!r.ok) setMissing(true);
    else setD(r.data);
  }, [id]);

  useEffect(() => {
    setImg(0);
    load();
  }, [load]);

  if (missing) return <div className="mx-auto max-w-3xl p-16 text-center text-navy-400">😕 {t("e_NOT_FOUND")}</div>;
  if (!d) return <div className="mx-auto max-w-7xl p-8"><div className="card h-96 animate-pulse bg-navy-50" /></div>;

  const p = d.product;
  const name = loc(p, "name", lang);
  const desc = loc(p, "description", lang);
  const wished = wishIds.includes(p.id);
  const soldOut = p.stock <= 0;
  const phone = settings.whatsapp || "09908561971";

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await api(`/products/${p.id}/reviews`, { body: { rating, comment } });
    setBusy(false);
    if (!r.ok) return toast(err(r.error));
    toast(t("review_saved"));
    setComment("");
    setRating(0);
    load();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="card relative overflow-hidden">
            <Img src={p.images[img]} alt={name} className="aspect-square w-full" />
            {p.discountPercent > 0 && (
              <span className="absolute top-3 start-3 rounded-full bg-red-600 px-3.5 py-1.5 text-sm font-extrabold text-white shadow-lg">
                {n(p.discountPercent)}٪ {t("off")}
              </span>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {p.images.map((src, i) => (
                <button key={src + i} onClick={() => setImg(i)} className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${i === img ? "border-gold-500" : "border-transparent opacity-70"}`}>
                  <Img src={src} alt="" className="h-full w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl font-extrabold leading-snug text-navy-900 sm:text-3xl">{name}</h1>
            <button onClick={() => toggleWish(p.id)} aria-label={t("wishlist")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-50 text-2xl">
              <span className={wished ? "text-red-500" : "text-navy-300"}>{wished ? "♥" : "♡"}</span>
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm text-navy-500">
            <Stars value={p.ratingAvg} size={18} />
            <span>
              {n(p.ratingAvg)} ({n(p.ratingCount)})
            </span>
          </div>

          <div className="mt-5 rounded-2xl bg-gradient-to-br from-gold-50 to-white p-4 ring-1 ring-gold-200">
            <PriceBlock price={p.price} salePrice={p.salePrice} percent={p.discountPercent} big />
          </div>

          <p className="mt-4 text-sm font-semibold">
            {soldOut ? <span className="text-red-600">✖ {t("out_of_stock")}</span> : <span className="text-emerald-600">✔ {t("in_stock")}{p.stock <= 5 ? ` — ${n(p.stock)} ${t("left")}` : ""}</span>}
          </p>

          {desc && (
            <div className="mt-4">
              <h2 className="mb-1 font-bold text-navy-800">{t("description")}</h2>
              <p className="whitespace-pre-line leading-8 text-navy-600">{desc}</p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center overflow-hidden rounded-xl border border-navy-100">
              <button className="h-11 w-11 text-xl hover:bg-navy-50" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="w-10 text-center font-bold">{n(qty)}</span>
              <button className="h-11 w-11 text-xl hover:bg-navy-50" onClick={() => setQty((q) => Math.min(Math.max(p.stock, 1), q + 1))}>+</button>
            </div>
            <button disabled={soldOut} onClick={() => addToCart(p.id, qty)} className="btn-gold flex-1 rounded-xl px-6 py-3 text-base">
              🛒 {t("add_to_cart")}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <a href={whatsappLink(phone, `${t("brand")}: ${name}`)} target="_blank" rel="noreferrer" className="rounded-xl bg-[#25D366] py-2.5 text-center font-bold text-white">
              💬 {t("whatsapp")}
            </a>
            <a href={telLink(phone)} className="btn-navy rounded-xl py-2.5 text-center">
              📞 {t("call")}
            </a>
          </div>
        </div>
      </div>

      <section className="mt-12 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="card h-fit p-5">
          <h2 className="mb-3 text-lg font-extrabold text-navy-900">{t("write_review")}</h2>
          {customer ? (
            <form onSubmit={submitReview} className="space-y-3">
              <div>
                <div className="mb-1 text-sm text-navy-500">{t("your_rating")}</div>
                <RatingInput value={rating} onChange={setRating} />
              </div>
              <textarea className="field min-h-24" placeholder={t("comment")} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
              <button disabled={busy || !rating} className="btn-gold rounded-xl px-6 py-2.5">{t("submit")}</button>
            </form>
          ) : (
            <Link href="/account" className="btn-navy inline-block rounded-xl px-5 py-2.5">
              👤 {t("login_to_review")}
            </Link>
          )}
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold text-navy-900">⭐ {t("reviews")} ({n(d.reviews.length)})</h2>
          {!d.reviews.length && <p className="text-navy-400">{t("no_reviews")}</p>}
          <div className="space-y-4">
            {d.reviews.map((r) => (
              <div key={r.id} className="border-b border-navy-50 pb-3 last:border-0">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-800">{r.name}</span>
                  <Stars value={r.rating} />
                </div>
                {r.comment && <p className="mt-1 text-sm leading-7 text-navy-600">{r.comment}</p>}
                <div className="mt-1 text-xs text-navy-300">{fmtDate(r.createdAt, lang)}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {d.related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-extrabold text-navy-900">{t("related")}</h2>
          <ProductGrid products={d.related} />
        </section>
      )}
    </div>
  );
}
