"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CrownMark } from "@/components/ui";
import { CategoriesAdmin, ProductsAdmin } from "./AdminCatalog";
import { BusinessAdmin, BusinessApplicationsAdmin, CouponsAdmin, CreateOrderAdmin, CustomerPasswordAdmin, CustomersAdmin, MessagesAdmin, NotificationsAdmin, OrdersAdmin, ReviewsAdmin, SalesAdmin } from "./AdminOps";
import { ERR_FA, Field, ImageUploader, adm, faNum, money } from "./common";
import { RafflePaymentsAdmin } from "./RafflePaymentsAdmin";

type Row = { label: string; orders: number; revenue: number };
type Stats = {
  counts: { products: number; customers: number; orders: number; newOrders: number; reviews: number; avgRating: number; revenue: number };
  reports: { daily: Row[]; weekly: Row[]; monthly: Row[] };
  top: { name: string; qty: number }[];
  today: { revenue: number; orders: number };
  week: { revenue: number; orders: number };
  month: { revenue: number; orders: number };
};

function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await adm("/session", { body: { password: pw } });
    setBusy(false);
    if (r.ok) onDone();
    else setErr(ERR_FA[r.error ?? ""] ?? "خطا");
  };
  return (
    <div className="hero-bg pattern flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-2xl ring-4 ring-gold-400/60">
        <div className="mb-4 flex justify-center"><CrownMark size={84} /></div>
        <h1 className="text-center text-2xl font-black text-navy-900">پنل مدیریت</h1>
        <p className="gold-text mb-6 text-center text-xl font-black">فروشگاه عظیمی</p>
        <input autoFocus type="password" dir="ltr" className="field text-center" placeholder="رمز عبور مدیر" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <p className="mt-3 rounded-lg bg-red-50 p-2 text-center text-sm font-semibold text-red-600">{err}</p>}
        <button disabled={busy || !pw} className="btn-gold mt-4 w-full rounded-xl py-3 text-lg">🔐 ورود</button>
        <Link href="/" className="mt-4 block text-center text-sm text-navy-400">← بازگشت به فروشگاه</Link>
      </form>
    </div>
  );
}

function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [range, setRange] = useState<"daily" | "weekly" | "monthly">("daily");
  useEffect(() => {
    adm<Stats>("/stats").then((r) => r.ok && setS(r.data));
  }, []);
  if (!s) return <div className="card h-40 animate-pulse bg-navy-50" />;
  const rows = s.reports[range];
  const max = Math.max(1, ...rows.map((r) => r.revenue));
  const lab = (l: string) => {
    const d = new Date(l + "T00:00:00");
    return range === "monthly"
      ? d.toLocaleDateString("fa-IR-u-ca-persian", { month: "short" })
      : d.toLocaleDateString("fa-IR-u-ca-persian", { month: "numeric", day: "numeric" });
  };
  const cards = [
    ["🛍️", "محصولات", faNum(s.counts.products)],
    ["👥", "مشتریان ثبت‌نام‌شده", faNum(s.counts.customers)],
    ["📦", "کل سفارش‌ها", faNum(s.counts.orders)],
    ["🆕", "سفارش جدید", faNum(s.counts.newOrders)],
    ["⭐", "میانگین امتیاز", `${faNum(s.counts.avgRating)} (${faNum(s.counts.reviews)} نظر)`],
    ["💰", "کل فروش", money(s.counts.revenue)],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map(([i, l, v]) => (
          <div key={l} className="card p-4">
            <div className="text-2xl">{i}</div>
            <div className="mt-1 text-xs text-navy-400">{l}</div>
            <div className="text-lg font-black text-navy-900">{v}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {[["امروز", s.today], ["۷ روز اخیر", s.week], ["۳۰ روز اخیر", s.month]].map(([l, v]) => (
          <div key={l as string} className="hero-bg rounded-2xl p-5 text-white ring-1 ring-gold-400/40">
            <div className="text-sm text-gold-200">فروش {l as string}</div>
            <div className="gold-text text-2xl font-black">{money((v as Stats["today"]).revenue)}</div>
            <div className="text-xs text-white/60">{faNum((v as Stats["today"]).orders)} سفارش</div>
          </div>
        ))}
      </div>
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold">📊 گزارش فروش</h3>
          <div className="flex gap-1">
            {([["daily", "روزانه"], ["weekly", "هفتگی"], ["monthly", "ماهانه"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setRange(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${range === k ? "bg-navy-900 text-gold-300" : "bg-navy-50"}`}>{l}</button>
            ))}
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="py-8 text-center text-navy-400">هنوز فروشی ثبت نشده است</p>
        ) : (
          <>
            <div className="flex h-44 items-end gap-1.5 overflow-x-auto pb-1">
              {rows.map((r) => (
                <div key={r.label} className="flex min-w-9 flex-1 flex-col items-center justify-end gap-1" title={money(r.revenue)}>
                  <span className="text-[10px] text-navy-400">{faNum(r.revenue)}</span>
                  <div className="w-full rounded-t-lg bg-gradient-to-t from-gold-600 to-gold-300" style={{ height: `${Math.max(4, (r.revenue / max) * 120)}px` }} />
                  <span className="text-[10px] text-navy-500">{lab(r.label)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-navy-400"><tr><th className="p-2 text-start">بازه</th><th className="p-2 text-start">سفارش</th><th className="p-2 text-start">فروش</th></tr></thead>
                <tbody>
                  {[...rows].reverse().map((r) => (
                    <tr key={r.label} className="border-t border-navy-50"><td className="p-2">{lab(r.label)}</td><td className="p-2">{faNum(r.orders)}</td><td className="p-2 font-bold">{money(r.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <div className="card p-5">
        <h3 className="mb-3 font-extrabold">🏆 پرفروش‌ترین محصولات</h3>
        {s.top.length === 0 && <p className="text-navy-400">—</p>}
        {s.top.map((t, i) => (
          <div key={t.name} className="flex justify-between border-b border-navy-50 py-2 last:border-0"><span>{faNum(i + 1)}. {t.name}</span><b>{faNum(t.qty)} عدد</b></div>
        ))}
      </div>
    </div>
  );
}

function AppUpdatePanel({ notify }: { notify: (m: string) => void }) {
  const [v, setV] = useState({ versionCode: "10", versionName: "1.0.9", downloadUrl: "https://t.me/azimi800", notes: "" });
  useEffect(() => { adm<any>("/app-version").then(r => r.ok && setV({ versionCode: String(r.data.versionCode), versionName: r.data.versionName, downloadUrl: r.data.downloadUrl, notes: r.data.notes })); }, []);
  const set = (k: keyof typeof v, value: string) => setV(old => ({ ...old, [k]: value }));
  const publish = async (e: React.FormEvent) => { e.preventDefault(); const r = await adm("/app-version", { method: "PUT", body: { ...v, versionCode: Number(v.versionCode) } }); notify(r.ok ? "اعلان نسخه برای برنامه‌های مشتریان منتشر شد ✔" : "انتشار به‌روزرسانی ناموفق بود"); };
  return <form onSubmit={publish} className="card space-y-3 p-5">
    <h3 className="font-extrabold">📲 انتشار به‌روزرسانی برای همه برنامه‌ها</h3>
    <p className="text-xs text-navy-500">پس از ساخت APK جدید، شماره نسخه و لینک دانلود آن را اینجا ثبت کن. برنامهٔ مشتری هنگام بازشدن نسخهٔ جدید را بررسی می‌کند و هشدار نشان می‌دهد.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="شماره نسخه (Version Code)"><input required type="number" min="1" className="field" value={v.versionCode} onChange={e=>set("versionCode",e.target.value)}/></Field>
      <Field label="نام نسخه"><input required className="field" value={v.versionName} onChange={e=>set("versionName",e.target.value)}/></Field>
      <Field label="لینک دریافت APK"><input required dir="ltr" className="field" value={v.downloadUrl} onChange={e=>set("downloadUrl",e.target.value)}/></Field>
      <Field label="توضیحات نسخه"><input className="field" value={v.notes} onChange={e=>set("notes",e.target.value)}/></Field>
    </div>
    <button className="btn-gold w-full rounded-xl py-3">🔔 انتشار هشدار به‌روزرسانی</button>
  </form>;
}

function SettingsTab({ notify }: { notify: (m: string) => void }) {
  const [s, setS] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    adm<Record<string, string>>("/settings").then((r) => r.ok && setS(r.data));
  }, []);
  if (!s) return null;
  const set = (k: string, v: string) => setS((x) => ({ ...x!, [k]: v }));
  const save = async (e?: React.FormEvent, next = s) => {
    e?.preventDefault();
    const r = await adm("/settings", { method: "PUT", body: next });
    notify(r.ok ? "تنظیمات ذخیره شد ✔" : "خطا در ذخیره");
  };
  return (
    <div className="space-y-5">
      <form onSubmit={(e) => save(e)} className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-3 p-5">
          <h3 className="font-extrabold">🖼 عکس اصلی بنر صفحه اول</h3>
          <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-2xl border-4 border-gold-300 bg-navy-50">
            {s.bannerImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.bannerImage} alt="بنر" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-center text-sm text-navy-400">عکسی انتخاب نشده؛ طرح پیش‌فرض نمایش داده می‌شود</div>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <ImageUploader
              label="تغییر عکس بنر"
              max={2000}
              onUploaded={async ([url]) => {
                const next = { ...s, bannerImage: url };
                setS(next);
                await save(undefined, next);
              }}
            />
            {s.bannerImage && (
              <button type="button" onClick={async () => { const next = { ...s, bannerImage: "" }; setS(next); await save(undefined, next); }} className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600">حذف عکس</button>
            )}
          </div>
          <p className="text-xs text-navy-400">عکس به‌صورت مربع و با کیفیت کامل در بنر بالای فروشگاه نمایش داده می‌شود و هیچ تغییری روی آن اعمال نمی‌شود.</p>
          <Field label="عنوان بنر"><input className="field" value={s.bannerTitle} onChange={(e) => set("bannerTitle", e.target.value)} /></Field>
          <Field label="زیرعنوان"><input className="field" value={s.bannerSubtitle} onChange={(e) => set("bannerSubtitle", e.target.value)} /></Field>
          <Field label="متن بنر"><textarea className="field min-h-20" value={s.bannerText} onChange={(e) => set("bannerText", e.target.value)} /></Field>
        </div>
        <div className="card h-fit space-y-3 p-5">
          <h3 className="font-extrabold">☎️ مشخصات و تماس فروشگاه</h3>
          <Field label="شماره تماس"><input className="field" dir="ltr" value={s.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="شماره واتساپ"><input className="field" dir="ltr" value={s.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></Field>
          <Field label="ایمیل"><input className="field" dir="ltr" value={s.email} onChange={(e) => set("email", e.target.value)} /></Field>
          <Field label="آدرس"><textarea className="field" value={s.address} onChange={(e) => set("address", e.target.value)} /></Field>
          <button className="btn-gold w-full rounded-xl py-3">💾 ذخیره تنظیمات</button>
        </div>
      </form>
      <AppUpdatePanel notify={notify} />
      <CategoriesAdmin notify={notify} />
    </div>
  );
}

const TABS = [
  ["dashboard", "📊", "داشبورد"],
  ["products", "🛍️", "محصولات"],
  ["orders", "📦", "سفارش‌ها"],
  ["createOrder", "✍️", "ثبت سفارش جدید"],
  ["coupons", "🎁", "کد تخفیف"],
  ["reviews", "⭐", "نظرات"],
  ["customers", "👥", "مشتریان"],
  ["raffle", "🎟️", "بلیت قرعه‌کشی"],
  ["password", "🔐", "تغییر رمز مشتری"],
  ["business", "🏪", "درخواست‌های تجاری"],
  ["sales", "💰", "حسابداری و فروش"],
  ["notifications", "🔔", "اعلان‌ها"],
  ["messages", "💬", "پیام مشتریان"],
  ["settings", "⚙️", "تنظیمات و بنر"],
] as const;

export default function AdminApp() {
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("dashboard");
  const [msg, setMsg] = useState("");
  const activeTab = TABS.find(([key]) => key === tab);

  const check = useCallback(async () => {
    const r = await adm<{ admin: boolean }>("/session");
    setState(r.data.admin ? "in" : "out");
  }, []);
  useEffect(() => {
    check();
  }, [check]);

  const notify = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2500);
  }, []);

  if (state === "loading") return <div className="flex min-h-screen items-center justify-center text-navy-400">...</div>;
  if (state === "out") return <Login onDone={() => setState("in")} />;

  return (
    <div className="min-h-screen bg-[#f3f5fb]" dir="rtl" lang="fa">
      <header className="sticky top-0 z-40 border-b border-gold-300/20 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 shadow-[0_12px_35px_-20px_rgba(6,15,42,.9)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
          <CrownMark size={40} />
          <div className="leading-tight">
            <div className="text-sm font-bold text-white">پنل مدیریت</div>
            <div className="gold-text font-black">فروشگاه عظیمی</div>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <Link href="/" target="_blank" className="rounded-full bg-white/10 px-4 py-2 text-sm text-white">🏪 مشاهده فروشگاه</Link>
            <button onClick={async () => { await adm("/session", { method: "DELETE" }); setState("out"); }} className="rounded-full bg-red-500/90 px-4 py-2 text-sm font-semibold text-white">خروج</button>
          </div>
        </div>
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3">
          {TABS.map(([k, i, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-t-xl border-b-4 px-4 py-2.5 text-sm font-semibold transition ${tab === k ? "border-gold-400 bg-white/10 text-gold-200" : "border-transparent text-white/70 hover:bg-white/5 hover:text-white"}`} aria-current={tab === k ? "page" : undefined}>
              {i} {l}
            </button>
          ))}
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-black tracking-[.22em] text-gold-600">AZIMI STORE · CONTROL CENTER</p><h1 className="mt-1 text-2xl font-black text-navy-950">{activeTab?.[1]} {activeTab?.[2] ?? "داشبورد"}</h1><p className="mt-1 text-xs text-navy-400">مدیریت یک‌پارچهٔ فروشگاه، مشتریان و خدمات</p></div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500"/> نشست مدیر فعال</span></div>
        {tab === "dashboard" && <Dashboard />}
        {tab === "products" && <ProductsAdmin notify={notify} />}
        {tab === "orders" && <OrdersAdmin notify={notify} />}
        {tab === "createOrder" && <CreateOrderAdmin notify={notify} />}
        {tab === "coupons" && <CouponsAdmin notify={notify} />}
        {tab === "reviews" && <ReviewsAdmin notify={notify} />}
        {tab === "customers" && <CustomersAdmin />}
        {tab === "raffle" && <RafflePaymentsAdmin notify={notify} />}
        {tab === "password" && <CustomerPasswordAdmin notify={notify} />}
        {tab === "business" && <div className="space-y-6"><BusinessApplicationsAdmin notify={notify} /><BusinessAdmin notify={notify} /></div>}
        {tab === "sales" && <SalesAdmin notify={notify} />}
        {tab === "notifications" && <NotificationsAdmin notify={notify} />}
        {tab === "messages" && <MessagesAdmin notify={notify} />}
        {tab === "settings" && <SettingsTab notify={notify} />}
      </main>
      {msg && <div className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 rounded-full bg-navy-900 px-6 py-3 text-sm font-medium text-white shadow-2xl ring-1 ring-gold-400">{msg}</div>}
    </div>
  );
}
