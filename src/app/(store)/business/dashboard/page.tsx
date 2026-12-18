"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import { api } from "@/lib/api";

type BusinessProduct = { id: number; name: string; price: number; active: boolean; createdAt: string };
type BusinessOrder = { id: number; code: string; name: string; phone: string; total: number; status: string; paymentStatus: string; createdAt: string; items: { name: string; qty: number }[] };
type BusinessInfo = { active: boolean; businessStatus: string; businessExpiresAt: string | null; products: BusinessProduct[] };

const statusLabel: Record<string, string> = { new: "جدید", preparing: "در حال آماده‌سازی", shipped: "ارسال‌شده", delivered: "تحویل‌شده", cancelled: "لغوشده" };

export default function BusinessDashboardPage() {
  const { customer, authLoaded, price, n, toast, logout } = useStore();
  const router = useRouter();
  const [info, setInfo] = useState<BusinessInfo | null>(null);
  const [orders, setOrders] = useState<BusinessOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", price: "", stock: "1" });
  const [tab, setTab] = useState<"overview" | "products" | "orders">("overview");

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      api<BusinessInfo>("/business/me"),
      api<BusinessOrder[]>("/business/orders"),
    ]);
    if (a.ok) setInfo(a.data);
    if (b.ok && Array.isArray(b.data)) setOrders(b.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!authLoaded) return;
    if (!customer) { router.replace("/account"); return; }
    load();
  }, [authLoaded, customer, router, load]);

  useEffect(() => {
    if (info && !info.active) router.replace("/account");
  }, [info, router]);

  const revenue = useMemo(() => orders.filter(o => o.status !== "cancelled").reduce((sum, o) => sum + Number(o.total || 0), 0), [orders]);
  const pending = orders.filter(o => o.status === "new").length;

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const r = await api("/business/products", { body: { name: form.name, description: form.description, price: Number(form.price), stock: Number(form.stock) } });
    setSaving(false);
    if (!r.ok) { toast(r.error === "BUSINESS_SUBSCRIPTION_EXPIRED" ? "اعتبار حساب تجاری شما پایان یافته است." : "ثبت محصول انجام نشد."); return; }
    setForm({ name: "", description: "", price: "", stock: "1" });
    toast("محصول با موفقیت ثبت شد.");
    await load();
  }

  async function updateOrder(id: number, status: string) {
    const r = await api(`/business/orders/${id}`, { method: "PATCH", body: { status } });
    if (!r.ok) { toast("تغییر وضعیت سفارش انجام نشد."); return; }
    toast("وضعیت سفارش به‌روز شد.");
    await load();
  }

  if (!authLoaded || loading) return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-navy-500">در حال بارگذاری داشبورد فروشگاه...</div>;
  if (!customer || !info?.active) return <div className="p-12 text-center">در حال بررسی حساب تجاری...</div>;

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      <div className="bg-gradient-to-l from-slate-950 via-navy-900 to-navy-800 text-white">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm text-amber-200">پنل اختصاصی فروشنده در AZIMI STORE</div>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">سلام، {customer.name} 👋</h1>
              <p className="mt-2 text-sm text-white/70">مدیریت فروشگاه و سفارش‌های شما</p>
            </div>
            <div className="flex gap-2">
              <Link href="/shop" className="rounded-xl border border-white/20 px-4 py-2 text-sm">مشاهده فروشگاه</Link>
              <button onClick={logout} className="rounded-xl bg-white/10 px-4 py-2 text-sm">خروج</button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2 text-xs text-white/80">
            <span className="rounded-full bg-emerald-400/20 px-3 py-1.5 text-emerald-200">● حساب تجاری فعال</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">شماره: {customer.phone}</span>
            {info.businessExpiresAt && <span className="rounded-full bg-white/10 px-3 py-1.5">اعتبار تا: {new Date(info.businessExpiresAt).toLocaleDateString("fa-AF")}</span>}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <div className="my-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-sm text-slate-500">مجموع محصولات</div><div className="mt-2 text-3xl font-black text-navy-900">{n(info.products?.length || 0)}</div></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-sm text-slate-500">تمام سفارش‌ها</div><div className="mt-2 text-3xl font-black text-navy-900">{n(orders.length)}</div></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-sm text-slate-500">سفارش‌های جدید</div><div className="mt-2 text-3xl font-black text-amber-600">{n(pending)}</div></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-sm text-slate-500">مجموع مبلغ سفارش‌ها</div><div className="mt-2 text-xl font-black text-emerald-700">{price(revenue)}</div></div>
        </div>

        <div className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          {([["overview","نمای کلی"],["products","مدیریت محصولات"],["orders","مدیریت سفارش‌ها"]] as const).map(([key,label]) =>
            <button key={key} onClick={() => setTab(key)} className={`rounded-xl px-4 py-2.5 text-sm font-bold ${tab === key ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</button>
          )}
          <Link href="/messages" className="ms-auto rounded-xl px-4 py-2.5 text-sm font-bold text-navy-700 hover:bg-slate-100">💬 پیام‌رسان</Link>
        </div>

        {tab === "overview" && <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-black">شروع سریع</h2>
            <p className="mt-2 text-sm leading-7 text-slate-500">محصولات خود را ثبت کنید، سفارش‌های مشتریان را بررسی کنید و وضعیت ارسال را به‌روز سازید.</p>
            <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => setTab("products")} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950">＋ افزودن محصول</button><button onClick={() => setTab("orders")} className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-bold">دیدن سفارش‌ها</button></div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-black">آخرین سفارش‌ها</h2>
            {orders.slice(0,4).map(o => <div key={o.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"><div><div className="font-bold">{o.name}</div><div className="text-xs text-slate-500" dir="ltr">{o.code}</div></div><div className="text-end"><div className="text-sm font-bold">{price(o.total)}</div><div className="text-xs text-slate-500">{statusLabel[o.status] || o.status}</div></div></div>)}
            {!orders.length && <p className="py-5 text-sm text-slate-400">هنوز سفارشی ندارید.</p>}
          </section>
        </div>}

        {tab === "products" && <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_1.2fr]">
          <form onSubmit={addProduct} className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-black">افزودن محصول تازه</h2>
            <label className="mb-1 block text-sm font-semibold">نام محصول</label><input required minLength={2} className="field mb-3" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="مثلاً پیراهن افغانی"/>
            <label className="mb-1 block text-sm font-semibold">توضیحات</label><textarea className="field mb-3 min-h-24" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="توضیحات محصول"/>
            <div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-sm font-semibold">قیمت (افغانی)</label><input required type="number" min="1" className="field" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></div><div><label className="mb-1 block text-sm font-semibold">موجودی</label><input required type="number" min="0" className="field" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></div></div>
            <button disabled={saving} className="mt-4 w-full rounded-xl bg-navy-900 py-3 font-bold text-white disabled:opacity-50">{saving ? "در حال ثبت..." : "ثبت محصول"}</button>
          </form>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-3 text-lg font-black">محصولات فروشگاه من</h2>
            {info.products?.map(p=><div key={p.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"><div className="font-semibold">{p.name}<div className="text-xs text-slate-400">شناسه: {p.id}</div></div><div className="text-end"><div className="font-black">{price(p.price)}</div><div className={p.active?"text-xs text-emerald-600":"text-xs text-slate-400"}>{p.active?"فعال":"غیرفعال"}</div></div></div>)}
            {!info.products?.length && <p className="py-8 text-center text-sm text-slate-400">هنوز محصولی ثبت نکرده‌اید.</p>}
          </section>
        </div>}

        {tab === "orders" && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-black">سفارش‌های فروشگاه من</h2>
          {orders.map(o=><div key={o.id} className="mb-3 rounded-xl border border-slate-100 p-4 last:mb-0"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-black">{o.name}</div><div className="mt-1 text-xs text-slate-500" dir="ltr">{o.code} · {o.phone}</div><div className="mt-2 text-sm text-slate-600">{o.items?.map(i=>`${i.name} × ${i.qty}`).join("، ")}</div></div><div className="text-end"><div className="font-black">{price(o.total)}</div><div className="text-xs text-slate-500">{statusLabel[o.status] || o.status}</div></div></div>
            {o.status !== "cancelled" && o.status !== "delivered" && <div className="mt-3 flex flex-wrap gap-2">{o.status === "new" && <button onClick={()=>updateOrder(o.id,"preparing")} className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800">تأیید و آماده‌سازی</button>}{o.status === "preparing" && <button onClick={()=>updateOrder(o.id,"shipped")} className="rounded-lg bg-blue-100 px-3 py-2 text-xs font-bold text-blue-800">ثبت ارسال</button>}{o.status === "shipped" && <button onClick={()=>updateOrder(o.id,"delivered")} className="rounded-lg bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800">تحویل شد</button>}<button onClick={()=>updateOrder(o.id,"cancelled")} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">لغو سفارش</button></div>}
          </div>)}
          {!orders.length && <p className="py-8 text-center text-sm text-slate-400">هنوز سفارشی دریافت نکرده‌اید.</p>}
        </section>}
      </div>
    </div>
  );
}
