"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import { api } from "@/lib/api";

type BusinessProduct = { id: number; name: string; price: number; stock?: number; images?: string[]; active: boolean; createdAt: string };
type BusinessOrder = { id: number; code: string; name: string; phone: string; total: number; status: string; paymentStatus: string; createdAt: string; items: { name: string; qty: number }[] };
type BusinessInfo = { active: boolean; businessStatus: string; businessExpiresAt: string | null; products: BusinessProduct[]; productCount?: number };

const statusLabel: Record<string, string> = { new: "جدید", preparing: "در حال آماده‌سازی", shipped: "ارسال‌شده", delivered: "تحویل‌شده", cancelled: "لغوشده" };
const money = (value: unknown) => Number(value || 0);

export default function BusinessDashboardPage() {
  const { customer, authLoaded, price, n, toast, logout } = useStore();
  const router = useRouter();
  const [info, setInfo] = useState<BusinessInfo | null>(null);
  const [orders, setOrders] = useState<BusinessOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [orderError, setOrderError] = useState("");
  const [form, setForm] = useState({ name: "", description: "", price: "", stock: "1" });
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [tab, setTab] = useState<"overview" | "products" | "orders">("overview");
  const [productSearch, setProductSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");

  useEffect(() => {
    const urls = imageFiles.map(file => URL.createObjectURL(file));
    setImagePreviews(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [imageFiles]);

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setLoadError("");
    setOrderError("");
    try {
      const [a, b] = await Promise.all([api<BusinessInfo>("/business/me"), api<BusinessOrder[]>("/business/orders")]);
      if (a.ok && a.data && typeof a.data === "object") setInfo(a.data);
      else setLoadError(a.error === "LOGIN_REQUIRED" ? "برای دیدن داشبورد دوباره وارد حساب شوید." : "اطلاعات حساب تجاری دریافت نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.");
      if (b.ok && Array.isArray(b.data)) setOrders(b.data);
      else setOrderError(b.error === "BUSINESS_SUBSCRIPTION_EXPIRED" ? "دسترسی سفارش‌ها به‌دلیل پایان اعتبار حساب بسته است." : "سفارش‌ها بارگذاری نشدند؛ دکمه تازه‌سازی را بزنید.");
    } catch {
      setLoadError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoaded) return;
    if (!customer) { router.replace("/account"); return; }
    void load();
  }, [authLoaded, customer, router, load]);

  const products = info?.products ?? [];
  const productCount = info?.productCount ?? products.length;
  const revenue = useMemo(() => orders.filter(o => o.status !== "cancelled").reduce((sum, o) => sum + money(o.total), 0), [orders]);
  const pending = orders.filter(o => o.status === "new").length;
  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(productSearch.trim().toLowerCase()));
  const filteredOrders = orders.filter(o => [o.name, o.code, o.phone].some(v => String(v || "").toLowerCase().includes(orderSearch.trim().toLowerCase())));
  const expiresAt = info?.businessExpiresAt ? new Date(info.businessExpiresAt) : null;
  const active = Boolean(info?.active && expiresAt && expiresAt.getTime() > Date.now());
  const remainingMs = expiresAt ? expiresAt.getTime() - Date.now() : 0;
  const remainingDays = active ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    const uploadedImages: string[] = [];
    for (const file of imageFiles) {
      const data = new FormData();
      data.append("file", file);
      try {
        const response = await fetch("/api/business/upload", { method: "POST", body: data, credentials: "same-origin" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || typeof result.url !== "string") {
          setSaving(false);
          toast(response.status === 403 ? "اعتبار حساب تجاری شما پایان یافته است." : "بارگذاری یکی از عکس‌ها انجام نشد. دوباره تلاش کنید.");
          return;
        }
        uploadedImages.push(result.url);
      } catch {
        setSaving(false);
        toast("اتصال اینترنت برای بارگذاری عکس لازم است.");
        return;
      }
    }
    const r = await api("/business/products", { body: { name: form.name.trim(), description: form.description.trim(), price: Number(form.price), stock: Number(form.stock), images: uploadedImages } });
    setSaving(false);
    if (!r.ok) { toast(r.error === "BUSINESS_SUBSCRIPTION_EXPIRED" ? "اعتبار حساب تجاری شما پایان یافته است." : r.error === "LOGIN_REQUIRED" ? "لطفاً دوباره وارد حساب شوید." : "ثبت محصول انجام نشد. اطلاعات را بررسی کنید."); return; }
    setForm({ name: "", description: "", price: "", stock: "1" });
    setImageFiles([]);
    toast("محصول با موفقیت ثبت شد و عکس آن در فروشگاه نمایش داده می‌شود.");
    await load(true);
  }

  async function updateOrder(id: number, status: string) {
    const r = await api(`/business/orders/${id}`, { method: "PATCH", body: { status } });
    if (!r.ok) { toast(r.error === "BUSINESS_SUBSCRIPTION_EXPIRED" ? "اعتبار حساب تجاری پایان یافته است." : "تغییر وضعیت سفارش انجام نشد."); return; }
    toast("وضعیت سفارش به‌روز شد.");
    await load(true);
  }

  if (!authLoaded || loading) return <div className="min-h-[60vh] bg-slate-50 px-4 py-20 text-center"><div className="mx-auto max-w-sm rounded-3xl border border-slate-200 bg-white p-8 shadow-sm"><div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-amber-500" /><p className="font-bold text-slate-800">داشبورد فروشنده در حال بارگذاری است…</p><p className="mt-2 text-sm text-slate-500">لطفاً چند لحظه صبر کنید.</p></div></div>;
  if (!customer) return null;

  if (loadError && !info) return (
    <main className="min-h-[70vh] bg-slate-50 px-4 py-12" dir="rtl">
      <section className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <div className="text-4xl">⚠️</div><h1 className="mt-3 text-xl font-black text-slate-900">داشبورد بارگذاری نشد</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">{loadError}</p>
        <button onClick={() => void load()} className="mt-5 rounded-xl bg-slate-950 px-6 py-3 font-bold text-white">تلاش دوباره</button>
        <Link href="/" className="mt-4 block text-sm font-bold text-slate-600">بازگشت به فروشگاه</Link>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen bg-slate-100 pb-12" dir="rtl">
      <header className="bg-gradient-to-l from-slate-950 via-slate-900 to-indigo-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-2xl text-slate-950">AZ</div>
              <div><p className="text-xs font-bold tracking-widest text-amber-300">AZIMI STORE</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">داشبورد فروشنده</h1><p className="mt-1 text-sm text-white/65">خوش آمدید، {customer.name}</p></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void load(true)} disabled={refreshing} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold hover:bg-white/10 disabled:opacity-50">{refreshing ? "در حال تازه‌سازی…" : "↻ تازه‌سازی"}</button>
              <Link href="/shop" className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950">دیدن فروشگاه</Link>
              <button onClick={logout} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm">خروج</button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-3 py-2 font-bold ${active ? "bg-emerald-400/15 text-emerald-200" : "bg-amber-400/15 text-amber-200"}`}>● {active ? "حساب تجاری فعال" : "مدت حساب تجاری پایان یافته"}</span>
            <span className="rounded-full bg-white/10 px-3 py-2 text-white/80">شماره: {customer.phone}</span>
            {expiresAt && <span className="rounded-full bg-white/10 px-3 py-2 text-white/80">اعتبار تا: {expiresAt.toLocaleDateString("fa-AF")}</span>}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
      {!active && <section className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5"><div className="flex items-start gap-3"><span className="text-2xl">🔒</span><div><h2 className="font-black text-amber-950">مدت حساب تجاری شما پایان یافته است</h2><p className="mt-1 text-sm leading-7 text-amber-900">داشبورد و آمار در دسترس می‌ماند؛ اما نمایش فهرست محصولات و ثبت محصول تازه تا تمدید حساب متوقف است.</p>{expiresAt && <p className="mt-1 text-xs text-amber-800">تاریخ پایان اعتبار: {expiresAt.toLocaleDateString("fa-AF")}</p>}</div></div></section>}
      {active && (remainingDays === 1 || remainingDays === 2) && <section role="status" className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm sm:p-5"><div className="flex items-start gap-3"><span className="text-2xl" aria-hidden="true">⏳</span><div><h2 className="font-black text-amber-950">هشدار پایان اعتبار حساب تجاری</h2><p className="mt-1 text-sm leading-7 text-amber-900">{remainingDays === 2 ? "فقط ۲ روز تا پایان اعتبار حساب تجاری شما باقی مانده است." : "فقط ۱ روز تا پایان اعتبار حساب تجاری شما باقی مانده است."} برای جلوگیری از توقف نمایش محصولات، حساب خود را به‌موقع تمدید کنید.</p>{expiresAt && <p className="mt-1 text-xs text-amber-800">تاریخ پایان اعتبار: {expiresAt.toLocaleDateString("fa-AF")}</p>}</div></div></section>}
        {loadError && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{loadError} <button onClick={() => void load(true)} className="ms-2 font-black underline">تلاش دوباره</button></div>}
        <section className="my-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><p className="text-sm text-slate-500">محصولات من</p><p className="mt-2 text-3xl font-black text-slate-950">{n(productCount)}</p><p className="mt-1 text-xs text-slate-400">{active ? n(products.filter(p => p.active).length) + " محصول فعال" : "فهرست تا تمدید حساب پنهان است"}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><p className="text-sm text-slate-500">تمام سفارش‌ها</p><p className="mt-2 text-3xl font-black text-slate-950">{n(orders.length)}</p><p className="mt-1 text-xs text-slate-400">ثبت‌شده برای فروشگاه شما</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><p className="text-sm text-slate-500">سفارش‌های جدید</p><p className="mt-2 text-3xl font-black text-amber-600">{n(pending)}</p><p className="mt-1 text-xs text-slate-400">در انتظار بررسی شما</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><p className="text-sm text-slate-500">مجموع مبلغ سفارش‌ها</p><p className="mt-2 text-2xl font-black text-emerald-700">{price(revenue)}</p><p className="mt-1 text-xs text-slate-400">بدون سفارش‌های لغوشده</p></div>
        </section>

        <nav className="mb-5 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          {([["overview","▦","نمای کلی"],["products","▣","محصولات"],["orders","▤","سفارش‌ها"]] as const).map(([key,icon,label]) => <button key={key} onClick={() => setTab(key)} className={`rounded-xl px-2 py-3 text-sm font-black transition ${tab === key ? "bg-slate-950 text-white shadow" : "text-slate-600 hover:bg-slate-100"}`}><span className="me-1">{icon}</span>{label}</button>)}
        </nav>

        {tab === "overview" && <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold text-amber-600">مدیریت سریع</p><h2 className="mt-1 text-xl font-black">امروز فروشگاهت را مدیریت کن</h2></div><span className="text-3xl">🏪</span></div>
            <p className="mt-3 text-sm leading-7 text-slate-500">{active ? "محصولات و سفارش‌های فروشگاه خود را مدیریت کنید." : "مدت حساب پایان یافته است؛ آمار و سفارش‌ها در داشبورد نگهداری می‌شوند."}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">{active ? <button onClick={() => setTab("products")} className="rounded-xl bg-amber-400 px-3 py-3 text-sm font-black text-slate-950">＋ مدیریت محصولات</button> : <div className="rounded-xl bg-amber-50 px-3 py-3 text-center text-sm font-bold text-amber-900">🔒 مدیریت محصولات متوقف است</div>}<button onClick={() => setTab("orders")} className="rounded-xl bg-slate-100 px-3 py-3 text-sm font-black text-slate-800">دیدن سفارش‌ها ←</button></div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4"><div><p className="text-xs text-slate-400">وضعیت حساب</p><p className={`mt-1 font-black ${active ? "text-emerald-700" : "text-amber-700"}`}>{active ? "فعال" : "پایان‌یافته"}</p></div><div><p className="text-xs text-slate-400">محصولات غیرفعال</p><p className="mt-1 font-black text-slate-800">{n(products.filter(p => !p.active).length)}</p></div></div>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black">آخرین سفارش‌ها</h2><button onClick={() => setTab("orders")} className="text-xs font-bold text-amber-700">همه سفارش‌ها</button></div>
            {orders.slice(0,5).map(o => <div key={o.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"><div className="min-w-0"><p className="truncate font-bold">{o.name}</p><p className="mt-1 text-xs text-slate-400" dir="ltr">{o.code}</p></div><div className="shrink-0 text-left"><p className="text-sm font-black">{price(money(o.total))}</p><p className="mt-1 text-xs text-slate-500">{statusLabel[o.status] || o.status}</p></div></div>)}
            {!orders.length && <p className="py-8 text-center text-sm text-slate-400">هنوز سفارشی دریافت نکرده‌اید.</p>}
          </section>
        </div>}

        {tab === "products" && !active && <section className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm"><div className="text-4xl">🔒</div><h2 className="mt-3 text-xl font-black text-slate-900">نمایش محصولات متوقف شده است</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-slate-600">با پایان مدت حساب تجاری، فهرست محصولات نمایش داده نمی‌شود و امکان ثبت محصول تازه نیز بسته است. اطلاعات قبلی حذف نشده‌اند.</p><p className="mt-3 text-xs font-bold text-amber-700">برای بازشدن دوباره این بخش، حساب تجاری باید تمدید شود.</p></section>}
        {tab === "products" && active && <div className="grid items-start gap-5 xl:grid-cols-[minmax(280px,.8fr)_1.2fr]">
          <form onSubmit={addProduct} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5"><p className="text-xs font-bold text-amber-600">فهرست کالاها</p><h2 className="mt-1 text-xl font-black">افزودن محصول تازه</h2><p className="mt-1 text-xs text-slate-500">محصول پس از ثبت در فروشگاه نمایش داده می‌شود.</p></div>
            <label className="mb-1 block text-sm font-bold">نام محصول</label><input required minLength={2} maxLength={200} className="field mb-4" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="مثلاً پیراهن افغانی"/>
            <label className="mb-1 block text-sm font-bold">عکس‌های محصول (حداکثر ۸ عکس)</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="field mb-2" onChange={e => setImageFiles(Array.from(e.target.files ?? []).slice(0, 8).filter(file => file.size <= 8 * 1024 * 1024))} />
            <p className="mb-3 text-xs leading-6 text-slate-500">عکس‌های JPG، PNG یا WEBP؛ هر عکس حداکثر ۸ مگابایت.</p>
            {imagePreviews.length > 0 && <div className="mb-4 grid grid-cols-4 gap-2">{imagePreviews.map((src, index) => <img key={src} src={src} alt={`پیش‌نمایش عکس ${index + 1}`} className="aspect-square w-full rounded-xl border border-slate-200 object-cover" />)}</div>}
            <label className="mb-1 block text-sm font-bold">توضیحات</label><textarea maxLength={3000} className="field mb-4 min-h-24" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="ویژگی‌ها و توضیحات محصول"/>
            <div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-sm font-bold">قیمت (افغانی)</label><input required type="number" min="1" className="field" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></div><div><label className="mb-1 block text-sm font-bold">موجودی</label><input required type="number" min="0" className="field" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></div></div>
            <button disabled={saving} className="mt-5 w-full rounded-xl bg-slate-950 py-3 font-black text-white disabled:opacity-50">{saving ? "در حال ثبت محصول…" : "＋ ثبت محصول"}</button>
          </form>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">محصولات فروشگاه من</h2><p className="mt-1 text-xs text-slate-500">{n(products.length)} محصول ثبت شده</p></div><input value={productSearch} onChange={e=>setProductSearch(e.target.value)} className="field max-w-xs" placeholder="جستجوی محصول…"/></div>
            <div className="mt-4 divide-y divide-slate-100">{filteredProducts.map(p=><div key={p.id} className="flex items-center justify-between gap-3 py-4">{p.images?.[0] && <img src={p.images[0]} alt={p.name} className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"/>}<div className="min-w-0 flex-1"><p className="truncate font-bold text-slate-900">{p.name}</p><p className="mt-1 text-xs text-slate-400">شناسه: {p.id}{p.stock !== undefined ? ` · موجودی: ${n(p.stock)}` : ""}</p></div><div className="shrink-0 text-left"><p className="font-black">{price(money(p.price))}</p><p className={p.active?"mt-1 text-xs font-bold text-emerald-600":"mt-1 text-xs text-slate-400"}>{p.active?"فعال":"غیرفعال"}</p></div></div>)}
            {!filteredProducts.length && <p className="py-10 text-center text-sm text-slate-400">{products.length ? "محصولی با این نام پیدا نشد." : "هنوز محصولی ثبت نکرده‌اید."}</p>}</div>
          </section>
        </div>}

        {tab === "orders" && <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">مدیریت سفارش‌ها</h2><p className="mt-1 text-xs text-slate-500">فقط سفارش‌های مربوط به فروشگاه شما نمایش داده می‌شود.</p></div><input value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} className="field max-w-xs" placeholder="نام، شماره یا کد سفارش…"/></div>
          {orderError && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{orderError}</p>}
          <div className="mt-4 space-y-3">{filteredOrders.map(o=><article key={o.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-black">{o.name}</p><p className="mt-1 text-xs text-slate-500" dir="ltr">{o.code} · {o.phone}</p><p className="mt-2 text-sm leading-6 text-slate-600">{o.items?.map(i=>`${i.name} × ${i.qty}`).join("، ")}</p></div><div className="shrink-0 text-left"><p className="font-black">{price(money(o.total))}</p><p className="mt-1 text-xs text-slate-500">{statusLabel[o.status] || o.status}</p><p className="mt-1 text-[11px] text-slate-400">پرداخت: {o.paymentStatus || "نامشخص"}</p></div></div>
            {o.status !== "cancelled" && o.status !== "delivered" && <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">{o.status === "new" && <button onClick={()=>updateOrder(o.id,"preparing")} className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-black text-amber-900">تأیید سفارش</button>}{o.status === "preparing" && <button onClick={()=>updateOrder(o.id,"shipped")} className="rounded-lg bg-blue-100 px-3 py-2 text-xs font-black text-blue-900">ثبت ارسال</button>}{o.status === "shipped" && <button onClick={()=>updateOrder(o.id,"delivered")} className="rounded-lg bg-emerald-100 px-3 py-2 text-xs font-black text-emerald-900">تحویل شد</button>}<button onClick={()=>updateOrder(o.id,"cancelled")} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-black text-red-700">لغو سفارش</button></div>}
          </article>)}
          {!filteredOrders.length && <p className="py-10 text-center text-sm text-slate-400">{orders.length ? "سفارشی با این مشخصات پیدا نشد." : "هنوز سفارشی دریافت نکرده‌اید."}</p>}</div>
        </section>}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-5 text-xs text-slate-500"><span>پنل اختصاصی فروشنده · AZIMI STORE</span><div className="flex gap-4"><Link href="/messages" className="font-bold text-slate-700">پیام‌رسان فروشگاه</Link><Link href="/shop" className="font-bold text-slate-700">مشاهده محصولات</Link></div></footer>
      </div>
    </main>
  );
}
