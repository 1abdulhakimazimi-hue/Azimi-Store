"use client";

import { useCallback, useEffect, useState } from "react";
import type { Order } from "@/lib/api";
import { ERR_FA, STATUS_LABEL, adm, faDate, faNum, money } from "./common";

const waLink = (phone: string, text = "") => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "93")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

const STATUS_COLOR: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  preparing: "bg-amber-100 text-amber-700",
  shipped: "bg-indigo-100 text-indigo-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
};

export function OrdersAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    const r = await adm<Order[]>("/orders");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, [load]);

  const patch = async (id: number, body: object) => {
    const r = await adm(`/orders/${id}`, { method: "PATCH", body });
    if (r.ok) {
      notify("به‌روزرسانی شد ✔");
      load();
    } else notify("خطا");
  };

  const shown = list.filter(
    (o) => (filter === "all" || o.status === filter) && (!q || [o.code, o.name, o.phone].some((x) => x.toLowerCase().includes(q.toLowerCase()))),
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {["all", "new", "preparing", "shipped", "delivered", "cancelled"].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === s ? "bg-navy-900 text-gold-300" : "bg-white ring-1 ring-navy-100"}`}>
            {s === "all" ? "همه" : STATUS_LABEL[s]} ({faNum(s === "all" ? list.length : list.filter((o) => o.status === s).length)})
          </button>
        ))}
        <input className="field !w-auto flex-1" placeholder="جست‌وجوی کد، نام یا شماره..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="space-y-4">
        {shown.map((o) => (
          <div key={o.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-lg font-black tracking-wider" dir="ltr">{o.code}</span>
                <span className="ms-3 text-xs text-navy-400">{faDate(o.createdAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                <select value={o.status} onChange={(e) => patch(o.id, { status: e.target.value })} className="field !w-auto !py-1.5 text-sm">
                  {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
              <div className="space-y-1 rounded-xl bg-navy-50 p-3">
                <div>👤 <b>{o.name}</b></div>
                <div dir="ltr" className="text-end">
                  <a className="font-bold text-navy-700" href={`tel:${o.phone}`}>📞 {o.phone}</a>{" "}
                  <a className="ms-2 font-bold text-emerald-600" href={waLink(o.phone, `سلام ${o.name}، سفارش ${o.code} شما در فروشگاه عظیمی`)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
                </div>
                <div>📍 {o.address}</div>
                {o.note && <div>📝 {o.note}</div>}
              </div>
              <div className="space-y-1">
                {o.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-2"><span>{it.name} × {faNum(it.qty)}</span><span className="font-semibold">{money(it.price * it.qty)}</span></div>
                ))}
                {o.discount > 0 && <div className="flex justify-between text-red-600"><span>تخفیف {o.couponCode && `(${o.couponCode})`}</span><span>− {money(o.discount)}</span></div>}
                {o.pointsUsed > 0 && <div className="flex justify-between text-red-600"><span>امتیاز مصرف‌شده</span><span>− {money(o.pointsUsed)}</span></div>}
                <div className="flex justify-between border-t pt-1 text-base font-extrabold"><span>جمع کل</span><span>{money(o.total)}</span></div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-navy-400">پرداخت ({o.paymentMethod === "cod" ? "در محل" : o.paymentMethod}):</span>
              <button onClick={() => patch(o.id, { paymentStatus: o.paymentStatus === "paid" ? "unpaid" : "paid" })} className={`rounded-full px-3 py-1 text-xs font-bold ${o.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                {o.paymentStatus === "paid" ? "✔ پرداخت شده" : "پرداخت نشده"}
              </button>
              <button
                onClick={async () => {
                  if (!confirm("این سفارش برای همیشه حذف شود؟")) return;
                  await adm(`/orders/${o.id}`, { method: "DELETE" });
                  load();
                }}
                className="ms-auto text-xs font-semibold text-red-500"
              >
                🗑 حذف سفارش
              </button>
            </div>
          </div>
        ))}
        {!shown.length && <div className="card p-10 text-center text-navy-400">سفارشی وجود ندارد</div>}
      </div>
    </div>
  );
}

type Coupon = { id: number; code: string; type: string; value: number; minOrder: number; maxUses: number; used: number; active: boolean; expiresAt: string | null; note: string | null };

export function CouponsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Coupon[]>([]);
  const blank = { code: "", type: "percent", value: "", minOrder: "", maxUses: "", expiresAt: "", note: "" };
  const [f, setF] = useState(blank);
  const load = useCallback(async () => {
    const r = await adm<Coupon[]>("/coupons");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await adm("/coupons", { body: f });
    if (!r.ok) return notify(ERR_FA[r.error ?? ""] ?? "خطا");
    notify("کد تخفیف ساخته شد ✔");
    setF(blank);
    load();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
      <form onSubmit={add} className="card h-fit space-y-3 p-5">
        <h3 className="font-extrabold">🎁 ساخت کد تخفیف جدید</h3>
        <input required className="field" dir="ltr" placeholder="کد (مثلاً EID25)" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        <div className="grid grid-cols-2 gap-2">
          <select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            <option value="percent">درصدی (٪)</option>
            <option value="fixed">مبلغ ثابت (افغانی)</option>
          </select>
          <input required type="number" min={1} className="field" dir="ltr" placeholder={f.type === "percent" ? "درصد" : "مبلغ"} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
          <input type="number" min={0} className="field" dir="ltr" placeholder="حداقل سفارش" value={f.minOrder} onChange={(e) => setF({ ...f, minOrder: e.target.value })} />
          <input type="number" min={0} className="field" dir="ltr" placeholder="حداکثر استفاده (۰=نامحدود)" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} />
        </div>
        <label className="block text-sm text-navy-500">تاریخ انقضا (اختیاری)
          <input type="date" className="field mt-1" dir="ltr" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} />
        </label>
        <input className="field" placeholder="توضیح (اختیاری)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <button className="btn-gold w-full rounded-xl py-3">➕ ساخت کد</button>
      </form>
      <div className="space-y-3">
        {list.map((c) => (
          <div key={c.id} className={`card flex flex-wrap items-center gap-3 p-4 ${c.active ? "" : "opacity-60"}`}>
            <span className="rounded-lg bg-navy-900 px-3 py-1.5 font-black tracking-wider text-gold-300" dir="ltr">{c.code}</span>
            <div className="flex-1 text-sm">
              <b>{c.type === "percent" ? `${faNum(c.value)}٪ تخفیف` : money(c.value)}</b>
              <div className="text-xs text-navy-400">
                حداقل سفارش {faNum(c.minOrder)} • استفاده {faNum(c.used)}/{c.maxUses ? faNum(c.maxUses) : "∞"} {c.expiresAt && `• تا ${new Date(c.expiresAt).toLocaleDateString("fa-IR-u-ca-persian")}`}
              </div>
              {c.note && <div className="text-xs text-navy-500">{c.note}</div>}
            </div>
            <button onClick={async () => { await adm(`/coupons/${c.id}`, { method: "PATCH", body: { active: !c.active } }); load(); }} className={`rounded-full px-3 py-1 text-xs font-bold ${c.active ? "bg-emerald-100 text-emerald-700" : "bg-navy-100 text-navy-500"}`}>
              {c.active ? "فعال" : "غیرفعال"}
            </button>
            <button onClick={async () => { if (confirm("حذف شود؟")) { await adm(`/coupons/${c.id}`, { method: "DELETE" }); load(); } }} className="text-red-500">🗑</button>
          </div>
        ))}
        {!list.length && <div className="card p-8 text-center text-navy-400">کد تخفیفی ثبت نشده است</div>}
      </div>
    </div>
  );
}

type Review = { id: number; name: string; rating: number; comment: string; createdAt: string; productName: string; productId: number };

export function ReviewsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Review[]>([]);
  const load = useCallback(async () => {
    const r = await adm<Review[]>("/reviews");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <div className="space-y-3">
      {list.map((r) => (
        <div key={r.id} className="card flex items-start gap-3 p-4">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <b>{r.name}</b>
              <span className="text-gold-500" dir="ltr">{"★".repeat(r.rating)}<span className="text-navy-100">{"★".repeat(5 - r.rating)}</span></span>
              <span className="text-xs text-navy-400">برای «{r.productName}» • {faDate(r.createdAt)}</span>
            </div>
            {r.comment && <p className="mt-1 text-sm leading-7 text-navy-600">{r.comment}</p>}
          </div>
          <button onClick={async () => { if (confirm("این نظر حذف شود؟")) { await adm(`/reviews/${r.id}`, { method: "DELETE" }); notify("نظر حذف شد"); load(); } }} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">🗑 حذف</button>
        </div>
      ))}
      {!list.length && <div className="card p-10 text-center text-navy-400">هنوز نظری ثبت نشده است</div>}
    </div>
  );
}

type Cust = { id: number; name: string; phone: string; email: string | null; points: number; createdAt: string; orders: number; totalSpent: number; active: boolean; businessStatus: string; businessExpiresAt: string | null; businessRequestedAt: string | null; businessTrialUsed?: boolean };

export function CustomersAdmin({ pendingOnly = false }: { pendingOnly?: boolean }) {
  const [list, setList] = useState<Cust[]>([]);
  useEffect(() => {
    adm<Cust[]>("/customers").then((r) => Array.isArray(r.data) && setList(r.data));
  }, []);
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-navy-50 text-navy-600">
          <tr>{["نام", "شماره تماس", "ایمیل", "سفارش‌ها", "مجموع خرید (افغانی)", "امتیاز", "تاریخ عضویت", "وضعیت حساب", "حساب تجاری"].map((h) => <th key={h} className="p-3 text-start font-bold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {list.filter((c) => !pendingOnly || c.businessStatus === "pending").map((c) => (
            <tr key={c.id} className="border-t border-navy-50">
              <td className="p-3 font-semibold">{c.name}</td>
              <td className="p-3" dir="ltr"><a href={`tel:${c.phone}`}>{c.phone}</a></td>
              <td className="p-3" dir="ltr">{c.email ?? "—"}</td>
              <td className="p-3">{faNum(c.orders)}</td>
              <td className="p-3 font-bold text-emerald-700">{faNum(c.totalSpent)}</td>
              <td className="p-3">{faNum(c.points)}</td>
              <td className="p-3 text-xs">{faDate(c.createdAt)}</td>
                            <td className="p-3"><button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { active: !c.active } }); if (r.ok) setList((old) => old.map((x) => x.id === c.id ? { ...x, active: !x.active } : x)); }} className={`rounded-lg px-3 py-1 text-xs font-bold ${c.active ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{c.active ? "فعال" : "مسدود"} · تغییر</button></td>
              <td className="p-3 min-w-56">
                <div className="mb-2 text-xs font-bold">{c.businessStatus === "active" ? (c.businessExpiresAt ? "فعال تا " + faDate(c.businessExpiresAt) : "فعال") : c.businessStatus === "pending" ? "درخواست در انتظار تأیید" : c.businessStatus === "rejected" ? "رد شده" : "ندارد"}</div>{c.businessStatus === "pending" && c.businessRequestedAt && <div className="mb-2 text-[11px] text-amber-700">تاریخ درخواست: {faDate(c.businessRequestedAt)}</div>}
                <div className="flex flex-wrap gap-1">
                  {!c.businessTrialUsed && c.businessStatus !== "active" && <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessPlan: "trial" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-sky-100 px-2 py-1 text-xs font-bold text-sky-800">فعال‌سازی ۷ روز رایگان</button>}
                  <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessPlan: "week" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800">فعال‌سازی ۷ روز · ۱۵۰؋</button>
                  <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessPlan: "month" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">فعال‌سازی ۳۰ روز · ۵۰۰؋</button>
                  {c.businessStatus === "pending" && <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessAction: "reject" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-red-100 px-2 py-1 text-xs font-bold text-red-700">رد درخواست</button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.filter((c) => !pendingOnly || c.businessStatus === "pending").length && <div className="p-10 text-center text-navy-400">{pendingOnly ? "درخواست حساب تجاری در انتظار بررسی وجود ندارد." : "هنوز مشتری ثبت‌نام نکرده است"}</div>}
    </div>
  );
}


export function CustomerPasswordAdmin({ notify }: { notify: (m: string) => void }) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [customer, setCustomer] = useState<Cust | null>(null);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const digits = (value: string) => value.replace(/\\D/g, "");
  const search = async () => {
    const wanted = digits(phone);
    if (wanted.length < 6) { notify("شماره تلفن را درست وارد کن"); return; }
    setBusy(true);
    const r = await adm<Cust[]>("/customers");
    setBusy(false);
    const found = Array.isArray(r.data) ? r.data.find(c => digits(c.phone) === wanted) : undefined;
    setCustomer(found ?? null);
    setSearched(true);
    setPassword("");
    if (!found) notify("مشتری با این شماره پیدا نشد");
  };
  const change = async () => {
    if (!customer || !/^\d{8}$/.test(password)) { notify("رمز باید دقیقاً ۸ رقم باشد"); return; }
    if (!confirm("رمز عبور این مشتری تغییر کند؟ دستگاه‌های واردشده از حساب خارج می‌شوند.")) return;
    setBusy(true);
    const r = await adm("/customers/" + customer.id, { method: "PATCH", body: { newPassword: password } });
    setBusy(false);
    if (r.ok) { notify("رمز عبور مشتری تغییر شد ✔"); setPassword(""); }
    else notify(r.error === "PASSWORD_MUST_BE_8_DIGITS" ? "رمز باید ۸ رقم باشد" : "تغییر رمز ناموفق بود");
  };
  return <div className="card mx-auto max-w-xl space-y-4 p-5">
    <h3 className="text-lg font-extrabold">🔐 تغییر رمز عبور مشتری</h3>
    <p className="text-sm text-navy-500">شماره تلفن مشتری را وارد کن تا حساب او پیدا شود. این بخش فقط در پنل مدیریت در دسترس است.</p>
    <div className="space-y-2">
      <label className="block text-sm font-bold">شماره تلفن مشتری</label>
      <input className="field" dir="ltr" inputMode="tel" placeholder="شماره تلفن با پیش‌شماره کشور" value={phone} onChange={e => { setPhone(e.target.value); setCustomer(null); setSearched(false); }} />
      <button onClick={search} disabled={busy || !phone.trim()} className="btn-gold w-full rounded-xl py-3 disabled:opacity-50">{busy ? "در حال بررسی..." : "جستجوی مشتری"}</button>
    </div>
    {searched && customer && <div className="rounded-xl bg-emerald-50 p-3 text-sm">
      <b>حساب پیدا شد: {customer.name}</b>
      <div dir="ltr" className="mt-1">{customer.phone}</div>
    </div>}
    {searched && !customer && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">حسابی با این شماره پیدا نشد.</p>}
    {customer && <div className="space-y-2 border-t border-navy-100 pt-4">
      <label className="block text-sm font-bold">رمز عبور جدید (۸ رقم)</label>
      <input className="field text-center text-lg tracking-[0.3em]" dir="ltr" inputMode="numeric" maxLength={8} type="password" placeholder="••••••••" value={password} onChange={e => setPassword(digits(e.target.value).slice(0,8))} />
      <button onClick={change} disabled={busy || !/^\d{8}$/.test(password)} className="btn-gold w-full rounded-xl py-3 disabled:opacity-50">ثبت رمز جدید</button>
    </div>}
  </div>;
}

type Notif = { id: number; type: string; title: string; body: string; link: string | null; createdAt: string };

export function NotificationsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Notif[]>([]);
  const [f, setF] = useState({ title: "", body: "", link: "" });
  const load = useCallback(async () => {
    const r = await adm<Notif[]>("/notifications");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await adm("/notifications", { body: f });
    if (!r.ok) return notify("خطا");
    notify("اعلان برای همه مشتریان ارسال شد 🔔");
    setF({ title: "", body: "", link: "" });
    load();
  };
  const icon = (t: string) => (t === "discount" ? "🔥" : t === "product" ? "🆕" : "📢");
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
      <form onSubmit={send} className="card h-fit space-y-3 p-5">
        <h3 className="font-extrabold">📢 ارسال پیام یا اعلان جدید</h3>
        <p className="text-xs text-navy-400">اعلان محصول جدید و تخفیف هنگام افزودن محصول یا تعیین قیمت ویژه به‌صورت خودکار ساخته می‌شود.</p>
        <input required className="field" placeholder="عنوان" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea className="field min-h-24" placeholder="متن پیام" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <input className="field" dir="ltr" placeholder="لینک (اختیاری) مثل /shop?sale=1" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
        <button className="btn-gold w-full rounded-xl py-3">🔔 ارسال اعلان</button>
      </form>
      <div className="space-y-3">
        {list.map((n) => (
          <div key={n.id} className="card flex items-start gap-3 p-4">
            <span className="text-2xl">{icon(n.type)}</span>
            <div className="flex-1">
              <b>{n.title}</b>
              {n.body && <p className="text-sm text-navy-600">{n.body}</p>}
              <div className="text-xs text-navy-300">{faDate(n.createdAt)}</div>
            </div>
            <button onClick={async () => { await adm(`/notifications/${n.id}`, { method: "DELETE" }); load(); }} className="text-red-500">🗑</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SalesAdmin({ notify }: { notify: (m: string) => void }) {
  const [products, setProducts] = useState<{id:number;name:string;price:number;purchaseCost:number}[]>([]);
  const [rows, setRows] = useState<{id:number;productName:string;qty:number;salePrice:number;purchaseCost:number;createdAt:string}[]>([]);
  const [today, setToday] = useState({revenue:0,cost:0,profit:0,entries:0});
  const [form, setForm] = useState({productId:"",qty:"1",salePrice:""});
  const load = useCallback(async () => {
    const [p,s] = await Promise.all([adm<typeof products>("/products"), adm<{rows:typeof rows;today:typeof today}>("/sales")]);
    if (Array.isArray(p.data)) setProducts(p.data);
    if (s.data) { setRows(s.data.rows ?? []); setToday(s.data.today ?? {revenue:0,cost:0,profit:0,entries:0}); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const selected = products.find(p => String(p.id) === form.productId);
  const save = async (e: React.FormEvent) => { e.preventDefault(); const r = await adm("/sales", { body: {productId:Number(form.productId),qty:Number(form.qty),salePrice:Number(form.salePrice)} }); if (!r.ok) return notify("ثبت فروش ناموفق بود"); notify("فروش حضوری ثبت شد"); setForm({productId:"",qty:"1",salePrice:""}); load(); };
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[[ "فروش امروز", today.revenue ],[ "بهای جنس", today.cost ],[ "سود امروز", today.profit ],[ "ثبت فروش", today.entries ]].map(([k,v]) => <div key={String(k)} className="card p-4"><div className="text-sm text-navy-400">{k}</div><b className="text-xl">{money(Number(v))}</b></div>)}
    </div>
    <form onSubmit={save} className="card grid gap-3 p-5 md:grid-cols-4">
      <h3 className="font-bold md:col-span-4">ثبت فروش حضوری / خارج از برنامه</h3>
      <select required className="field" value={form.productId} onChange={e=>setForm({...form,productId:e.target.value,salePrice:products.find(p=>String(p.id)===e.target.value)?.price.toString() ?? ""})}><option value="">انتخاب محصول</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <input required type="number" min="1" className="field" placeholder="تعداد فروخته‌شده" value={form.qty} onChange={e=>setForm({...form,qty:e.target.value})}/>
      <input required type="number" min="1" className="field" placeholder="قیمت فروش هر عدد" value={form.salePrice} onChange={e=>setForm({...form,salePrice:e.target.value})}/>
      <button className="btn-gold rounded-xl">ثبت فروش و محاسبه سود</button>
      {selected && <p className="text-xs text-navy-500 md:col-span-4">قیمت خرید و سود این جنس فقط در این پنل مدیر نمایش داده می‌شود. بهای خرید هر عدد: {money(selected.purchaseCost)} · سود تقریبی هر عدد: {money(Number(form.salePrice || 0)-selected.purchaseCost)}</p>}
    </form>
    <div className="card overflow-x-auto p-4"><h3 className="mb-3 font-bold">فروش‌های ثبت‌شده</h3><table className="w-full min-w-[700px] text-sm"><thead><tr>{["محصول","تعداد","قیمت فروش","قیمت خرید","سود","تاریخ"].map(x=><th className="p-2 text-start" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t"><td className="p-2">{r.productName}</td><td className="p-2">{faNum(r.qty)}</td><td className="p-2">{money(r.salePrice*r.qty)}</td><td className="p-2">{money(r.purchaseCost*r.qty)}</td><td className="p-2 font-bold text-emerald-700">{money((r.salePrice-r.purchaseCost)*r.qty)}</td><td className="p-2">{faDate(r.createdAt)}</td></tr>)}</tbody></table></div>
  </div>;
}

type AdminChatRow = { id:number; customerId:number; sellerCustomerId:number|null; customerName:string; phone:string; senderRole:string; message:string; mediaDataUrl:string|null; mediaType:string|null; status:string; createdAt:string };
export function MessagesAdmin({notify}:{notify:(m:string)=>void}){
 const [rows,setRows]=useState<AdminChatRow[]>([]);
 const [selected,setSelected]=useState<{customerId:number;sellerId:number|null}|null>(null);
 const [thread,setThread]=useState<AdminChatRow[]>([]);
 const [answer,setAnswer]=useState("");
 const [query,setQuery]=useState("");
 const [busy,setBusy]=useState(false);
 const load=useCallback(async()=>{const r=await adm<AdminChatRow[]>("/chat");if(Array.isArray(r.data))setRows(r.data);else notify("بارگذاری گفتگوها انجام نشد");},[notify]);
 const loadThread=useCallback(async(id:number,sellerId:number|null)=>{const path="/chat/"+id+(sellerId?"?sellerId="+sellerId:"");const r=await adm<AdminChatRow[]>(path);if(Array.isArray(r.data))setThread(r.data);},[]);
 useEffect(()=>{load();const t=setInterval(load,10000);return()=>clearInterval(t);},[load]);
 useEffect(()=>{if(!selected){setThread([]);return;}loadThread(selected.customerId,selected.sellerId);const t=setInterval(()=>loadThread(selected.customerId,selected.sellerId),5000);return()=>clearInterval(t);},[selected,loadThread]);
 const conversations=Array.from(new Map(rows.map(r=>[r.customerId+":"+(r.sellerCustomerId||0),r])).values());
 const shown=conversations.filter(c=>(c.customerName+" "+c.phone+" "+c.message).toLowerCase().includes(query.trim().toLowerCase()));
 const active=selected?conversations.find(c=>c.customerId===selected.customerId&&c.sellerCustomerId===selected.sellerId):null;
 const send=async()=>{if(!selected||!answer.trim()||busy)return;setBusy(true);const suffix=selected.sellerId?"?sellerId="+selected.sellerId:"";const r=await adm("/chat/"+selected.customerId+suffix,{method:"POST",body:{message:answer.trim()}});setBusy(false);if(!r.ok){notify("ارسال پاسخ ناموفق بود");return;}setAnswer("");await loadThread(selected.customerId,selected.sellerId);await load();};
 const time=(v:string)=>{try{return new Date(v).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"});}catch{return "";}}
 return <div className="grid gap-4 lg:grid-cols-[330px_minmax(0,1fr)]">
  <aside className="overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-sm">
   <div className="bg-gradient-to-l from-[#101d38] to-[#263d63] p-5 text-white">
    <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[.18em] text-amber-200">AZIMI STORE</p><h2 className="mt-1 text-lg font-black">مرکز پیام‌ها</h2></div><span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/15 bg-white/10 text-2xl">✉</span></div>
    <div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-white/10 p-3"><small className="text-[10px] text-blue-100">کل گفتگوها</small><b className="mt-1 block text-xl">{faNum(conversations.length)}</b></div><div className="rounded-xl bg-white/10 p-3"><small className="text-[10px] text-blue-100">پیام‌های ثبت‌شده</small><b className="mt-1 block text-xl">{faNum(rows.length)}</b></div></div>
   </div>
   <div className="border-b border-slate-100 p-3"><div className="relative"><span className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pe-3 ps-9 text-sm outline-none transition focus:border-amber-400 focus:bg-white" placeholder="جست‌وجوی نام یا شماره…"/></div><button onClick={load} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-amber-300 hover:bg-amber-50">↻ تازه‌سازی گفتگوها</button></div>
   <div className="max-h-[62vh] space-y-1 overflow-y-auto p-2">
    {shown.map(c=>{const activeRow=selected?.customerId===c.customerId&&selected?.sellerId===c.sellerCustomerId;return <button key={c.customerId+":"+(c.sellerCustomerId||0)} onClick={()=>setSelected({customerId:c.customerId,sellerId:c.sellerCustomerId})} className={"w-full rounded-2xl border p-3 text-start transition "+(activeRow?"border-amber-300 bg-amber-50 shadow-sm":"border-transparent hover:border-slate-200 hover:bg-slate-50")}>
     <div className="flex items-center gap-3"><span className={"grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg font-black "+(activeRow?"bg-[#152746] text-amber-200":"bg-slate-100 text-slate-600")}>{c.customerName?.trim()?.slice(0,1)||"؟"}</span><span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{c.customerName}</b><small dir="ltr" className="mt-0.5 block text-start text-[11px] text-slate-400">{c.phone}</small></span><small className="shrink-0 text-[10px] text-slate-400">{time(c.createdAt)}</small></div>
     <div className="mt-2 flex items-center justify-between gap-2"><span className={"rounded-full px-2.5 py-1 text-[10px] font-bold "+(c.sellerCustomerId?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700")}>{c.sellerCustomerId?"گفتگوی فروشنده":"پشتیبانی فروشگاه"}</span><span className="max-w-[55%] truncate text-[11px] text-slate-500">{c.message||"رسانهٔ پیوست‌شده"}</span></div>
    </button>;})}
    {!shown.length&&<div className="px-4 py-12 text-center"><div className="text-3xl">📭</div><p className="mt-2 text-sm font-bold text-slate-600">گفتگویی پیدا نشد</p><p className="mt-1 text-xs text-slate-400">با دریافت پیام تازه، گفتگو اینجا نمایش داده می‌شود.</p></div>}
   </div>
  </aside>
  <section className="flex min-h-[68vh] flex-col overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-sm">
   {!selected?<div className="grid flex-1 place-items-center bg-[radial-gradient(circle_at_top,_#fff7e6,_#f8fafc_55%)] p-8 text-center"><div><span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.8rem] bg-[#152746] text-4xl text-amber-200 shadow-lg">💬</span><h3 className="mt-5 text-xl font-black text-slate-800">مدیریت گفتگوهای فروشگاه</h3><p className="mt-2 max-w-sm text-sm leading-7 text-slate-500">از فهرست کناری یک گفتگو را انتخاب کنید تا پیام‌ها را ببینید و پاسخ بدهید.</p></div></div>:<>
    <header className="flex items-center gap-3 border-b border-slate-100 bg-white p-4 sm:p-5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#152746] text-xl font-black text-amber-200">{(active?.customerName||thread[0]?.customerName||"م").slice(0,1)}</span><div className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{active?.customerName||thread[0]?.customerName||"گفتگوی مشتری"}</b><small dir="ltr" className="mt-1 block text-start text-xs text-slate-400">{active?.phone||""}</small></div><span className={"rounded-full px-3 py-1.5 text-[10px] font-bold "+(selected.sellerId?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700")}>{selected.sellerId?"گفتگوی حساب تجاری":"پشتیبانی عمومی"}</span><button onClick={()=>loadThread(selected.customerId,selected.sellerId)} title="تازه‌سازی" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-lg text-slate-500 hover:bg-amber-50">↻</button></header>
    <div className="flex-1 space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top,_#fff_0,_#f1f5f9_70%)] p-3 sm:p-5">
     <div className="mx-auto mb-4 w-fit rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] text-slate-400">تاریخچهٔ همین گفتگو</div>
     {thread.map(m=>{const mine=m.senderRole!=="customer";return <div key={m.id} className={"flex "+(mine?"justify-start":"justify-end")}><div className={"max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm sm:max-w-[75%] "+(mine?"rounded-tl-md bg-[#172a49] text-white":"rounded-tr-md border border-slate-100 bg-white text-slate-800")}>{m.message&&<p className="whitespace-pre-wrap break-words leading-7">{m.message}</p>}{m.mediaDataUrl&&m.mediaType==="image"&&<img src={m.mediaDataUrl} alt="عکس پیام" className="mt-2 max-h-64 rounded-xl object-contain"/>}{m.mediaDataUrl&&m.mediaType==="audio"&&<audio controls src={m.mediaDataUrl} className="mt-2 max-w-full"/>}<div className={"mt-2 text-end text-[10px] "+(mine?"text-blue-200":"text-slate-400")}>{time(m.createdAt)} · {mine?"پاسخ فروشگاه":"مشتری"}</div></div></div>;})}
     {!thread.length&&<div className="grid min-h-[30vh] place-items-center text-center"><div><div className="text-4xl">👋</div><p className="mt-3 font-bold text-slate-700">هنوز پیامی در این گفتگو نیست</p></div></div>}
    </div>
    <footer className="border-t border-slate-100 bg-white p-3 sm:p-4"><textarea value={answer} onChange={e=>setAnswer(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} rows={2} className="min-h-14 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white" placeholder="پاسخ خود را بنویسید… (Enter برای ارسال، Shift+Enter برای خط جدید)"/><div className="mt-2 flex items-center justify-between gap-2"><small className="text-[10px] text-slate-400">پاسخ شما به همین گفتگوی انتخاب‌شده فرستاده می‌شود.</small><button onClick={send} disabled={busy||!answer.trim()} className="rounded-xl bg-gradient-to-l from-amber-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-[#172a49] shadow-sm transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">{busy?"در حال ارسال…":"ارسال پاسخ  ➤"}</button></div></footer>
   </>}
  </section>
 </div>;
}

export function BusinessAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Cust[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const load = useCallback(async () => {
    const r = await adm<Cust[]>("/customers");
    if (Array.isArray(r.data)) setList(r.data.filter(c => c.businessStatus && c.businessStatus !== "none"));
    else notify("بارگذاری حساب‌های تجاری انجام نشد");
  }, [notify]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);
  const act = async (id: number, plan: "trial" | "week" | "month" | "reject") => {
    const labels = { trial: "۷ روز رایگان", week: "۷ روز", month: "۳۰ روز", reject: "رد درخواست" };
    if (!confirm(`آیا ${labels[plan]} برای این حساب اجرا شود؟`)) return;
    setBusy(id);
    const r = await adm(`/customers/${id}`, {
      method: "PATCH",
      body: plan === "reject" ? { businessAction: "reject" } : { businessPlan: plan },
    });
    setBusy(null);
    if (!r.ok) {
      notify(r.error === "BUSINESS_TRIAL_ALREADY_USED" ? "این مشتری قبلاً از ۷ روز رایگان استفاده کرده است" : "عملیات ناموفق بود");
      return;
    }
    notify(plan === "reject" ? "درخواست رد شد" : "حساب تجاری فعال شد ✔");
    await load();
  };
  const expiryInfo = (expiry: string | null) => {
    if (!expiry) return { date: "تاریخ انقضا ثبت نشده", remaining: "مدت باقی‌مانده مشخص نیست", expired: true };
    const time = new Date(expiry).getTime();
    if (!Number.isFinite(time)) return { date: "تاریخ نامعتبر", remaining: "مدت باقی‌مانده مشخص نیست", expired: true };
    const diff = time - Date.now();
    const date = faDate(new Date(time));
    if (diff <= 0) return { date, remaining: "اشتراک پایان یافته", expired: true };
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    return { date, remaining: days > 0 ? `${faNum(days)} روز و ${faNum(hours)} ساعت باقی‌مانده` : `${faNum(Math.max(1, hours))} ساعت باقی‌مانده`, expired: false };
  };
  const pending = list.filter(c => c.businessStatus === "pending");
  const active = list.filter(c => c.businessStatus === "active");
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[["همه حساب‌ها", list.length], ["درخواست‌های تازه", pending.length], ["حساب‌های فعال", active.length], ["منقضی یا ردشده", list.filter(c => c.businessStatus === "rejected" || (c.businessStatus === "active" && c.businessExpiresAt && new Date(c.businessExpiresAt) <= new Date())).length]].map(([label, value]) => <div key={String(label)} className="card p-4"><div className="text-xs text-navy-400">{label}</div><div className="mt-1 text-2xl font-black">{faNum(Number(value))}</div></div>)}
    </div>
    <div className="flex items-center justify-between gap-2"><div><h2 className="text-lg font-black">🏪 مدیریت حساب‌های تجاری</h2><p className="text-xs text-navy-400">درخواست‌ها مستقیماً از برنامه مشتریان در این بخش نمایش داده می‌شوند.</p></div><button onClick={load} className="rounded-xl bg-white px-4 py-2 text-sm shadow">↻ تازه‌سازی</button></div>
    {pending.map(c => <div key={c.id} className="card space-y-3 border-r-4 border-amber-400 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{c.name}</b><div dir="ltr" className="text-sm text-navy-500">{c.phone}</div></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">در انتظار تأیید</span></div>
      <div className="grid gap-1 text-sm sm:grid-cols-2"><div>📅 تاریخ درخواست: {c.businessRequestedAt ? faDate(c.businessRequestedAt) : "نامشخص"}</div><div>🆔 شماره مشتری: {faNum(c.id)}</div><div>🎁 استفاده از آزمایشی: {c.businessTrialUsed ? "قبلاً استفاده شده" : "استفاده نشده"}</div></div>
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {!c.businessTrialUsed && <button disabled={busy===c.id} onClick={() => act(c.id,"trial")} className="rounded-xl bg-sky-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">فعال‌سازی رایگان ۷ روز</button>}
        <button disabled={busy===c.id} onClick={() => act(c.id,"week")} className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">فعال‌سازی ۷ روز</button>
        <button disabled={busy===c.id} onClick={() => act(c.id,"month")} className="rounded-xl bg-navy-900 px-3 py-2 text-sm font-bold text-gold-300 disabled:opacity-50">فعال‌سازی ۳۰ روز</button>
        <button disabled={busy===c.id} onClick={() => act(c.id,"reject")} className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-600 disabled:opacity-50">رد درخواست</button>
      </div>
    </div>)}
    {!pending.length && <div className="card p-6 text-center text-navy-400">درخواست تازه‌ای در انتظار بررسی نیست.</div>}
    <h3 className="pt-2 font-extrabold">حساب‌های فعال و سوابق</h3>
    {list.filter(c => c.businessStatus !== "pending").map(c => {
      const info = expiryInfo(c.businessExpiresAt);
      const isActive = c.businessStatus === "active" && !info.expired;
      return <div key={c.id} className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><b>{c.name}</b><div dir="ltr" className="text-sm text-navy-500">{c.phone}</div></div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{isActive ? "حساب تجاری فعال" : c.businessStatus === "rejected" ? "رد شده" : info.expired && c.businessStatus === "active" ? "اشتراک پایان یافته" : c.businessStatus}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">📅 تاریخ و ساعت انقضا</div><div className="mt-1 font-bold">{info.date}</div></div>
          <div className={`rounded-xl p-3 ${isActive ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}><div className="text-xs opacity-80">⏳ زمان باقی‌مانده</div><div className="mt-1 font-extrabold">{info.remaining}</div></div>
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <button disabled={busy===c.id} onClick={() => act(c.id,"week")} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">۷ روز اضافه</button>
          <button disabled={busy===c.id} onClick={() => act(c.id,"month")} className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700">۳۰ روز اضافه</button>
        </div>
      </div>;
    })}
  </div>;
}


type AdminOrderProduct = { id: number; name: string; price: number; salePrice: number | null; stock: number; images: string[]; active: boolean };
type AdminOrderCustomer = { id: number; name: string; phone: string };
type DraftOrderLine = { productId: number; name: string; price: number; qty: number; stock: number; image: string | null };

export function CreateOrderAdmin({ notify }: { notify: (m: string) => void }) {
  const [products, setProducts] = useState<AdminOrderProduct[]>([]);
  const [customers, setCustomers] = useState<AdminOrderCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [phone, setPhone] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [alley, setAlley] = useState("");
  const [note, setNote] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [lines, setLines] = useState<DraftOrderLine[]>([]);
  const [productQuery, setProductQuery] = useState("");
  const [createdCode, setCreatedCode] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [p, c] = await Promise.all([
      adm<AdminOrderProduct[]>("/products"),
      adm<AdminOrderCustomer[]>("/customers"),
    ]);
    if (Array.isArray(p.data)) setProducts(p.data.filter((item) => item.active));
    if (Array.isArray(c.data)) setCustomers(c.data);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const total = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const selectedProduct = products.find((item) => item.id === Number(productId));
  const shownProducts = products.filter((item) => item.name.toLowerCase().includes(productQuery.trim().toLowerCase()));

  const chooseCustomer = (value: string) => {
    setCustomerId(value);
    const customer = customers.find((item) => String(item.id) === value);
    if (customer) { setName(customer.name); setSurname(""); setPhone(customer.phone); }
    else { setName(""); setSurname(""); setPhone(""); }
  };

  const addLine = () => {
    if (!selectedProduct) return notify("لطفاً یک محصول انتخاب کنید.");
    const amount = Number(qty);
    if (!Number.isInteger(amount) || amount < 1) return notify("تعداد محصول درست نیست.");
    const price = selectedProduct.salePrice && selectedProduct.salePrice > 0 && selectedProduct.salePrice < selectedProduct.price ? selectedProduct.salePrice : selectedProduct.price;
    const existing = lines.find((line) => line.productId === selectedProduct.id);
    const nextQty = (existing?.qty ?? 0) + amount;
    if (nextQty > selectedProduct.stock) return notify("تعداد واردشده از موجودی محصول بیشتر است.");
    setLines((old) => existing
      ? old.map((line) => line.productId === selectedProduct.id ? { ...line, qty: nextQty } : line)
      : [...old, { productId: selectedProduct.id, name: selectedProduct.name, price, qty: amount, stock: selectedProduct.stock, image: selectedProduct.images?.[0] ?? null }]);
    setProductId("");
    setQty("1");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (name.trim().length < 2 || surname.trim().length < 2 || phone.trim().length < 8 || province.trim().length < 2 || city.trim().length < 2 || alley.trim().length < 1 || !lines.length) return notify("تمام مشخصات مشتری و آدرس کوچه و حداقل یک محصول را وارد کنید.");
    const fullName = `${name.trim()} ${surname.trim()}`;
    const deliveryAddress = `ولایت: ${province.trim()}، شهر: ${city.trim()}، کوچه: ${alley.trim()}`;
    setSaving(true);
    setCreatedCode("");
    const result = await adm<{ code?: string; total?: number }>("/orders", {
      method: "POST",
      body: { customerId: customerId ? Number(customerId) : null, name: fullName, phone: phone.trim(), address: deliveryAddress, note: note.trim(), items: lines.map((line) => ({ productId: line.productId, qty: line.qty })) },
    });
    setSaving(false);
    if (!result.ok) {
      const messages: Record<string, string> = { STOCK: "موجودی یکی از محصولات کافی نیست.", PRODUCT_NOT_AVAILABLE: "یکی از محصولات غیرفعال یا پیدا نشد.", CUSTOMER_NOT_FOUND: "مشتری انتخاب‌شده پیدا نشد.", INVALID: "اطلاعات سفارش ناقص است." };
      notify(messages[result.error ?? ""] ?? ERR_FA[result.error ?? ""] ?? "ثبت سفارش ناموفق بود.");
      await load();
      return;
    }
    setCreatedCode(result.data.code ?? "");
    notify("سفارش با موفقیت ثبت شد.");
    setCustomerId(""); setName(""); setSurname(""); setPhone(""); setProvince(""); setCity(""); setAlley(""); setNote(""); setLines([]); setProductId(""); setQty("1");
    await load();
  };

  if (loading) return <div className="card animate-pulse p-10 text-center text-navy-400">در حال بارگذاری محصولات و مشتریان…</div>;

  return (
    <div className="space-y-5">
      <section className="hero-bg overflow-hidden rounded-[1.8rem] p-5 text-white shadow-xl ring-1 ring-gold-400/30 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-[10px] font-black tracking-[.2em] text-gold-300">AZIMI STORE · ORDER DESK</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">ثبت سفارش جدید</h2><p className="mt-2 text-xs leading-6 text-blue-100/70">سفارش مشتری را از طرف مدیریت ثبت کنید؛ موجودی محصولات پس از ثبت موفق به‌صورت خودکار کم می‌شود.</p></div>
          <div className="grid h-16 w-16 place-items-center rounded-2xl border border-gold-300/40 bg-white/10 text-3xl shadow-lg">🧾</div>
        </div>
      </section>

      {createdCode && <div className="card border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"><p className="font-black">سفارش ثبت شد ✔</p><p className="mt-1 text-sm">کد پیگیری: <b dir="ltr">{createdCode}</b></p></div>}

      <form onSubmit={submit} className="grid items-start gap-5 xl:grid-cols-[1.1fr_.9fr]">
        <div className="space-y-5">
          <section className="card space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2"><h3 className="font-black text-navy-900">👤 مشخصات مشتری</h3><span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-bold text-blue-700">مرحله ۱</span></div>
            <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">انتخاب مشتری ثبت‌شده (اختیاری)</span><select className="field" value={customerId} onChange={(e) => chooseCustomer(e.target.value)}><option value="">مشتری جدید / ورود دستی مشخصات</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} — {customer.phone}</option>)}</select></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">نام</span><input required minLength={2} className="field" value={name} onChange={(e) => { setName(e.target.value); setCustomerId(""); }} placeholder="نام مشتری"/></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">تخلص</span><input required minLength={2} className="field" value={surname} onChange={(e) => { setSurname(e.target.value); setCustomerId(""); }} placeholder="تخلص مشتری"/></label>
              <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-bold text-navy-500">شماره تلفن</span><input required inputMode="tel" dir="ltr" className="field text-end" value={phone} onChange={(e) => { setPhone(e.target.value); setCustomerId(""); }} placeholder="+93…"/></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">ولایت</span><input required minLength={2} className="field" value={province} onChange={(e) => setProvince(e.target.value)} placeholder="نام ولایت"/></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">شهر</span><input required minLength={2} className="field" value={city} onChange={(e) => setCity(e.target.value)} placeholder="نام شهر"/></label>
              <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-bold text-navy-500">شماره یا نام کوچه</span><input required minLength={1} className="field" value={alley} onChange={(e) => setAlley(e.target.value)} placeholder="مثلاً کوچه ۴ یا کوچه گل‌ها"/></label>
            </div>
            <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">یادداشت سفارش (اختیاری)</span><textarea rows={2} className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="توضیحات لازم برای تحویل یا مشتری"/></label>
          </section>

          <section className="card space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2"><h3 className="font-black text-navy-900">🛍️ افزودن محصولات</h3><span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-bold text-blue-700">مرحله ۲</span></div>
            <input className="field" value={productQuery} onChange={(e) => setProductQuery(e.target.value)} placeholder="جستجوی نام محصول…"/>
            <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
              <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">محصول</span><select className="field" value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">انتخاب محصول</option>{shownProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · موجودی {faNum(product.stock)}</option>)}</select></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-navy-500">تعداد</span><input type="number" min="1" max={selectedProduct?.stock ?? 10000} className="field" dir="ltr" value={qty} onChange={(e) => setQty(e.target.value)}/></label>
            </div>
            {selectedProduct && <div className="flex items-center justify-between rounded-xl bg-navy-50 p-3 text-xs"><span className="font-bold">{selectedProduct.name}</span><span className="font-black text-emerald-700">{money(selectedProduct.salePrice && selectedProduct.salePrice > 0 && selectedProduct.salePrice < selectedProduct.price ? selectedProduct.salePrice : selectedProduct.price)}</span></div>}
            <button type="button" onClick={addLine} className="btn-navy w-full rounded-xl py-3 font-bold">＋ افزودن به سفارش</button>
          </section>
        </div>

        <aside className="card h-fit space-y-4 p-4 sm:p-5 xl:sticky xl:top-28">
          <div className="flex items-center justify-between"><h3 className="font-black text-navy-900">🧺 خلاصه سفارش</h3><span className="rounded-full bg-gold-50 px-3 py-1 text-[10px] font-bold text-gold-700">{faNum(lines.length)} قلم</span></div>
          <div className="space-y-2">
            {lines.map((line) => <div key={line.productId} className="flex items-center gap-3 rounded-xl border border-navy-100 p-2">
              <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-navy-50 text-xl">{line.image ? <img src={line.image} alt={line.name} className="h-full w-full object-cover"/> : "📦"}</div>
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-black">{line.name}</p><p className="mt-1 text-[10px] text-navy-400">{money(line.price)} × {faNum(line.qty)}</p></div>
              <b className="text-xs">{money(line.price * line.qty)}</b>
              <button type="button" onClick={() => setLines((old) => old.filter((item) => item.productId !== line.productId))} className="rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-red-600" aria-label="حذف محصول">✕</button>
            </div>)}
            {!lines.length && <div className="rounded-xl border border-dashed border-navy-200 p-8 text-center text-xs text-navy-400">هنوز محصولی به سفارش اضافه نشده است.</div>}
          </div>
          <div className="border-t border-dashed border-navy-200 pt-4"><div className="flex justify-between text-sm text-navy-500"><span>جمع سفارش</span><b className="text-xl font-black text-navy-950">{money(total)}</b></div><p className="mt-2 text-[10px] text-navy-400">روش پرداخت: پرداخت در محل · وضعیت اولیه: پرداخت‌نشده</p></div>
          <button type="submit" disabled={saving || !lines.length} className="btn-gold w-full rounded-xl py-3.5 text-base font-black disabled:cursor-not-allowed disabled:opacity-50">{saving ? "در حال ثبت سفارش…" : "✔ ثبت نهایی سفارش"}</button>
          <p className="text-center text-[10px] leading-5 text-navy-400">با ثبت نهایی، سفارش در فهرست سفارش‌ها ثبت و موجودی محصولات به‌روزرسانی می‌شود.</p>
        </aside>
      </form>
    </div>
  );
}


type PrivateBusinessApplication = {
  id: number; customerId: number; firstName: string; lastName: string; phone: string;
  province: string; city: string; documentMime: string; documentData: string;
  requestedPlan: string; status: string; reviewNote: string; submittedAt: string;
};

export function BusinessApplicationsAdmin({ notify }: { notify: (m: string) => void }) {
  const [rows, setRows] = useState<PrivateBusinessApplication[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const load = useCallback(async () => {
    const r = await adm<PrivateBusinessApplication[]>("/business-applications");
    if (r.ok && Array.isArray(r.data)) setRows(r.data);
    else notify("بارگذاری درخواست‌های تجاری انجام نشد");
  }, [notify]);
  useEffect(() => { void load(); }, [load]);
  const review = async (id: number, status: "approved" | "rejected") => {
    if (!confirm(status === "approved" ? "این درخواست تأیید و حساب تجاری فعال شود؟" : "این درخواست رد شود؟")) return;
    setBusy(id);
    const r = await adm("/business-applications/" + id, { method: "PATCH", body: { status } });
    setBusy(null);
    if (!r.ok) { notify("بررسی درخواست انجام نشد؛ دوباره تازه‌سازی کنید."); return; }
    notify(status === "approved" ? "درخواست تأیید و حساب تجاری فعال شد." : "درخواست رد شد.");
    await load();
  };
  const pending = rows.filter(row => row.status === "pending");
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-black">درخواست‌های خصوصی حساب تجاری</h2><p className="text-xs text-navy-500">این مشخصات و مدارک فقط در پنل مدیر قابل مشاهده است.</p></div><button onClick={() => void load()} className="rounded-xl bg-white px-4 py-2 text-sm shadow">↻ تازه‌سازی</button></div>
    <div className="grid grid-cols-3 gap-2"><div className="card p-3"><div className="text-xs text-navy-400">همه درخواست‌ها</div><b className="text-2xl">{faNum(rows.length)}</b></div><div className="card p-3"><div className="text-xs text-navy-400">در انتظار</div><b className="text-2xl">{faNum(pending.length)}</b></div><div className="card p-3"><div className="text-xs text-navy-400">بررسی‌شده</div><b className="text-2xl">{faNum(rows.length-pending.length)}</b></div></div>
    {pending.map(row => <article key={row.id} className="card space-y-3 border-r-4 border-amber-400 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-black">{row.firstName} {row.lastName}</h3><p className="text-sm text-navy-500" dir="ltr">{row.phone}</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">در انتظار بررسی</span></div>
      <div className="grid gap-2 text-sm sm:grid-cols-2"><div>ولایت: <b>{row.province}</b></div><div>شهر: <b>{row.city}</b></div><div>شماره مشتری: {faNum(row.customerId)}</div><div>نوع درخواست: {row.requestedPlan === "trial" ? "آزمایشی" : row.requestedPlan === "week" ? "یک‌هفته‌ای" : "یک‌ماهه"}</div><div>تاریخ ارسال: {faDate(row.submittedAt)}</div></div>
      <div className="rounded-xl bg-slate-50 p-3"><p className="mb-2 text-xs font-bold text-navy-500">مدرک شناسایی خصوصی</p><a href={`data:${row.documentMime};base64,${row.documentData}`} target="_blank" rel="noreferrer" className="inline-block"><img src={`data:${row.documentMime};base64,${row.documentData}`} alt="مدرک شناسایی متقاضی" className="max-h-72 max-w-full rounded-lg border object-contain"/></a></div>
      <div className="flex flex-wrap gap-2 border-t pt-3"><button disabled={busy===row.id} onClick={() => void review(row.id,"approved")} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">تأیید و فعال‌سازی</button><button disabled={busy===row.id} onClick={() => void review(row.id,"rejected")} className="rounded-xl bg-red-50 px-4 py-2 text-sm font-bold text-red-600 disabled:opacity-50">رد درخواست</button></div>
    </article>)}
    {!pending.length && <div className="card p-8 text-center text-navy-400">درخواست در انتظار بررسی وجود ندارد.</div>}
    <h3 className="pt-2 font-extrabold">سوابق درخواست‌ها</h3>
    {rows.filter(row => row.status !== "pending").map(row => <div key={row.id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span>{row.firstName} {row.lastName} · {row.province}، {row.city}</span><span className={row.status === "approved" ? "font-bold text-emerald-700" : "font-bold text-red-600"}>{row.status === "approved" ? "تأیید شده" : "رد شده"}</span></div>)}
  </div>;
}
