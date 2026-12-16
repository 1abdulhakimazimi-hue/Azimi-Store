"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/components/Providers";
import { Img, PageTitle, whatsappLink } from "@/components/ui";
import { api, type OrderItem, type Product } from "@/lib/api";
import { loc } from "@/lib/i18n";

type Quote = {
  lines: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  couponError: string | null;
  pointsUsed: number;
  pointsBalance: number;
  pointsEarned: number;
  total: number;
  problems: { id: number; name: string; stock: number }[];
};

type Done = { code: string; total: number; pointsEarned: number; summary: string };

export default function CartPage() {
  const { t, lang, n, price, cart, setQty, removeFromCart, clearCart, customer, toast, err, settings } = useStore();
  const [products, setProducts] = useState<Record<number, Product>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [usePoints, setUsePoints] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", address: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const key = cart.map((l) => `${l.id}x${l.qty}`).join(",");

  useEffect(() => {
    if (customer) setForm((f) => ({ ...f, name: f.name || customer.name, phone: f.phone || customer.phone }));
  }, [customer]);

  useEffect(() => {
    if (!cart.length) {
      setQuote(null);
      return;
    }
    const ids = cart.map((l) => l.id).join(",");
    api<Product[]>(`/products?ids=${ids}`).then((r) => {
      if (Array.isArray(r.data)) setProducts(Object.fromEntries(r.data.map((p) => [p.id, p])));
    });
    const h = setTimeout(async () => {
      const r = await api<Quote>("/orders/quote", { body: { items: cart, couponCode: coupon, usePoints } });
      if (r.ok) setQuote(r.data);
    }, 200);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, coupon, usePoints, customer?.id]);

  if (done) {
    const phone = settings.whatsapp || "09908561971";
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="card p-8 text-center">
          <div className="text-6xl">🎉</div>
          <h1 className="mt-3 text-2xl font-extrabold text-navy-900">{t("order_success")}</h1>
          <p className="mt-5 text-sm text-navy-500">{t("order_code")}</p>
          <div className="mx-auto mt-1 inline-block rounded-2xl bg-navy-900 px-8 py-3 text-3xl font-black tracking-widest text-gold-300" dir="ltr">
            {done.code}
          </div>
          <div>
            <button
              className="mt-3 text-sm font-semibold text-gold-600"
              onClick={() => {
                navigator.clipboard?.writeText(done.code);
                toast(t("copied"));
              }}
            >
              📋 {t("copy")}
            </button>
          </div>
          <p className="mt-3 text-sm text-navy-500">{t("keep_code")}</p>
          <p className="mt-4 text-lg font-bold">{t("total")}: {price(done.total)}</p>
          {done.pointsEarned > 0 && <p className="mt-1 text-sm text-emerald-600">🎁 {t("earned_points")}: {n(done.pointsEarned)}</p>}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href={`/track?code=${done.code}`} className="btn-gold rounded-xl px-6 py-3">📦 {t("track")}</Link>
            <a href={whatsappLink(phone, done.summary)} target="_blank" rel="noreferrer" className="rounded-xl bg-[#25D366] px-6 py-3 font-bold text-white">
              💬 {t("send_whatsapp")}
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!cart.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="text-7xl">🛒</div>
        <h1 className="mt-4 text-xl font-bold text-navy-700">{t("cart_empty")}</h1>
        <Link href="/shop" className="btn-gold mt-6 inline-block rounded-full px-8 py-3">{t("continue_shopping")}</Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await api<{ code: string; total: number; pointsEarned: number; problems?: { name: string; stock: number }[] }>("/orders", {
      body: { ...form, items: cart, couponCode: coupon, usePoints },
    });
    setBusy(false);
    if (!r.ok) {
      if (r.error === "STOCK" && r.data.problems?.length) toast(`${err("STOCK")}: ${r.data.problems.map((p) => p.name).join("، ")}`);
      else toast(err(r.error));
      return;
    }
    const summary = [
      `${t("brand")} — ${t("order_code")}: ${r.data.code}`,
      ...(quote?.lines ?? []).map((l) => `• ${l.name} × ${l.qty}`),
      `${t("total")}: ${price(r.data.total)}`,
      `${form.name} - ${form.phone}`,
      form.address,
    ].join("\n");
    setDone({ code: r.data.code, total: r.data.total, pointsEarned: r.data.pointsEarned, summary });
    clearCart();
    setCoupon("");
    setUsePoints(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageTitle>🛒 {t("cart")}</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {cart.map((l) => {
            const p = products[l.id];
            if (!p) return <div key={l.id} className="card h-28 animate-pulse bg-navy-50" />;
            return (
              <div key={l.id} className="card flex gap-3 p-3 sm:gap-4 sm:p-4">
                <Link href={`/product/${p.id}`} className="shrink-0">
                  <Img src={p.images[0]} alt={p.name} className="h-24 w-24 rounded-xl" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/product/${p.id}`} className="line-clamp-2 font-bold text-navy-900">{loc(p, "name", lang)}</Link>
                  <div className="mt-1 text-sm">
                    <span className="font-extrabold text-navy-900">{price(p.finalPrice)}</span>
                    {p.discountPercent > 0 && (
                      <>
                        <span className="mx-2 text-red-500 line-through">{price(p.price)}</span>
                        <span className="font-bold text-red-600">{n(p.discountPercent)}٪ {t("off")}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <div className="flex items-center overflow-hidden rounded-lg border border-navy-100">
                      <button className="h-9 w-9 hover:bg-navy-50" onClick={() => setQty(l.id, l.qty - 1)}>−</button>
                      <span className="w-9 text-center font-bold">{n(l.qty)}</span>
                      <button className="h-9 w-9 hover:bg-navy-50" onClick={() => setQty(l.id, l.qty + 1)}>+</button>
                    </div>
                    <button onClick={() => removeFromCart(l.id)} className="text-sm font-semibold text-red-500">🗑 {t("remove")}</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="card space-y-3 p-5">
            <h2 className="font-extrabold text-navy-900">🎁 {t("coupon")}</h2>
            <div className="flex gap-2">
              <input className="field" dir="ltr" placeholder={t("coupon_ph")} value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} />
              <button type="button" onClick={() => setCoupon(couponInput.trim())} className="btn-navy shrink-0 rounded-xl px-5">{t("apply")}</button>
            </div>
            {quote?.couponCode && <p className="text-sm font-semibold text-emerald-600">✔ {t("coupon_applied")}: {quote.couponCode}</p>}
            {coupon && quote?.couponError && <p className="text-sm font-semibold text-red-600">{err(quote.couponError)}</p>}
            {customer && (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-gold-50 p-3 text-sm">
                <input type="checkbox" className="mt-1 accent-gold-600" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} disabled={(quote?.pointsBalance ?? 0) < 1} />
                <span>
                  <b>{t("use_points")}</b> ({n(quote?.pointsBalance ?? customer.points)} {t("points")})
                  <span className="block text-xs text-navy-400">{t("points_hint")}</span>
                </span>
              </label>
            )}
          </div>

          <div className="card space-y-2 p-5 text-sm">
            <div className="flex justify-between"><span>{t("subtotal")}</span><span>{price(quote?.subtotal ?? 0)}</span></div>
            {!!quote?.discount && <div className="flex justify-between font-semibold text-red-600"><span>{t("discount")}</span><span>− {price(quote.discount)}</span></div>}
            {!!quote?.pointsUsed && <div className="flex justify-between font-semibold text-red-600"><span>{t("points_discount")}</span><span>− {price(quote.pointsUsed)}</span></div>}
            <div className="flex justify-between"><span>{t("shipping")}</span><span className="text-emerald-600">{t("free")}</span></div>
            <div className="flex justify-between border-t border-navy-100 pt-3 text-lg font-extrabold text-navy-900"><span>{t("total")}</span><span>{price(quote?.total ?? 0)}</span></div>
            {!!quote?.pointsEarned && <p className="text-xs text-emerald-600">🎁 {t("earned_points")}: {n(quote.pointsEarned)}</p>}
          </div>

          <div className="card space-y-3 p-5">
            <h2 className="font-extrabold text-navy-900">📝 {t("customer_info")}</h2>
            <input required className="field" placeholder={t("full_name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input required className="field" dir="ltr" inputMode="tel" placeholder={t("phone")} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <textarea required className="field min-h-20" placeholder={t("address")} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <textarea className="field" placeholder={t("note")} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <div className="rounded-xl bg-navy-50 p-3 text-sm text-navy-600">
              💵 {t("cod")} <span className="text-navy-300">• 💳 {t("online_soon")}</span>
            </div>
            {!customer && (
              <p className="text-xs text-navy-400">
                <Link href="/account" className="font-bold text-gold-600">{t("login")}</Link> — 🎁 {t("points_hint")}
              </p>
            )}
            <button disabled={busy || !quote || !!quote.problems.length} className="btn-gold w-full rounded-xl py-3.5 text-lg">
              {busy ? t("placing") : `✅ ${t("place_order")}`}
            </button>
            {!!quote?.problems.length && <p className="text-sm font-semibold text-red-600">{err("STOCK")}: {quote.problems.map((p) => `${p.name} (${n(p.stock)})`).join("، ")}</p>}
          </div>
        </form>
      </div>
    </div>
  );
}
