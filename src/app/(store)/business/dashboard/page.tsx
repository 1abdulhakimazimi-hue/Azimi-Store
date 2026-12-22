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

function NavItem({ icon, label, active = false, href, onClick }: { icon: string; label: string; active?: boolean; href?: string; onClick?: () => void }) {
  const cls = `flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-extrabold transition ${active ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20" : "text-slate-600 hover:bg-blue-50 hover:text-blue-800"}`;
  const content = <><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-lg">{icon}</span><span>{label}</span></>;
  return href ? <Link href={href} className={cls}>{content}</Link> : <button type="button" onClick={onClick} className={cls}>{content}</button>;
}

function StatCard({ icon, label, value, note, tone }: { icon: string; label: string; value: string; note: string; tone: "blue" | "green" | "orange" | "violet" }) {
  const tones = {
    blue: "from-blue-50 to-white text-blue-700 ring-blue-100",
    green: "from-emerald-50 to-white text-emerald-700 ring-emerald-100",
    orange: "from-orange-50 to-white text-orange-700 ring-orange-100",
    violet: "from-violet-50 to-white text-violet-700 ring-violet-100",
  };
  return <section className={`rounded-[1.6rem] bg-gradient-to-br p-5 ring-1 shadow-sm ${tones[tone]}`}>
    <div className="flex items-center justify-between gap-2"><p className="text-sm font-extrabold">{label}</p><span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-2xl shadow-sm">{icon}</span></div>
    <p className="mt-4 text-3xl font-black tracking-tight text-slate-950">{value}</p>
    <p className="mt-1 text-xs font-semibold text-slate-500">{note}</p>
  </section>;
}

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
  const [tab, setTab] = useState<"overview" | "products" | "orders" | "accounting">("overview");
  const [productSearch, setProductSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [ledger, setLedger] = useState<{id:number;type:string;title:string;amount:number;note:string;createdAt:string}[]>([]);
  const [ledgerSummary, setLedgerSummary] = useState({revenue:0,received:0,due:0,expenses:0,withdrawals:0,net:0,orderCount:0});
  const [ledgerForm, setLedgerForm] = useState({type:"expense",title:"",amount:"",note:""});
  const [ledgerSaving, setLedgerSaving] = useState(false);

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
  const activeOrders = orders.filter(o => o.status !== "cancelled");
  const paidOrders = activeOrders.filter(o => ["paid", "completed", "success", "succeeded"].includes(String(o.paymentStatus || "").toLowerCase()));
  const accountingSales = activeOrders.reduce((sum, o) => sum + money(o.total), 0);
  const accountingReceived = paidOrders.reduce((sum, o) => sum + money(o.total), 0);
  const accountingDue = Math.max(0, accountingSales - accountingReceived);
  const cancelledTotal = orders.filter(o => o.status === "cancelled").reduce((sum, o) => sum + money(o.total), 0);
  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(productSearch.trim().toLowerCase()));
  const filteredOrders = orders.filter(o => [o.name, o.code, o.phone].some(v => String(v || "").toLowerCase().includes(orderSearch.trim().toLowerCase())));
  const expiresAt = info?.businessExpiresAt ? new Date(info.businessExpiresAt) : null;
  const active = Boolean(info?.active && expiresAt && expiresAt.getTime() > Date.now());
  const remainingMs = expiresAt ? expiresAt.getTime() - Date.now() : 0;
  const remainingDays = active ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;
  const chartOrders = [...orders].filter(o => o.status !== "cancelled").slice(0, 7).reverse();
  const maxChartValue = Math.max(1, ...chartOrders.map(o => money(o.total)));

  useEffect(() => {
    if (tab !== "accounting" || !customer) return;
    let alive = true;
    api<{rows:typeof ledger;summary:typeof ledgerSummary}>("/business/accounting").then(r => { if (alive && r.ok && r.data) { setLedger(r.data.rows || []); setLedgerSummary(r.data.summary || {revenue:0,received:0,due:0,expenses:0,withdrawals:0,net:0,orderCount:0}); } });
    return () => { alive = false; };
  }, [tab, customer]);

  async function saveLedgerEntry(e: React.FormEvent) {
    e.preventDefault(); if (ledgerSaving) return; setLedgerSaving(true);
    const r = await api("/business/accounting", {method:"POST", body:{type:ledgerForm.type,title:ledgerForm.title.trim(),amount:Number(ledgerForm.amount),note:ledgerForm.note.trim()}});
    setLedgerSaving(false);
    if (!r.ok) { toast(r.error === "BUSINESS_SUBSCRIPTION_EXPIRED" ? "اعتبار حساب تجاری پایان یافته است." : "ثبت مورد مالی انجام نشد."); return; }
    setLedgerForm({type:"expense",title:"",amount:"",note:""});
    const fresh = await api<{rows:typeof ledger;summary:typeof ledgerSummary}>("/business/accounting");
    if (fresh.ok && fresh.data) { setLedger(fresh.data.rows || []); setLedgerSummary(fresh.data.summary || ledgerSummary); }
    toast("مورد مالی در دفتر حسابداری شما ثبت شد.");
  }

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

  if (!authLoaded || loading) return <div className="min-h-[65vh] bg-[#f3f6fc] px-4 py-20 text-center"><div className="mx-auto max-w-sm rounded-[2rem] border border-blue-100 bg-white p-8 shadow-xl"><div className="mx-auto mb-4 h-11 w-11 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" /><p className="font-black text-slate-800">داشبورد تجاری در حال آماده‌سازی است…</p><p className="mt-2 text-sm text-slate-500">لطفاً چند لحظه صبر کنید.</p></div></div>;
  if (!customer) return null;

  if (loadError && !info) return <main className="min-h-[70vh] bg-slate-50 px-4 py-12" dir="rtl"><section className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm"><div className="text-4xl">⚠️</div><h1 className="mt-3 text-xl font-black text-slate-900">داشبورد بارگذاری نشد</h1><p className="mt-3 text-sm leading-7 text-slate-600">{loadError}</p><button onClick={() => void load()} className="mt-5 rounded-xl bg-blue-700 px-6 py-3 font-bold text-white">تلاش دوباره</button><Link href="/" className="mt-4 block text-sm font-bold text-slate-600">بازگشت به فروشگاه</Link></section></main>;

  return (
    <main className="min-h-screen bg-[#f3f6fc] pb-10 text-slate-900" dir="rtl">
      <div className="mx-auto grid max-w-[1500px] gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[245px_minmax(0,1fr)] lg:gap-5 lg:py-6">
        <aside className="overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#071b4b] via-[#0b2862] to-[#06143a] p-4 text-white shadow-2xl shadow-blue-950/15">
          <div className="flex items-center gap-3 border-b border-white/10 px-2 pb-5">
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/50 bg-gradient-to-br from-amber-300 to-yellow-500 text-2xl font-black text-blue-950 shadow-lg">👑</div>
            <div><p className="text-[10px] font-black tracking-[.22em] text-amber-300">AZIMI STORE</p><h2 className="mt-1 text-lg font-black">فروشگاه عظیمی</h2><p className="mt-1 text-[11px] text-blue-100/70">پنل حساب تجاری</p></div>
          </div>
          <div className="my-5 rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 text-xl font-black">{customer.name?.trim()?.charAt(0) || "ع"}</div><div className="min-w-0"><p className="truncate text-sm font-black">{customer.name}</p><p className="mt-1 text-[11px] text-blue-100/65">حساب تجاری</p></div></div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-black/15 px-3 py-2 text-xs"><span className="text-blue-100/70">وضعیت حساب</span><span className={active ? "font-black text-emerald-300" : "font-black text-amber-300"}>{active ? "● فعال" : "● پایان‌یافته"}</span></div>
          </div>
          <p className="mb-2 px-3 text-[10px] font-black tracking-widest text-blue-200/50">مدیریت فروشگاه</p>
          <nav className="space-y-1.5">
            <NavItem icon="▦" label="داشبورد اصلی" active={tab === "overview"} onClick={() => setTab("overview")} />
            <NavItem icon="▣" label="محصولات من" active={tab === "products"} onClick={() => setTab("products")} />
            <NavItem icon="🛒" label="سفارش‌ها" active={tab === "orders"} onClick={() => setTab("orders")} />
            <NavItem icon="💼" label="حسابداری" active={tab === "accounting"} onClick={() => setTab("accounting")} />
            <NavItem icon="💬" label="پیام‌رسان" href="/messages" />
            <NavItem icon="🎁" label="قرعه‌کشی" href="/raffle" />
            <NavItem icon="🎟" label="حساب و بلیت‌های من" href="/account" />
            <NavItem icon="⚙" label="تنظیمات حساب" href="/settings" />
          </nav>
          <div className="mt-6 rounded-2xl border border-amber-300/25 bg-gradient-to-br from-amber-400/15 to-blue-500/10 p-4 text-center">
            <div className="text-3xl">👑</div><p className="mt-1 text-sm font-black text-amber-200">فروشگاه عظیمی</p><p className="mt-1 text-[11px] leading-5 text-blue-100/65">همیشه در کنار شما</p>
            <div className="mt-2 tracking-[.3em] text-amber-300">★★★★★</div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/shop" className="rounded-xl bg-blue-600 px-2 py-3 text-center text-xs font-black hover:bg-blue-500">دیدن فروشگاه</Link>
            <button onClick={logout} className="rounded-xl border border-white/15 bg-white/5 px-2 py-3 text-xs font-bold hover:bg-white/10">خروج از حساب</button>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="overflow-hidden rounded-[2rem] bg-gradient-to-l from-[#071b4b] via-[#0b3479] to-[#1559b7] p-5 text-white shadow-xl shadow-blue-950/10 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div><p className="text-xs font-black tracking-[.2em] text-blue-200">AZIMI STORE · BUSINESS CENTER</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">سلام، {customer.name} 👋</h1><p className="mt-2 text-sm text-blue-100/75">به مرکز مدیریت حرفه‌ای فروشگاه خود خوش آمدید.</p></div>
              <div className="flex flex-wrap gap-2"><button onClick={() => void load(true)} disabled={refreshing} className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-extrabold backdrop-blur hover:bg-white/15 disabled:opacity-50">{refreshing ? "در حال تازه‌سازی…" : "↻ تازه‌سازی"}</button><Link href="/shop" className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-blue-950 shadow-lg shadow-amber-950/20">مشاهده فروشگاه ↗</Link></div>
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-[1.4fr_.8fr]">
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-l from-blue-950/80 to-blue-700/50 p-5 sm:p-6">
                <div className="pointer-events-none absolute -left-6 -top-10 text-[8rem] opacity-10">🎁</div>
                <p className="text-xs font-black text-amber-300">ویژه حساب تجاری شما</p><h2 className="mt-2 text-xl font-black sm:text-2xl">فروشگاهت را حرفه‌ای مدیریت کن!</h2><p className="mt-2 max-w-xl text-sm leading-7 text-blue-100/80">محصولات، سفارش‌ها و وضعیت فعالیت فروشگاه را از یک جایگاه ساده و منظم کنترل کن.</p>
                <button onClick={() => setTab("products")} className="mt-4 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-black text-blue-950 shadow-lg shadow-black/15">مدیریت محصولات ←</button>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur">
                <div className="flex items-center justify-between"><p className="text-sm font-black">اطلاعات حساب شما</p><span className="text-2xl">👤</span></div>
                <div className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-2 border-b border-white/10 pb-2"><span className="text-blue-100/65">نام کاربری</span><b>{customer.name}</b></div><div className="flex justify-between gap-2 border-b border-white/10 pb-2"><span className="text-blue-100/65">شماره تماس</span><b dir="ltr">{customer.phone}</b></div><div className="flex justify-between gap-2"><span className="text-blue-100/65">اعتبار حساب</span><b>{expiresAt ? expiresAt.toLocaleDateString("fa-AF") : "نامشخص"}</b></div></div>
                <div className={`mt-4 rounded-xl px-3 py-2 text-center text-xs font-black ${active ? "bg-emerald-400/15 text-emerald-200" : "bg-amber-400/15 text-amber-200"}`}>{active ? "✓ حساب تجاری شما فعال است" : "! اعتبار حساب تجاری پایان یافته است"}</div>
              </div>
            </div>
          </header>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-black text-blue-700">نمای کلی فعالیت</p><h2 className="mt-1 text-xl font-black text-slate-900">آمار فروشگاه شما</h2></div>
            <span className="rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-bold text-slate-500 shadow-sm">آخرین اطلاعات دریافت‌شده از سرور</span>
          </div>
          {!active && <section className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4"><div className="flex items-start gap-3"><span className="text-2xl">🔒</span><div><h2 className="font-black text-amber-950">مدت حساب تجاری شما پایان یافته است</h2><p className="mt-1 text-sm leading-7 text-amber-900">آمار و سفارش‌ها در دسترس می‌ماند؛ اما نمایش فهرست محصولات و ثبت محصول تازه تا تمدید حساب متوقف است.</p>{expiresAt && <p className="mt-1 text-xs text-amber-800">تاریخ پایان اعتبار: {expiresAt.toLocaleDateString("fa-AF")}</p>}</div></div></section>}
          {active && (remainingDays === 1 || remainingDays === 2) && <section role="status" className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4"><div className="flex items-start gap-3"><span className="text-2xl">⏳</span><div><h2 className="font-black text-amber-950">هشدار پایان اعتبار حساب تجاری</h2><p className="mt-1 text-sm leading-7 text-amber-900">فقط {remainingDays} روز تا پایان اعتبار حساب شما باقی مانده است. برای جلوگیری از توقف نمایش محصولات، حساب خود را تمدید کنید.</p></div></div></section>}
          {loadError && <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{loadError} <button onClick={() => void load(true)} className="ms-2 font-black underline">تلاش دوباره</button></div>}

          <section className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard icon="▣" label="محصولات من" value={n(productCount)} note={active ? `${n(products.filter(p => p.active).length)} محصول فعال` : "تا تمدید حساب متوقف"} tone="violet" />
            <StatCard icon="🛒" label="تمام سفارش‌ها" value={n(orders.length)} note="سفارش‌های ثبت‌شده فروشگاه" tone="orange" />
            <StatCard icon="🎟" label="سفارش‌های جدید" value={n(pending)} note="در انتظار بررسی شما" tone="green" />
            <StatCard icon="💰" label="مجموع مبلغ سفارش‌ها" value={price(revenue)} note="بدون سفارش‌های لغوشده" tone="blue" />
          </section>

          <nav className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-blue-100 bg-white p-2 shadow-sm sm:grid-cols-4">
            {([["overview","▦","داشبورد"],["products","▣","محصولات"],["orders","🛒","سفارش‌ها"],["accounting","💼","حسابداری"]] as const).map(([key,icon,label]) => <button key={key} onClick={() => setTab(key)} className={`rounded-xl px-2 py-3 text-sm font-black transition ${tab === key ? "bg-blue-700 text-white shadow-lg shadow-blue-900/20" : "text-slate-600 hover:bg-blue-50"}`}><span className="me-1">{icon}</span>{label}</button>)}
          </nav>

          {tab === "overview" && <div className="mt-4 grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
            <section className="rounded-[1.7rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black text-blue-700">گزارش فروش</p><h2 className="mt-1 text-lg font-black">نمای سفارش‌های اخیر</h2></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-2xl">📊</span></div>
              {chartOrders.length ? <div className="mt-6 flex h-48 items-end gap-2 border-b border-slate-100 px-1 pb-2">{chartOrders.map((o, i) => <div key={o.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="text-[10px] font-black text-slate-500">{n(money(o.total))}</span><div title={price(money(o.total))} className="w-full max-w-12 rounded-t-xl bg-gradient-to-t from-blue-700 to-sky-400 shadow-md shadow-blue-900/10" style={{ height: `${Math.max(10, money(o.total) / maxChartValue * 72)}%` }} /><span className="max-w-full truncate text-[10px] font-bold text-slate-400">{i + 1}</span></div>)}</div> : <div className="mt-5 rounded-2xl bg-slate-50 py-12 text-center"><span className="text-3xl">📈</span><p className="mt-2 text-sm font-bold text-slate-500">با ثبت سفارش، آمار فروش در این بخش نمایش داده می‌شود.</p></div>}
              <p className="mt-3 text-[11px] text-slate-400">نمودار بر اساس مبلغ سفارش‌های واقعی دریافت‌شده از سرور است.</p>
            </section>
            <section className="rounded-[1.7rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between"><h2 className="text-lg font-black">وضعیت حساب</h2><span className="text-2xl">{active ? "🛡️" : "🔒"}</span></div>
              <div className="mt-5 flex flex-col items-center rounded-2xl bg-gradient-to-b from-blue-50 to-white p-5 text-center"><div className={`grid h-16 w-16 place-items-center rounded-full text-3xl text-white shadow-lg ${active ? "bg-emerald-500 shadow-emerald-200" : "bg-amber-500 shadow-amber-200"}`}>{active ? "✓" : "!"}</div><p className="mt-4 font-black text-slate-900">{active ? "حساب شما فعال است" : "حساب شما نیاز به تمدید دارد"}</p><p className="mt-2 text-xs leading-6 text-slate-500">{active ? "می‌توانید از امکانات مدیریت فروشگاه استفاده کنید." : "برای فعال‌سازی دوباره امکانات فروشنده، حساب تجاری را تمدید کنید."}</p>{expiresAt && <p className="mt-2 text-xs font-bold text-slate-500">اعتبار تا: {expiresAt.toLocaleDateString("fa-AF")}</p>}<Link href="/account" className="mt-4 w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-black text-white shadow-lg shadow-blue-900/15">مشاهده تنظیمات حساب ←</Link></div>
            </section>
            <section className="rounded-[1.7rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
              <div className="mb-2 flex items-center justify-between"><div><p className="text-xs font-black text-blue-700">فعالیت فروشگاه</p><h2 className="mt-1 text-lg font-black">آخرین سفارش‌ها</h2></div><button onClick={() => setTab("orders")} className="text-xs font-black text-blue-700">مشاهده همه ←</button></div>
              {orders.slice(0,5).map(o => <div key={o.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"><div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-lg">🛍️</span><div className="min-w-0"><p className="truncate text-sm font-black">{o.name}</p><p className="mt-1 text-[11px] text-slate-400" dir="ltr">{o.code}</p></div></div><div className="shrink-0 text-left"><p className="text-sm font-black">{price(money(o.total))}</p><p className="mt-1 text-[11px] font-bold text-slate-500">{statusLabel[o.status] || o.status}</p></div></div>)}
              {!orders.length && <p className="py-8 text-center text-sm text-slate-400">هنوز سفارشی دریافت نکرده‌اید.</p>}
            </section>
          </div>}

          {tab === "products" && !active && <section className="mt-4 rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm"><div className="text-4xl">🔒</div><h2 className="mt-3 text-xl font-black">نمایش محصولات متوقف شده است</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-slate-600">با پایان مدت حساب تجاری، فهرست محصولات نمایش داده نمی‌شود و امکان ثبت محصول تازه نیز بسته است. اطلاعات قبلی حذف نشده‌اند.</p></section>}
          {tab === "products" && active && <div className="mt-4 grid items-start gap-5 xl:grid-cols-[minmax(280px,.8fr)_1.2fr]">
            <form onSubmit={addProduct} className="rounded-[1.7rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5"><p className="text-xs font-black text-blue-700">فهرست کالاها</p><h2 className="mt-1 text-xl font-black">افزودن محصول تازه</h2><p className="mt-1 text-xs text-slate-500">محصول پس از ثبت در فروشگاه نمایش داده می‌شود.</p></div>
              <label className="mb-1 block text-sm font-bold">نام محصول</label><input required minLength={2} maxLength={200} className="field mb-4" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="مثلاً پیراهن افغانی"/>
              <label className="mb-1 block text-sm font-bold">عکس‌های محصول (حداکثر ۸ عکس)</label><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="field mb-2" onChange={e => setImageFiles(Array.from(e.target.files ?? []).slice(0, 8).filter(file => file.size <= 8 * 1024 * 1024))} />
              <p className="mb-3 text-xs leading-6 text-slate-500">عکس‌های JPG، PNG یا WEBP؛ هر عکس حداکثر ۸ مگابایت.</p>
              {imagePreviews.length > 0 && <div className="mb-4 grid grid-cols-4 gap-2">{imagePreviews.map((src, index) => <img key={src} src={src} alt={`پیش‌نمایش عکس ${index + 1}`} className="aspect-square w-full rounded-xl border border-slate-200 object-cover" />)}</div>}
              <label className="mb-1 block text-sm font-bold">توضیحات</label><textarea maxLength={3000} className="field mb-4 min-h-24" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="ویژگی‌ها و توضیحات محصول"/>
              <div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-sm font-bold">قیمت (افغانی)</label><input required type="number" min="1" className="field" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></div><div><label className="mb-1 block text-sm font-bold">موجودی</label><input required type="number" min="0" className="field" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></div></div>
              <button disabled={saving} className="mt-5 w-full rounded-xl bg-blue-700 py-3 font-black text-white shadow-lg shadow-blue-900/15 disabled:opacity-50">{saving ? "در حال ثبت محصول…" : "＋ ثبت محصول"}</button>
            </form>
            <section className="rounded-[1.7rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">محصولات فروشگاه من</h2><p className="mt-1 text-xs text-slate-500">{n(products.length)} محصول ثبت شده</p></div><input value={productSearch} onChange={e=>setProductSearch(e.target.value)} className="field max-w-xs" placeholder="جستجوی محصول…"/></div>
              <div className="mt-4 divide-y divide-slate-100">{filteredProducts.map(p=><div key={p.id} className="flex items-center justify-between gap-3 py-4">{p.images?.[0] && <img src={p.images[0]} alt={p.name} className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"/>}<div className="min-w-0 flex-1"><p className="truncate font-bold text-slate-900">{p.name}</p><p className="mt-1 text-xs text-slate-400">شناسه: {p.id}{p.stock !== undefined ? ` · موجودی: ${n(p.stock)}` : ""}</p></div><div className="shrink-0 text-left"><p className="font-black">{price(money(p.price))}</p><p className={p.active?"mt-1 text-xs font-bold text-emerald-600":"mt-1 text-xs text-slate-400"}>{p.active?"فعال":"غیرفعال"}</p></div></div>)}
              {!filteredProducts.length && <p className="py-10 text-center text-sm text-slate-400">{products.length ? "محصولی با این نام پیدا نشد." : "هنوز محصولی ثبت نکرده‌اید."}</p>}</div>
            </section>
          </div>}

          {tab === "accounting" && <div className="mt-4 space-y-4">
            <section className="rounded-[1.6rem] border border-blue-100 bg-white p-5 shadow-sm">
              <div><p className="text-xs font-black text-blue-700">دفتر مالی اختصاصی شما</p><h3 className="mt-1 text-lg font-black">ثبت هزینه و برداشت</h3><p className="mt-1 text-xs leading-6 text-slate-500">این دفتر فقط برای حساب خودتان است. درآمد فروش از سفارش‌ها محاسبه می‌شود؛ هزینه‌ها و برداشت‌ها را دستی ثبت کنید.</p></div>
              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4"><div className="rounded-xl bg-slate-50 p-3"><small className="text-slate-500">درآمد فروش</small><b className="mt-1 block">{price(ledgerSummary.revenue)}</b></div><div className="rounded-xl bg-slate-50 p-3"><small className="text-slate-500">هزینه‌ها</small><b className="mt-1 block">{price(ledgerSummary.expenses)}</b></div><div className="rounded-xl bg-slate-50 p-3"><small className="text-slate-500">برداشت‌ها</small><b className="mt-1 block">{price(ledgerSummary.withdrawals)}</b></div><div className="rounded-xl bg-blue-50 p-3"><small className="text-blue-700">مانده پس از هزینه و برداشت</small><b className="mt-1 block text-blue-900">{price(ledgerSummary.net)}</b></div></div>
              <form onSubmit={saveLedgerEntry} className="mt-4 grid gap-3 md:grid-cols-4">
                <select className="field" value={ledgerForm.type} onChange={e=>setLedgerForm({...ledgerForm,type:e.target.value})}><option value="expense">ثبت هزینه</option><option value="withdrawal">ثبت برداشت</option></select>
                <input required minLength={2} maxLength={120} className="field" placeholder="عنوان؛ مانند کرایه یا بسته‌بندی" value={ledgerForm.title} onChange={e=>setLedgerForm({...ledgerForm,title:e.target.value})}/>
                <input required type="number" min="1" max="1000000000" className="field" placeholder="مبلغ" value={ledgerForm.amount} onChange={e=>setLedgerForm({...ledgerForm,amount:e.target.value})}/>
                <button disabled={ledgerSaving || !active} className="btn-gold rounded-xl disabled:opacity-50">{ledgerSaving?"در حال ثبت…":"ثبت در دفتر مالی"}</button>
                <input className="field md:col-span-4" maxLength={500} placeholder="یادداشت (اختیاری)" value={ledgerForm.note} onChange={e=>setLedgerForm({...ledgerForm,note:e.target.value})}/>
              </form>
              {!active && <p className="mt-2 text-xs text-amber-700">برای ثبت هزینه یا برداشت، حساب تجاری باید فعال باشد.</p>}
              <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[560px] text-right text-sm"><thead><tr className="border-b bg-slate-50 text-slate-500"><th className="p-3">نوع</th><th className="p-3">عنوان</th><th className="p-3">مبلغ</th><th className="p-3">تاریخ</th></tr></thead><tbody>{ledger.map(x=><tr key={x.id} className="border-b border-slate-100"><td className="p-3">{x.type==="expense"?"هزینه":x.type==="withdrawal"?"برداشت":"درآمد"}</td><td className="p-3 font-bold">{x.title}{x.note&&<small className="block text-slate-400">{x.note}</small>}</td><td className="p-3 font-black">{price(x.amount)}</td><td className="p-3 text-xs text-slate-500">{new Date(x.createdAt).toLocaleDateString("fa-AF")}</td></tr>)}{!ledger.length&&<tr><td colSpan={4} className="p-8 text-center text-slate-400">هنوز هزینه یا برداشتی ثبت نشده است.</td></tr>}</tbody></table></div>
            </section>
            <section className="overflow-hidden rounded-[1.8rem] bg-gradient-to-l from-[#071b4b] via-[#0d367b] to-[#1762bd] p-5 text-white shadow-xl sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-black tracking-[.18em] text-blue-200">AZIMI STORE · FINANCE</p><h2 className="mt-2 text-2xl font-black">مرکز حسابداری فروشگاه</h2><p className="mt-2 text-sm text-blue-100/75">نمای روشن از فروش، دریافتی‌ها و مطالبات سفارش‌های شما</p></div><div className="grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/30 bg-amber-400/15 text-3xl">💼</div></div>
              <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-white/10 p-4"><p className="text-xs font-bold text-blue-100/70">فروش غیرلغوشده</p><p className="mt-2 text-xl font-black">{price(accountingSales)}</p><p className="mt-1 text-[10px] text-blue-100/60">مجموع مبلغ سفارش‌ها</p></div>
                <div className="rounded-2xl border border-white/10 bg-white/10 p-4"><p className="text-xs font-bold text-blue-100/70">مبلغ دریافت‌شده</p><p className="mt-2 text-xl font-black text-emerald-300">{price(accountingReceived)}</p><p className="mt-1 text-[10px] text-blue-100/60">{n(paidOrders.length)} سفارش پرداخت‌شده</p></div>
                <div className="rounded-2xl border border-white/10 bg-white/10 p-4"><p className="text-xs font-bold text-blue-100/70">مطالبات پرداخت‌نشده</p><p className="mt-2 text-xl font-black text-amber-300">{price(accountingDue)}</p><p className="mt-1 text-[10px] text-blue-100/60">نیازمند پیگیری پرداخت</p></div>
                <div className="rounded-2xl border border-white/10 bg-white/10 p-4"><p className="text-xs font-bold text-blue-100/70">مبلغ سفارش‌های لغوشده</p><p className="mt-2 text-xl font-black">{price(cancelledTotal)}</p><p className="mt-1 text-[10px] text-blue-100/60">{n(orders.filter(o=>o.status==="cancelled").length)} سفارش لغوشده</p></div>
              </div>
            </section>
            <div className="grid gap-4 xl:grid-cols-[1.05fr_.95fr]">
              <section className="rounded-[1.6rem] border border-blue-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black text-blue-700">خلاصه مالی</p><h3 className="mt-1 text-lg font-black">وضعیت حساب فروش</h3></div><span className="text-2xl">📊</span></div>
                <div className="mt-5 space-y-4">
                  <div><div className="mb-2 flex justify-between gap-2 text-sm"><span className="font-bold text-slate-600">دریافت‌شده</span><b className="text-emerald-700">{price(accountingReceived)}</b></div><div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{width:accountingSales>0?(accountingReceived/accountingSales*100)+"%":"0%"}}/></div></div>
                  <div><div className="mb-2 flex justify-between gap-2 text-sm"><span className="font-bold text-slate-600">پرداخت‌نشده</span><b className="text-amber-700">{price(accountingDue)}</b></div><div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{width:accountingSales>0?(accountingDue/accountingSales*100)+"%":"0%"}}/></div></div>
                </div><p className="mt-5 rounded-xl bg-blue-50 p-3 text-xs leading-6 text-blue-900">این گزارش بر اساس وضعیت پرداخت ثبت‌شده برای سفارش‌ها محاسبه می‌شود. سفارش لغوشده در فروش و مطالبات حساب نشده است.</p>
              </section>
              <section className="rounded-[1.6rem] border border-blue-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><p className="text-xs font-black text-blue-700">کنترل مالی</p><h3 className="mt-1 text-lg font-black">شاخص‌های حسابداری</h3></div><span className="text-2xl">🧾</span></div>
                <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">تعداد کل سفارش‌ها</p><p className="mt-2 text-2xl font-black">{n(orders.length)}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">میانگین فروش سفارش</p><p className="mt-2 text-lg font-black">{price(activeOrders.length?accountingSales/activeOrders.length:0)}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">پرداخت‌شده</p><p className="mt-2 text-2xl font-black text-emerald-700">{n(paidOrders.length)}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">در انتظار پرداخت</p><p className="mt-2 text-2xl font-black text-amber-700">{n(activeOrders.length-paidOrders.length)}</p></div></div>
              </section>
            </div>
            <section className="rounded-[1.6rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-black text-blue-700">دفتر ثبت فروش</p><h3 className="mt-1 text-lg font-black">ریز تراکنش سفارش‌ها</h3><p className="mt-1 text-xs text-slate-500">برای بررسی جزئیات هر سفارش، وضعیت و مبلغ آن را مشاهده کنید.</p></div><button onClick={()=>void load(true)} disabled={refreshing} className="rounded-xl bg-blue-50 px-4 py-2 text-xs font-black text-blue-800 disabled:opacity-50">{refreshing?"در حال دریافت…":"↻ به‌روزرسانی گزارش"}</button></div>
              <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-right text-sm"><thead><tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500"><th className="rounded-r-xl px-3 py-3">کد سفارش</th><th className="px-3 py-3">مشتری</th><th className="px-3 py-3">تاریخ</th><th className="px-3 py-3">مبلغ</th><th className="rounded-l-xl px-3 py-3">وضعیت مالی</th></tr></thead><tbody>
                {orders.map(o=><tr key={o.id} className="border-b border-slate-100 last:border-0"><td className="px-3 py-3 font-black text-blue-800" dir="ltr">{o.code}</td><td className="px-3 py-3 font-bold">{o.name}</td><td className="px-3 py-3 text-xs text-slate-500">{new Date(o.createdAt).toLocaleDateString("fa-AF")}</td><td className="px-3 py-3 font-black">{price(money(o.total))}</td><td className="px-3 py-3"><span className={["paid","completed","success","succeeded"].includes(String(o.paymentStatus||"").toLowerCase())?"rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700":"rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700"}>{["paid","completed","success","succeeded"].includes(String(o.paymentStatus||"").toLowerCase())?"پرداخت‌شده":o.status==="cancelled"?"لغوشده":"پرداخت‌نشده"}</span></td></tr>)}
                {!orders.length&&<tr><td colSpan={5} className="py-12 text-center text-sm text-slate-400">هنوز تراکنشی برای گزارش وجود ندارد.</td></tr>}
              </tbody></table></div>
            </section>
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">یادداشت: درآمد و دریافتی‌ها از سفارش‌های ثبت‌شده محاسبه می‌شوند؛ هزینه‌ها و برداشت‌ها از دفتر مالی اختصاصی همین فروشنده خوانده می‌شوند. ماندهٔ خالص برابر درآمد فروش منهای هزینه‌ها و برداشت‌های ثبت‌شده است.</p>
          </div>}
          {tab === "orders" && <section className="mt-4 rounded-[1.7rem] border border-blue-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">مدیریت سفارش‌ها</h2><p className="mt-1 text-xs text-slate-500">فقط سفارش‌های مربوط به فروشگاه شما نمایش داده می‌شود.</p></div><input value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} className="field max-w-xs" placeholder="نام، شماره یا کد سفارش…"/></div>
            {orderError && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{orderError}</p>}
            <div className="mt-4 space-y-3">{filteredOrders.map(o=><article key={o.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-black">{o.name}</p><p className="mt-1 text-xs text-slate-500" dir="ltr">{o.code} · {o.phone}</p><p className="mt-2 text-sm leading-6 text-slate-600">{o.items?.map(i=>`${i.name} × ${i.qty}`).join("، ")}</p></div><div className="shrink-0 text-left"><p className="font-black">{price(money(o.total))}</p><p className="mt-1 text-xs text-slate-500">{statusLabel[o.status] || o.status}</p><p className="mt-1 text-[11px] text-slate-400">پرداخت: {o.paymentStatus || "نامشخص"}</p></div></div>
              {o.status !== "cancelled" && o.status !== "delivered" && <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">{o.status === "new" && <button onClick={()=>updateOrder(o.id,"preparing")} className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-black text-amber-900">تأیید سفارش</button>}{o.status === "preparing" && <button onClick={()=>updateOrder(o.id,"shipped")} className="rounded-lg bg-blue-100 px-3 py-2 text-xs font-black text-blue-900">ثبت ارسال</button>}{o.status === "shipped" && <button onClick={()=>updateOrder(o.id,"delivered")} className="rounded-lg bg-emerald-100 px-3 py-2 text-xs font-black text-emerald-900">تحویل شد</button>}<button onClick={()=>updateOrder(o.id,"cancelled")} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-black text-red-700">لغو سفارش</button></div>}
            </article>)}
            {!filteredOrders.length && <p className="py-10 text-center text-sm text-slate-400">{orders.length ? "سفارشی با این مشخصات پیدا نشد." : "هنوز سفارشی دریافت نکرده‌اید."}</p>}</div>
          </section>}
          <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-blue-100 py-5 text-xs text-slate-500"><span>پنل اختصاصی فروشنده · AZIMI STORE</span><div className="flex gap-4"><Link href="/messages" className="font-bold text-blue-800">پیام‌رسان فروشگاه</Link><Link href="/shop" className="font-bold text-blue-800">مشاهده محصولات</Link></div></footer>
        </div>
      </div>
    </main>
  );
}
